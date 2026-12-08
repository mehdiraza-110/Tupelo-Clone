import "server-only";
import { and, asc, count, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { getDb, schema as s } from "@/db";
import type { CampaignStep, ListingConfig } from "@/db/schema";
import { renderEmail, fillMerge, type MergeCtx } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/provider";
import { notifyBounce, notifyInquiry } from "@/lib/notify";
import { orgSettings } from "@/lib/org-settings";
import { stampSignature } from "@/lib/pdf";
import { getFile, putFile } from "@/lib/storage";
import { appUrl } from "@/lib/env";
import { getOrgBrand } from "@/lib/queries";

/** Brand fields every outgoing email needs. Only an uploaded raster logo is embedded. */
export async function emailBrand(orgId: string) {
  const b = await getOrgBrand(orgId);
  return { brandName: b?.name ?? "", primary: b?.primary, primaryFg: b?.primaryForeground, logoUrl: b?.logoUrl?.startsWith("/brand/logo/") ? `${appUrl()}${b.logoUrl}` : undefined };
}

/** Listing stages where new buyers skip the NDA and enter the "Inquiry No NDA" sequence. */
export const NO_NDA_STAGES = ["LOI", "Escrow", "Purchase Agreement"];
const MARKETING = ["Single Listing", "Multiple Listings", "Basic Text"];
const MARKETING_DAILY_CAP = 400;

const token = () => randomBytes(24).toString("base64url");
const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`.trim();
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
const usd = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

/* =========================================================================
 * Sending one step of one enrollment
 * ========================================================================= */
type SendOutcome = "sent" | "completed" | "paused" | "bounced" | "deferred" | "failed" | "skipped";

export async function sendStep(enrollmentId: string): Promise<SendOutcome> {
  const db = await getDb();
  const [row] = await db
    .select({ e: s.enrollments, camp: s.campaigns, contact: s.contacts, inquiry: s.inquiries, company: s.companies })
    .from(s.enrollments)
    .innerJoin(s.campaigns, eq(s.campaigns.id, s.enrollments.campaignId))
    .innerJoin(s.contacts, eq(s.contacts.id, s.enrollments.contactId))
    .leftJoin(s.inquiries, eq(s.inquiries.id, s.enrollments.inquiryId))
    .leftJoin(s.companies, eq(s.companies.id, s.enrollments.companyId))
    .where(eq(s.enrollments.id, enrollmentId));
  if (!row || row.e.status !== "active") return "skipped";
  const { e, camp, contact, inquiry, company } = row;
  const steps = camp.steps as CampaignStep[];
  const step = steps[e.nextStep];
  const setStatus = (status: "completed" | "paused" | "bounced") => db.update(s.enrollments).set({ status, nextSendAt: null }).where(eq(s.enrollments.id, e.id));
  if (!step) { await setStatus("completed"); return "completed"; }

  if (!contact.email || contact.unsubscribed) { await setStatus("paused"); return "paused"; }

  // Stop reminding once the buyer has done what the sequence asks.
  if (camp.type === "Sign NDA" && inquiry && (await intakeComplete(inquiry.id))) { await setStatus("completed"); return "completed"; }

  const sender = await senderFor(company?.brokerId ?? camp.createdBy ?? null, camp.orgId);
  if (!sender) { await setStatus("paused"); return "paused"; }

  if (MARKETING.includes(camp.type)) {
    const since = new Date(Date.now() - 864e5);
    const [{ n }] = await db.select({ n: count() }).from(s.sentEmails).innerJoin(s.campaigns, eq(s.campaigns.id, s.sentEmails.campaignId))
      .where(and(eq(s.sentEmails.senderId, sender.id), gte(s.sentEmails.sentAt, since), inArray(s.campaigns.type, MARKETING as never)));
    if (n >= MARKETING_DAILY_CAP) { await db.update(s.enrollments).set({ nextSendAt: addDays(new Date(), 1 / 24) }).where(eq(s.enrollments.id, e.id)); return "deferred"; }
  }

  const listing = (company?.listing ?? {}) as ListingConfig;
  const ctx: Partial<MergeCtx> = {
    firstName: contact.firstName, fullName: fullName(contact), emailAddress: contact.email,
    listingHeadline: listing.headline || company?.industry || "", listingAskingPrice: company ? usd(company.asking) : "",
  };
  const cta = inquiry && camp.type === "Sign NDA" ? { label: "Sign NDA", url: `${appUrl()}/sign/${inquiry.token}` }
    : inquiry && camp.type === "Unlock Files" ? { label: "View Data Room", url: `${appUrl()}/dr/${inquiry.token}` } : undefined;

  let cards;
  if (camp.type === "Single Listing" || camp.type === "Multiple Listings") {
    const ids = (camp.listingIds as string[]).slice(0, camp.type === "Single Listing" ? 1 : 12);
    const rows = ids.length ? await db.select().from(s.companies).where(and(inArray(s.companies.id, ids), eq(s.companies.orgId, camp.orgId))) : [];
    cards = rows.map((c) => ({ name: c.name, city: c.city, revenue: c.revenue, cashFlow: c.cashFlow, url: `${appUrl()}/` }));
  }

  const firstSubject = steps[0]?.subject || camp.name;
  const subject = e.nextStep === 0 ? fillMerge(step.subject || camp.name, ctx) : `Re: ${fillMerge(firstSubject, ctx)}`;
  const { html, text } = renderEmail({
    ...(await emailBrand(camp.orgId)), title: step.title, body: step.body, ctx, cta, cards, signature: sender.signature || `Regards,\n${sender.name}`, contactId: contact.id,
    listingLine: cta && listing.headline ? listing.headline : undefined, unsubscribe: camp.includeUnsubscribe,
  });

  const res = await sendEmail({ senderId: sender.id, to: contact.email, fromName: sender.name, replyTo: sender.email, subject, html, text });
  await db.insert(s.sentEmails).values({
    orgId: camp.orgId, enrollmentId: e.id, campaignId: camp.id, contactId: contact.id, companyId: company?.id ?? null, senderId: sender.id,
    toEmail: contact.email, subject, html, status: res.ok ? "sent" : res.bounced ? "bounced" : "failed", step: e.nextStep + 1, totalSteps: steps.length,
    providerId: res.ok ? res.providerId : null, error: res.ok ? null : res.error,
  });

  if (!res.ok) {
    if (res.bounced) { await setStatus("bounced"); await notifyBounce(sender.id, contact.email, camp.name); return "bounced"; }
    // Transient failure: retry in 15 minutes rather than losing the step.
    await db.update(s.enrollments).set({ nextSendAt: new Date(Date.now() + 15 * 6e4) }).where(eq(s.enrollments.id, e.id));
    return "failed";
  }
  const next = e.nextStep + 1;
  if (next >= steps.length) { await db.update(s.enrollments).set({ status: "completed", nextStep: next, nextSendAt: null }).where(eq(s.enrollments.id, e.id)); return "completed"; }
  await db.update(s.enrollments).set({ nextStep: next, nextSendAt: addDays(new Date(), Math.max(0, steps[next].delayDays)) }).where(eq(s.enrollments.id, e.id));
  return "sent";
}

async function senderFor(userId: string | null, orgId: string) {
  const db = await getDb();
  if (userId) { const [u] = await db.select().from(s.users).where(eq(s.users.id, userId)); if (u) return u; }
  const [admin] = await db.select().from(s.users).where(and(eq(s.users.orgId, orgId), eq(s.users.role, "admin"))).orderBy(asc(s.users.createdAt)).limit(1);
  return admin ?? null;
}

/* =========================================================================
 * Enrollment + scheduler
 * ========================================================================= */
async function enroll(opts: { orgId: string; campaignId: string; contactId: string; inquiryId?: string | null; companyId?: string | null; sendAt?: Date }) {
  const db = await getDb();
  const [row] = await db.insert(s.enrollments).values({
    orgId: opts.orgId, campaignId: opts.campaignId, contactId: opts.contactId, inquiryId: opts.inquiryId ?? null, companyId: opts.companyId ?? null, nextSendAt: opts.sendAt ?? new Date(),
  }).onConflictDoNothing().returning({ id: s.enrollments.id });
  return row?.id ?? null;
}

/** Marketing campaigns: enroll chosen contacts, skipping unsubscribed / no-email / already enrolled. */
export async function enrollContacts(orgId: string, campaignId: string, contactIds: string[], sendAt: Date) {
  const db = await getDb();
  const [camp] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, campaignId), eq(s.campaigns.orgId, orgId)));
  if (!camp) throw new Error("Campaign not found");
  const rows = contactIds.length ? await db.select().from(s.contacts).where(and(inArray(s.contacts.id, contactIds), eq(s.contacts.orgId, orgId))) : [];
  const stats = { enrolled: 0, skippedUnsubscribed: 0, skippedNoEmail: 0, skippedDuplicate: 0 };
  for (const c of rows) {
    if (!c.email) { stats.skippedNoEmail++; continue; }
    if (c.unsubscribed) { stats.skippedUnsubscribed++; continue; }
    const id = await enroll({ orgId, campaignId, contactId: c.id, sendAt });
    if (id) stats.enrolled++; else stats.skippedDuplicate++;
  }
  if (sendAt.getTime() <= Date.now() + 1000) await processDue();
  return stats;
}

/** Called by the scheduler tick. Safe to run concurrently: each row is claimed before sending. */
export async function processDue(limit = 100) {
  // Replies first, so a buyer who just wrote back doesn't get the next drip email.
  const { checkReplies } = await import("@/lib/mailbox/replies");
  await checkReplies().catch((e) => console.warn("[replies] check failed:", e instanceof Error ? e.message : e));
  const db = await getDb();
  const now = new Date();
  const due = await db.select({ id: s.enrollments.id, at: s.enrollments.nextSendAt }).from(s.enrollments)
    .where(and(eq(s.enrollments.status, "active"), lte(s.enrollments.nextSendAt, now))).orderBy(asc(s.enrollments.nextSendAt)).limit(limit);
  const out: Record<string, number> = {};
  for (const d of due) {
    const claimed = await db.update(s.enrollments).set({ nextSendAt: null }).where(and(eq(s.enrollments.id, d.id), eq(s.enrollments.status, "active"), eq(s.enrollments.nextSendAt, d.at!))).returning({ id: s.enrollments.id });
    if (!claimed.length) continue;
    try {
      const r = await sendStep(d.id);
      out[r] = (out[r] ?? 0) + 1;
    } catch (err) {
      console.error("[engine] sendStep failed", d.id, err);
      await db.update(s.enrollments).set({ nextSendAt: new Date(Date.now() + 15 * 6e4) }).where(eq(s.enrollments.id, d.id));
      out.error = (out.error ?? 0) + 1;
    }
  }
  const reminders = await sendTaskReminders();
  return { ...out, ...(reminders ? { reminders } : {}) };
}

/* =========================================================================
 * Inquiry intake
 * ========================================================================= */
export type InquiryInput = {
  orgId: string; companyId?: string; marketplace?: string; adNumber?: string;
  email: string; firstName: string; lastName?: string; phone?: string; source?: string;
};
export type InquiryResult = { ok: true; duplicate: boolean; inquiryId: string; path: "nda" | "no-nda" | "manual" } | { ok: false; error: string };

export async function ingestInquiry(i: InquiryInput): Promise<InquiryResult> {
  const db = await getDb();
  const email = i.email.trim().toLowerCase();
  let company: typeof s.companies.$inferSelect | undefined;
  if (i.companyId) [company] = await db.select().from(s.companies).where(and(eq(s.companies.id, i.companyId), eq(s.companies.orgId, i.orgId)));
  else if (i.marketplace && i.adNumber) {
    [company] = await db.select().from(s.companies).where(and(eq(s.companies.orgId, i.orgId), sql`${s.companies.listing}->'marketplaces'->${i.marketplace}->>'adNumber' = ${i.adNumber}`));
  }
  if (!company) return { ok: false, error: "No listing matches that company or marketplace Ad #." };
  if (!company.listingStage) return { ok: false, error: "That company isn't a listing yet." };
  const listing = company.listing as ListingConfig;

  // Reuse an existing contact for the same email.
  let [contact] = await db.select().from(s.contacts).where(and(eq(s.contacts.orgId, i.orgId), eq(s.contacts.email, email)));
  if (!contact) {
    [contact] = await db.insert(s.contacts).values({ orgId: i.orgId, firstName: i.firstName.trim() || email.split("@")[0], lastName: (i.lastName ?? "").trim(), email, phone: i.phone ?? "", type: "Buyer" }).returning();
  }
  const [existing] = await db.select().from(s.inquiries).where(and(eq(s.inquiries.contactId, contact.id), eq(s.inquiries.companyId, company.id)));
  if (existing) return { ok: true, duplicate: true, inquiryId: existing.id, path: "manual" };

  const [firstStage] = await db.select({ name: s.pipelineStages.name }).from(s.pipelineStages)
    .where(and(eq(s.pipelineStages.orgId, i.orgId), eq(s.pipelineStages.pipeline, "inquiries"))).orderBy(asc(s.pipelineStages.position)).limit(1);
  const noNda = NO_NDA_STAGES.includes(company.listingStage);

  const [inq] = await db.insert(s.inquiries).values({ orgId: i.orgId, contactId: contact.id, companyId: company.id, source: i.source ?? i.marketplace ?? "Direct", stage: firstStage?.name ?? "NDA Sent", token: token() }).returning();
  await notifyInquiry(inq.id, "newInquiry");

  if (noNda) {
    if (listing.noNdaCampaignId) await enroll({ orgId: i.orgId, campaignId: listing.noNdaCampaignId, contactId: contact.id, inquiryId: inq.id, companyId: company.id });
    await processDue();
    return { ok: true, duplicate: false, inquiryId: inq.id, path: "no-nda" };
  }
  if (listing.ndaTemplateId) {
    await db.insert(s.esignRequests).values({ orgId: i.orgId, templateId: listing.ndaTemplateId, inquiryId: inq.id, contactId: contact.id });
  }
  if (listing.ndaCampaignId) {
    await enroll({ orgId: i.orgId, campaignId: listing.ndaCampaignId, contactId: contact.id, inquiryId: inq.id, companyId: company.id });
    await processDue();
    return { ok: true, duplicate: false, inquiryId: inq.id, path: "nda" };
  }
  return { ok: true, duplicate: false, inquiryId: inq.id, path: "manual" };
}

/* =========================================================================
 * Buyer actions (public pages): sign NDA, fill profile
 * ========================================================================= */
async function inquiryByToken(tok: string) {
  const db = await getDb();
  if (!/^[A-Za-z0-9_-]{20,}$/.test(tok)) return null;
  const [r] = await db.select({ i: s.inquiries, ct: s.contacts, co: s.companies }).from(s.inquiries)
    .innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.token, tok));
  return r ?? null;
}

/** NDA signed + Buyer Profile done (when configured). */
async function intakeComplete(inquiryId: string) {
  const db = await getDb();
  const [r] = await db.select({ i: s.inquiries, co: s.companies }).from(s.inquiries).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.id, inquiryId));
  if (!r) return false;
  const l = r.co.listing as ListingConfig;
  const ndaOk = !l.ndaTemplateId || !!r.i.ndaSignedAt;
  const profileOk = !l.buyerProfileFormId || !!r.i.buyerProfileAt;
  return ndaOk && profileOk;
}

export async function getSignPage(tok: string) {
  const r = await inquiryByToken(tok);
  if (!r) return null;
  const db = await getDb();
  const l = r.co.listing as ListingConfig;
  const [template] = l.ndaTemplateId ? await db.select().from(s.esignTemplates).where(eq(s.esignTemplates.id, l.ndaTemplateId)) : [];
  const [form] = l.buyerProfileFormId ? await db.select().from(s.forms).where(eq(s.forms.id, l.buyerProfileFormId)) : [];
  return {
    buyerName: fullName(r.ct), headline: l.headline || r.co.industry, ndaBody: template?.body ?? "", ndaName: template?.name ?? "", hasNdaPdf: !!template?.storageKey,
    ndaSigned: !!r.i.ndaSignedAt, needsNda: !!template, questions: form?.questions ?? [], profileDone: !!r.i.buyerProfileAt || !form, buyerType: (r.ct.profile as Record<string, string>)["Buyer Type"] ?? "",
  };
}

export async function signNda(tok: string, typedName: string, meta: { ip: string; userAgent: string }) {
  const r = await inquiryByToken(tok);
  if (!r) return { ok: false as const, error: "This link is no longer valid." };
  const name = typedName.trim();
  if (name.length < 2 || name.length > 120) return { ok: false as const, error: "Type your full legal name to sign." };
  if (r.i.ndaSignedAt) return { ok: true as const };
  const db = await getDb();
  const [req] = await db.select().from(s.esignRequests).where(and(eq(s.esignRequests.inquiryId, r.i.id), eq(s.esignRequests.status, "sent"))).orderBy(asc(s.esignRequests.createdAt)).limit(1);
  const now = new Date();
  if (req) {
    const signedStorageKey = await stampNda(r.i.orgId, req.templateId, name, now, `Electronically signed by ${name} from IP ${meta.ip}. Record ${r.i.id}.`);
    await db.update(s.esignRequests).set({ status: "signed", signedName: name, signedAt: now, signedStorageKey, audit: { ip: meta.ip, userAgent: meta.userAgent, signedAt: now.toISOString(), typedName: name } }).where(eq(s.esignRequests.id, req.id));
  }
  await db.update(s.inquiries).set({ ndaSignedAt: now, stage: await stageAfter(r.i.orgId, r.i.stage, "NDA Signed") }).where(eq(s.inquiries.id, r.i.id));
  await notifyInquiry(r.i.id, "ndaSigned");
  await afterIntake(r.i.id);
  return { ok: true as const };
}

export async function submitBuyerProfile(tok: string, answers: Record<string, string>) {
  const r = await inquiryByToken(tok);
  if (!r) return { ok: false as const, error: "This link is no longer valid." };
  const db = await getDb();
  const l = r.co.listing as ListingConfig;
  if (!l.buyerProfileFormId) return { ok: true as const };
  const [form] = await db.select().from(s.forms).where(eq(s.forms.id, l.buyerProfileFormId));
  const buyerType = answers["Buyer Type"] ?? "";
  const individual = buyerType === "Individual";
  const visible = (q: { visibleTo: string }) => q.visibleTo === "all" || (buyerType ? (q.visibleTo === "individual") === individual : true);
  const clean: Record<string, string> = {};
  for (const q of form.questions) {
    if (!visible(q)) continue;
    const v = (answers[q.label] ?? "").toString().trim().slice(0, 2000);
    if (q.required && !v) return { ok: false as const, error: `"${q.label}" is required.` };
    clean[q.label] = v;
  }
  await db.insert(s.formResponses).values({ orgId: r.i.orgId, formId: form.id, contactId: r.ct.id, answers: clean });
  await db.update(s.contacts).set({ profile: { ...(r.ct.profile as object), ...clean }, phone: clean["Phone Number"] || r.ct.phone }).where(eq(s.contacts.id, r.ct.id));
  await db.update(s.inquiries).set({ buyerProfileAt: new Date() }).where(eq(s.inquiries.id, r.i.id));
  await afterIntake(r.i.id);
  return { ok: true as const };
}

async function stageAfter(orgId: string, current: string, wanted: string) {
  const db = await getDb();
  const rows = await db.select({ name: s.pipelineStages.name }).from(s.pipelineStages).where(and(eq(s.pipelineStages.orgId, orgId), eq(s.pipelineStages.pipeline, "inquiries"))).orderBy(asc(s.pipelineStages.position));
  const names = rows.map((x) => x.name);
  // Never move a buyer backwards.
  return names.indexOf(wanted) > names.indexOf(current) ? wanted : current;
}

/** After each buyer action: stop reminders when done, then release files (auto) or queue an unlock request (manual). */
/** Draws the buyer's signature onto the template PDF and stores the result. Never blocks signing: on any failure the record still counts as signed. */
async function stampNda(orgId: string, templateId: string, name: string, at: Date, audit: string) {
  try {
    const db = await getDb();
    const [tpl] = await db.select().from(s.esignTemplates).where(and(eq(s.esignTemplates.id, templateId), eq(s.esignTemplates.orgId, orgId)));
    if (!tpl?.storageKey) return null;
    const boxes = (tpl.boxes as { signer: string; page: number; x: number; y: number }[]).filter((b) => b.signer === "Buyer");
    if (!boxes.length) return null;
    return await putFile(orgId, await stampSignature(await getFile(tpl.storageKey), boxes, name, at, audit));
  } catch (e) {
    console.warn("[esign] could not stamp the signed PDF:", e instanceof Error ? e.message : e);
    return null;
  }
}

async function afterIntake(inquiryId: string) {
  if (!(await intakeComplete(inquiryId))) return;
  const db = await getDb();
  const [r] = await db.select({ i: s.inquiries, co: s.companies }).from(s.inquiries).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.id, inquiryId));
  const l = r.co.listing as ListingConfig;
  await db.update(s.enrollments).set({ status: "completed", nextSendAt: null }).where(and(eq(s.enrollments.inquiryId, inquiryId), eq(s.enrollments.status, "active"),
    inArray(s.enrollments.campaignId, db.select({ id: s.campaigns.id }).from(s.campaigns).where(eq(s.campaigns.type, "Sign NDA")))));
  if (!l.cimFolderIds?.length || r.i.filesReleasedAt) return;
  if (l.releaseMode === "auto") { await releaseFiles(inquiryId); return; }
  const [pending] = await db.select({ id: s.unlockRequests.id }).from(s.unlockRequests).where(and(eq(s.unlockRequests.inquiryId, inquiryId), eq(s.unlockRequests.status, "pending")));
  if (!pending) { await db.insert(s.unlockRequests).values({ orgId: r.i.orgId, inquiryId }); await notifyInquiry(inquiryId, "unlockRequest"); }
}

/* =========================================================================
 * Releasing files
 * ========================================================================= */
export async function releaseFiles(inquiryId: string) {
  const db = await getDb();
  const [r] = await db.select({ i: s.inquiries, co: s.companies }).from(s.inquiries).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.id, inquiryId));
  if (!r) throw new Error("Inquiry not found");
  const l = r.co.listing as ListingConfig;
  const now = new Date();
  await db.update(s.unlockRequests).set({ status: "approved", resolvedAt: now }).where(and(eq(s.unlockRequests.inquiryId, inquiryId), eq(s.unlockRequests.status, "pending")));
  if (r.i.filesReleasedAt && r.i.filesExpireAt && r.i.filesExpireAt > now) return { alreadyReleased: true };
  await db.update(s.inquiries).set({ filesReleasedAt: now, filesExpireAt: addDays(now, (await orgSettings(r.i.orgId)).fileAccessDays), stage: await stageAfter(r.i.orgId, r.i.stage, "CIM Released") }).where(eq(s.inquiries.id, inquiryId));
  if (l.cimCampaignId) {
    await enroll({ orgId: r.i.orgId, campaignId: l.cimCampaignId, contactId: r.i.contactId, inquiryId, companyId: r.co.id });
    await processDue();
  }
  return { alreadyReleased: false };
}

export async function denyUnlock(requestId: string) {
  const db = await getDb();
  await db.update(s.unlockRequests).set({ status: "denied", resolvedAt: new Date() }).where(and(eq(s.unlockRequests.id, requestId), eq(s.unlockRequests.status, "pending")));
}

/** Footer text to stamp on PDFs this buyer downloads, or null when the org has watermarking off. */
export async function watermarkFor(tok: string) {
  const r = await inquiryByToken(tok);
  if (!r || !(await orgSettings(r.i.orgId)).watermark) return null;
  return `Confidential - issued to ${fullName(r.ct)} <${r.ct.email}> on ${new Date().toISOString().slice(0, 10)}`;
}

export async function getDataRoom(tok: string) {
  const r = await inquiryByToken(tok);
  if (!r) return { state: "invalid" as const };
  if (!r.i.filesReleasedAt) return { state: "locked" as const, headline: (r.co.listing as ListingConfig).headline ?? r.co.name };
  if (!r.i.filesExpireAt || r.i.filesExpireAt < new Date()) return { state: "expired" as const };
  const db = await getDb();
  const l = r.co.listing as ListingConfig;
  const folders = l.cimFolderIds?.length ? await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.companyId, r.co.id), inArray(s.dataRoomItems.id, l.cimFolderIds))) : [];
  const files = folders.length ? await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.companyId, r.co.id), inArray(s.dataRoomItems.parentId, folders.map((f) => f.id)))) : [];
  return { state: "ok" as const, headline: l.headline ?? r.co.name, expires: r.i.filesExpireAt, folders: folders.map((f) => ({ id: f.id, name: f.name, files: files.filter((x) => x.parentId === f.id).map((x) => ({ id: x.id, name: x.name, size: x.size })) })) };
}

/* =========================================================================
 * Task reminders: 8:00 AM ET on the due date, and again at the due time
 * ========================================================================= */
function tzOffsetMs(at: number, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - at;
}
export function eightAmEastern(due: Date) {
  const tz = "America/New_York";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(due).map((x) => [x.type, x.value]));
  const guess = Date.UTC(+p.year, +p.month - 1, +p.day, 8);
  return new Date(guess - tzOffsetMs(guess, tz));
}

async function sendTaskReminders() {
  const db = await getDb();
  const now = new Date();
  const horizon = addDays(now, 2);
  const rows = await db.select({ t: s.tasks, u: s.users }).from(s.tasks).innerJoin(s.users, eq(s.users.id, s.tasks.assigneeId))
    .where(and(isNull(s.tasks.doneAt), lte(s.tasks.dueAt, horizon)));
  let sent = 0;
  for (const { t, u } of rows) {
    if (!t.dueAt) continue;
    const morning = eightAmEastern(t.dueAt);
    const mails: { flag: "morningRemindedAt" | "remindedAt"; when: string }[] = [];
    if (!t.morningRemindedAt && now >= morning) mails.push({ flag: "morningRemindedAt", when: "today" });
    if (!t.remindedAt && now >= t.dueAt) mails.push({ flag: "remindedAt", when: "now" });
    for (const m of mails) {
      const { html, text } = renderEmail({ ...(await emailBrand(u.orgId)), title: `Task due ${m.when}`, body: `${t.title}${t.description ? `\n\n${t.description}` : ""}`, ctx: {}, signature: "", contactId: u.id, unsubscribe: false });
      const res = await sendEmail({ to: u.email, fromName: (await emailBrand(u.orgId)).brandName || "Reminders", replyTo: u.email, subject: `Reminder: ${t.title}`, html, text });
      if (res.ok) { await db.update(s.tasks).set({ [m.flag]: now }).where(eq(s.tasks.id, t.id)); sent++; }
    }
  }
  return sent;
}

/** The uploaded NDA PDF (if any) for the template attached to this inquiry's listing. */
export async function getNdaFile(tok: string) {
  const r = await inquiryByToken(tok);
  if (!r) return null;
  const l = r.co.listing as ListingConfig;
  if (!l.ndaTemplateId) return null;
  const db = await getDb();
  const [signed] = await db.select({ k: s.esignRequests.signedStorageKey }).from(s.esignRequests).where(and(eq(s.esignRequests.inquiryId, r.i.id), eq(s.esignRequests.status, "signed")));
  if (signed?.k) return { key: signed.k, name: "Signed NDA.pdf" };
  const [t] = await db.select().from(s.esignTemplates).where(and(eq(s.esignTemplates.id, l.ndaTemplateId), eq(s.esignTemplates.orgId, r.i.orgId)));
  return t?.storageKey ? { key: t.storageKey, name: t.fileName ?? "NDA.pdf" } : null;
}
