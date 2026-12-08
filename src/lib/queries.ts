import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { SessionUser } from "./auth";
import { resolveBrand } from "./brand";
import { configured } from "./mailbox/providers";
import { orgSettings } from "./org-settings";
import type { Company, Contact, Inquiry } from "./mock-data";

export const ACTIVE_STAGES = ["Listed", "LOI", "Escrow", "Purchase Agreement"];
export const UNDER_CONTRACT = ["LOI", "Escrow", "Purchase Agreement"];
const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");
const fmtDateTime = (d: Date) => d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const fullName = (c: { firstName: string; lastName: string }) => `${c.firstName} ${c.lastName}`.trim();

export async function getStages(orgId: string) {
  const db = await getDb();
  const rows = await db.select().from(s.pipelineStages).where(eq(s.pipelineStages.orgId, orgId)).orderBy(asc(s.pipelineStages.position));
  const by = (p: string) => rows.filter((r) => r.pipeline === p).map((r) => r.name);
  return { companies: by("companies"), listings: by("listings"), inquiries: by("inquiries") };
}
export type Stages = Awaited<ReturnType<typeof getStages>>;

export async function getTeam(orgId: string) {
  const db = await getDb();
  return db.select({ id: s.users.id, name: s.users.name, email: s.users.email, role: s.users.role }).from(s.users).where(eq(s.users.orgId, orgId)).orderBy(asc(s.users.name));
}

/* ---------- Dashboard ---------- */
export async function getTasks(user: SessionUser, assigneeId?: string) {
  const db = await getDb();
  const rows = await db
    .select({ id: s.tasks.id, title: s.tasks.title, dueAt: s.tasks.dueAt, assignee: s.users.name, contact: s.contacts.firstName, contactLast: s.contacts.lastName, contactId: s.contacts.id, company: s.companies.name, companyId: s.companies.id })
    .from(s.tasks)
    .leftJoin(s.users, eq(s.users.id, s.tasks.assigneeId)).leftJoin(s.contacts, eq(s.contacts.id, s.tasks.contactId)).leftJoin(s.companies, eq(s.companies.id, s.tasks.companyId))
    .where(and(eq(s.tasks.orgId, user.orgId), isNull(s.tasks.doneAt), user.role === "admin" ? (assigneeId ? eq(s.tasks.assigneeId, assigneeId) : undefined) : eq(s.tasks.assigneeId, user.id)))
    .orderBy(asc(s.tasks.dueAt));
  const now = Date.now();
  const bucket = (d: Date | null): "none" | "overdue" | "today" | "upcoming" => {
    if (!d) return "none";
    const day = (x: Date) => x.toLocaleDateString("en-US", { timeZone: "America/New_York" });
    if (day(d) === day(new Date(now))) return "today";
    return d.getTime() < now ? "overdue" : "upcoming";
  };
  return rows.map((r) => ({
    id: r.id, title: r.title, due: fmtDate(r.dueAt), bucket: bucket(r.dueAt), overdue: bucket(r.dueAt) === "overdue",
    assignee: r.assignee ?? "", contact: r.contact ? `${r.contact} ${r.contactLast}`.trim() : "", contactId: r.contactId, company: r.company ?? "", companyId: r.companyId,
  }));
}

const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
const last12 = () => Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (11 - i)); return d; });

export async function getDashboard(user: SessionUser, brokerId?: string) {
  const db = await getDb();
  const scopeBroker = user.role === "admin" ? brokerId : user.id;
  const cWhere = and(eq(s.companies.orgId, user.orgId), scopeBroker ? eq(s.companies.brokerId, scopeBroker) : undefined);
  const companies = await db.select().from(s.companies).where(cWhere);

  const sum = (rows: typeof companies) => ({ value: rows.reduce((a, c) => a + c.asking, 0), count: rows.length });
  const yearStart = new Date(new Date().getFullYear(), 0, 1);
  const dealFlow = {
    active: sum(companies.filter((c) => c.listingStage && ACTIVE_STAGES.includes(c.listingStage))),
    underContract: sum(companies.filter((c) => c.listingStage && UNDER_CONTRACT.includes(c.listingStage))),
    sold: sum(companies.filter((c) => c.listingStage === "Sold" && c.soldAt && c.soldAt >= yearStart)),
  };

  const since = new Date(); since.setMonth(since.getMonth() - 11); since.setDate(1); since.setHours(0, 0, 0, 0);
  const inqRows = await db.select({ createdAt: s.inquiries.createdAt, source: s.inquiries.source, companyId: s.inquiries.companyId }).from(s.inquiries)
    .innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(and(cWhere, gte(s.inquiries.createdAt, since)));
  const months = last12();
  const label = (d: Date) => d.toLocaleString("en-US", { month: "short" });
  const inquiriesMonthly = months.map((d) => {
    const rows = inqRows.filter((r) => monthKey(r.createdAt) === monthKey(d));
    const bySource: Record<string, number> = {};
    rows.forEach((r) => (bySource[r.source] = (bySource[r.source] ?? 0) + 1));
    return { month: label(d), total: rows.length, ...bySource };
  });
  const sources = [...new Set(inqRows.map((r) => r.source))];
  const yearsOf = (dates: Date[]) => [...new Set(dates.map((d) => d.getFullYear()))].sort();
  const inquiriesYearly = yearsOf(inqRows.map((r) => r.createdAt)).map((y) => {
    const rows = inqRows.filter((r) => r.createdAt.getFullYear() === y); const bySource: Record<string, number> = {};
    rows.forEach((r) => (bySource[r.source] = (bySource[r.source] ?? 0) + 1));
    return { month: String(y), total: rows.length, ...bySource };
  });
  const sold = companies.filter((c) => c.listingStage === "Sold" && c.soldAt);
  const soldMonthly = months.map((d) => ({ month: label(d), total: sold.filter((c) => monthKey(c.soldAt!) === monthKey(d)).reduce((a, c) => a + c.asking, 0) }));
  const soldYearly = yearsOf(sold.map((c) => c.soldAt!)).map((y) => ({ month: String(y), total: sold.filter((c) => c.soldAt!.getFullYear() === y).reduce((a, c) => a + c.asking, 0) }));

  const stages = await getStages(user.orgId);
  const inqStageRows = await db.select({ stage: s.inquiries.stage }).from(s.inquiries).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(cWhere);
  const count = (names: string[], pick: (i: number) => string | null | undefined, rows: unknown[]) => names.map((stage) => ({ stage, count: rows.filter((_, i) => pick(i) === stage).length }));
  const pipelines = {
    companies: count(stages.companies, (i) => companies.filter((c) => !c.listingStage)[i]?.stage, companies.filter((c) => !c.listingStage)),
    listings: count(stages.listings, (i) => companies.filter((c) => c.listingStage)[i]?.listingStage, companies.filter((c) => c.listingStage)),
    inquiries: count(stages.inquiries, (i) => inqStageRows[i]?.stage, inqStageRows),
  };
  return { dealFlow, inquiriesMonthly, inquiriesYearly, sources, soldMonthly, soldYearly, pipelines };
}

/* ---------- Companies / listings ---------- */
type CompanyRow = typeof s.companies.$inferSelect;
export async function listCompanies(user: SessionUser): Promise<Company[]> {
  const db = await getDb();
  const rows = await db.select({ c: s.companies, broker: s.users.name, contact: s.contacts }).from(s.companies)
    .leftJoin(s.users, eq(s.users.id, s.companies.brokerId)).leftJoin(s.contacts, eq(s.contacts.id, s.companies.mainContactId))
    .where(and(eq(s.companies.orgId, user.orgId), user.role === "admin" ? undefined : eq(s.companies.brokerId, user.id))).orderBy(desc(s.companies.createdAt));
  return rows.map(({ c, broker, contact }) => toCompany(c, broker ?? "", contact));
}

function toCompany(c: CompanyRow, broker: string, contact: typeof s.contacts.$inferSelect | null): Company {
  return {
    id: c.id, name: c.name, stage: c.stage, listingStage: c.listingStage ?? undefined, city: c.city, industry: c.industry, leadSource: c.leadSource, broker,
    contact: contact ? { name: fullName(contact), email: contact.email ?? "", phone: contact.phone, role: c.contactRole as "Main Contact" | "Referrer" } : null,
    asking: c.asking, revenue: c.revenue, cashFlow: c.cashFlow, ebitda: c.ebitda,
  };
}

export async function getCompany(user: SessionUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [row] = await db.select({ c: s.companies, broker: s.users.name, brokerEmail: s.users.email, contact: s.contacts }).from(s.companies)
    .leftJoin(s.users, eq(s.users.id, s.companies.brokerId)).leftJoin(s.contacts, eq(s.contacts.id, s.companies.mainContactId))
    .where(and(eq(s.companies.id, id), eq(s.companies.orgId, user.orgId)));
  if (!row) return null;
  if (user.role !== "admin" && row.c.brokerId !== user.id) return null;
  const [notes, items, tasks] = await Promise.all([
    db.select({ id: s.notes.id, text: s.notes.text, at: s.notes.createdAt, by: s.users.name }).from(s.notes).leftJoin(s.users, eq(s.users.id, s.notes.authorId)).where(eq(s.notes.companyId, id)).orderBy(desc(s.notes.createdAt)),
    db.select().from(s.dataRoomItems).where(eq(s.dataRoomItems.companyId, id)).orderBy(asc(s.dataRoomItems.name)),
    db.select({ id: s.tasks.id, title: s.tasks.title, dueAt: s.tasks.dueAt }).from(s.tasks).where(and(eq(s.tasks.companyId, id), isNull(s.tasks.doneAt))),
  ]);
  return {
    company: toCompany(row.c, row.broker ?? "", row.contact), brokerEmail: row.brokerEmail ?? "", listing: row.c.listing,
    notes: notes.map((n) => ({ id: n.id, text: n.text, by: n.by ?? "Unknown", at: fmtDate(n.at) })),
    items: items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, parentId: i.parentId, size: i.size, updated: fmtDate(i.createdAt) })),
    tasks: tasks.map((t) => ({ id: t.id, title: t.title, due: t.dueAt ? fmtDateTime(t.dueAt) : "" })),
  };
}

/* ---------- Contacts / inquiries / unlock ---------- */
export async function listContacts(user: SessionUser): Promise<Contact[]> {
  const db = await getDb();
  const rows = await db.select({ c: s.contacts, company: s.companies.name }).from(s.contacts)
    .leftJoin(s.companies, eq(s.companies.mainContactId, s.contacts.id)).where(eq(s.contacts.orgId, user.orgId)).orderBy(desc(s.contacts.createdAt));
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.c.id) && seen.add(r.c.id)).map(({ c, company }) => ({
    id: c.id, name: fullName(c), email: c.email ?? "", phone: c.phone || "-", type: c.type as Contact["type"], company: company ?? "", created: fmtDate(c.createdAt),
  }));
}

export async function listInquiries(user: SessionUser): Promise<Inquiry[]> {
  const db = await getDb();
  const rows = await db.select({ i: s.inquiries, ct: s.contacts, co: s.companies }).from(s.inquiries)
    .innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId))
    .where(and(eq(s.inquiries.orgId, user.orgId), user.role === "admin" ? undefined : eq(s.companies.brokerId, user.id))).orderBy(desc(s.inquiries.createdAt));
  const signed = new Set((await db.select({ id: s.esignRequests.inquiryId }).from(s.esignRequests).where(and(eq(s.esignRequests.orgId, user.orgId), isNotNull(s.esignRequests.signedStorageKey)))).map((x) => x.id));
  return rows.map(({ i, ct, co }) => ({ id: i.id, contact: fullName(ct), company: co.name, source: i.source, stage: i.stage, ndaSigned: !!i.ndaSignedAt, signedPdf: signed.has(i.id), date: fmtDate(i.createdAt) }));
}

export async function listUnlockRequests(user: SessionUser) {
  const db = await getDb();
  const rows = await db.select({ u: s.unlockRequests, ct: s.contacts, co: s.companies }).from(s.unlockRequests)
    .innerJoin(s.inquiries, eq(s.inquiries.id, s.unlockRequests.inquiryId)).innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId))
    .where(and(eq(s.unlockRequests.orgId, user.orgId), eq(s.unlockRequests.status, "pending"), user.role === "admin" ? undefined : eq(s.companies.brokerId, user.id))).orderBy(desc(s.unlockRequests.createdAt));
  return rows.map(({ u, ct, co }) => ({ id: u.id, contact: fullName(ct), email: ct.email ?? "", company: co.name, files: "Listing Files - CIM", requested: fmtDateTime(u.createdAt) }));
}

export async function countBadges(user: SessionUser) {
  const db = await getDb();
  const [{ tasks }] = await db.select({ tasks: sql<number>`count(*)::int` }).from(s.tasks).where(and(eq(s.tasks.orgId, user.orgId), isNull(s.tasks.doneAt), eq(s.tasks.assigneeId, user.id)));
  const [{ unlocks }] = await db.select({ unlocks: sql<number>`count(*)::int` }).from(s.unlockRequests).where(and(eq(s.unlockRequests.orgId, user.orgId), eq(s.unlockRequests.status, "pending")));
  return { tasks, unlocks };
}


/* ---------- Pickers ---------- */
export async function getContactOptions(user: SessionUser) {
  const db = await getDb();
  const rows = await db.select({ id: s.contacts.id, f: s.contacts.firstName, l: s.contacts.lastName, email: s.contacts.email }).from(s.contacts).where(eq(s.contacts.orgId, user.orgId)).orderBy(asc(s.contacts.firstName));
  return rows.map((r) => ({ id: r.id, name: `${r.f} ${r.l}`.trim(), email: r.email ?? "" }));
}
export async function getCompanyOptions(user: SessionUser) {
  const db = await getDb();
  const rows = await db.select({ id: s.companies.id, name: s.companies.name, listingStage: s.companies.listingStage }).from(s.companies)
    .where(and(eq(s.companies.orgId, user.orgId), user.role === "admin" ? undefined : eq(s.companies.brokerId, user.id))).orderBy(asc(s.companies.name));
  return rows;
}

export async function getContactTypes(orgId: string) {
  const db = await getDb();
  const custom = await db.select({ name: s.contactTypes.name }).from(s.contactTypes).where(eq(s.contactTypes.orgId, orgId)).orderBy(asc(s.contactTypes.name));
  return ["Buyer", "Seller", "Referrer", ...custom.map((c) => c.name)];
}

/* ---------- Sent emails ---------- */
export async function listSentEmails(user: SessionUser, limit = 200) {
  const db = await getDb();
  const rows = await db.select({ e: s.sentEmails, ct: s.contacts, camp: s.campaigns, co: s.companies, sender: s.users.name }).from(s.sentEmails)
    .leftJoin(s.contacts, eq(s.contacts.id, s.sentEmails.contactId)).leftJoin(s.campaigns, eq(s.campaigns.id, s.sentEmails.campaignId))
    .leftJoin(s.companies, eq(s.companies.id, s.sentEmails.companyId)).leftJoin(s.users, eq(s.users.id, s.sentEmails.senderId))
    .where(and(eq(s.sentEmails.orgId, user.orgId), user.role === "admin" ? undefined : eq(s.sentEmails.senderId, user.id))).orderBy(desc(s.sentEmails.sentAt)).limit(limit);
  return rows.map(({ e, ct, camp, co, sender }) => ({
    id: e.id, contact: ct ? fullName(ct) : e.toEmail, email: e.toEmail, sender: sender ?? "", type: camp?.type ?? "Basic Text", campaign: camp?.name ?? "-", company: co?.name ?? "-",
    status: e.status === "sent" ? "Sent" : e.status === "bounced" ? "Bounced" : "Failed", step: `Step ${e.step} of ${e.totalSteps}`, at: fmtDateTime(e.sentAt), error: e.error ?? "",
  }));
}

/** Campaigns, forms and e-sign templates a listing can attach to. */
export async function getListingOptions(orgId: string) {
  const db = await getDb();
  const [camps, frms, tpls] = await Promise.all([
    db.select({ id: s.campaigns.id, name: s.campaigns.name, type: s.campaigns.type }).from(s.campaigns).where(eq(s.campaigns.orgId, orgId)).orderBy(asc(s.campaigns.name)),
    db.select({ id: s.forms.id, name: s.forms.name, type: s.forms.type }).from(s.forms).where(eq(s.forms.orgId, orgId)).orderBy(asc(s.forms.name)),
    db.select({ id: s.esignTemplates.id, name: s.esignTemplates.name, type: s.esignTemplates.type, status: s.esignTemplates.status }).from(s.esignTemplates).where(eq(s.esignTemplates.orgId, orgId)).orderBy(asc(s.esignTemplates.name)),
  ]);
  return { campaigns: camps, forms: frms, templates: tpls.filter((t) => t.type === "Listing NDA" && t.status === "Active") };
}
export type ListingOptions = Awaited<ReturnType<typeof getListingOptions>>;

/* ---------- Campaigns ---------- */
const MARKETING_TYPES = ["Single Listing", "Multiple Listings", "Basic Text"];
const AUTOMATED_TYPES = ["Sign NDA", "Unlock Files", "Inquiry No NDA"];

export async function listCampaigns(user: SessionUser, kind: "marketing" | "automated") {
  const db = await getDb();
  const types = kind === "marketing" ? MARKETING_TYPES : AUTOMATED_TYPES;
  const rows = await db.select({ c: s.campaigns, by: s.users.name }).from(s.campaigns).leftJoin(s.users, eq(s.users.id, s.campaigns.createdBy))
    .where(and(eq(s.campaigns.orgId, user.orgId), inArray(s.campaigns.type, types as never))).orderBy(desc(s.campaigns.createdAt));
  const stats = await db.select({ campaignId: s.enrollments.campaignId, status: s.enrollments.status, n: sql<number>`count(*)::int` }).from(s.enrollments)
    .where(eq(s.enrollments.orgId, user.orgId)).groupBy(s.enrollments.campaignId, s.enrollments.status);
  const n = (id: string, st: string) => stats.find((x) => x.campaignId === id && x.status === st)?.n ?? 0;
  return rows.map(({ c, by }) => ({
    id: c.id, name: c.name, type: c.type, by: by ?? "-", created: fmtDate(c.createdAt),
    completed: n(c.id, "completed"), paused: n(c.id, "paused"), replied: n(c.id, "replied"), bounced: n(c.id, "bounced"),
  }));
}

export async function getCampaign(user: SessionUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [c] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  if (!c) return null;
  const enrolled = await db.select({ ct: s.contacts, e: s.enrollments }).from(s.enrollments).innerJoin(s.contacts, eq(s.contacts.id, s.enrollments.contactId))
    .where(eq(s.enrollments.campaignId, id)).orderBy(desc(s.enrollments.createdAt)).limit(200);
  return {
    id: c.id, name: c.name, type: c.type, steps: c.steps, listingIds: c.listingIds, includeUnsubscribe: c.includeUnsubscribe,
    enrolled: enrolled.map(({ ct, e }) => ({ id: e.id, name: fullName(ct), email: ct.email ?? "", status: e.status, step: `${Math.min(e.nextStep + (e.status === "completed" ? 0 : 1), c.steps.length)} of ${c.steps.length}` })),
  };
}

/** Everyone a marketing campaign can target, with the listings they've inquired on (for the "Listing inquired on" filter). */
export async function getCampaignAudience(user: SessionUser) {
  const db = await getDb();
  const [people, inq, listings] = await Promise.all([
    db.select().from(s.contacts).where(and(eq(s.contacts.orgId, user.orgId), eq(s.contacts.unsubscribed, false))).orderBy(asc(s.contacts.firstName)),
    db.select({ contactId: s.inquiries.contactId, company: s.companies.name }).from(s.inquiries).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.orgId, user.orgId)),
    db.select({ id: s.companies.id, name: s.companies.name, city: s.companies.city }).from(s.companies).where(and(eq(s.companies.orgId, user.orgId), sql`${s.companies.listingStage} is not null`)).orderBy(asc(s.companies.name)),
  ]);
  return {
    contacts: people.filter((p) => p.email).map((p) => ({ id: p.id, name: fullName(p), email: p.email!, type: p.type, inquiredOn: inq.filter((i) => i.contactId === p.id).map((i) => i.company) })),
    listings,
  };
}

/* ---------- Forms ---------- */
export async function listForms(user: SessionUser) {
  const db = await getDb();
  const rows = await db.select().from(s.forms).where(eq(s.forms.orgId, user.orgId)).orderBy(desc(s.forms.createdAt));
  return rows.map((f) => ({ id: f.id, name: f.name, type: f.type, status: f.status, created: fmtDate(f.createdAt) }));
}

export async function getForm(user: SessionUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [f] = await db.select().from(s.forms).where(and(eq(s.forms.id, id), eq(s.forms.orgId, user.orgId)));
  if (!f) return null;
  const [responses, fields] = await Promise.all([
    db.select({ r: s.formResponses, ct: s.contacts }).from(s.formResponses).leftJoin(s.contacts, eq(s.contacts.id, s.formResponses.contactId)).where(eq(s.formResponses.formId, id)).orderBy(desc(s.formResponses.createdAt)).limit(200),
    db.select({ name: s.customFields.name, fieldType: s.customFields.fieldType }).from(s.customFields).where(and(eq(s.customFields.orgId, user.orgId), eq(s.customFields.scope, "contact"))).orderBy(asc(s.customFields.name)),
  ]);
  return {
    form: { id: f.id, name: f.name, type: f.type, status: f.status, questions: f.questions },
    responses: responses.map(({ r, ct }) => ({ id: r.id, who: ct ? fullName(ct) : "Anonymous", at: fmtDateTime(r.createdAt), answers: r.answers })),
    customFields: fields,
  };
}

/* ---------- E-signatures ---------- */
export async function listEsign(user: SessionUser) {
  const db = await getDb();
  const [templates, requests] = await Promise.all([
    db.select().from(s.esignTemplates).where(eq(s.esignTemplates.orgId, user.orgId)).orderBy(desc(s.esignTemplates.createdAt)),
    db.select({ r: s.esignRequests, t: s.esignTemplates.name, ct: s.contacts, co: s.companies.name }).from(s.esignRequests)
      .innerJoin(s.esignTemplates, eq(s.esignTemplates.id, s.esignRequests.templateId)).leftJoin(s.contacts, eq(s.contacts.id, s.esignRequests.contactId))
      .leftJoin(s.inquiries, eq(s.inquiries.id, s.esignRequests.inquiryId)).leftJoin(s.companies, eq(s.companies.id, s.inquiries.companyId))
      .where(eq(s.esignRequests.orgId, user.orgId)).orderBy(desc(s.esignRequests.createdAt)).limit(200),
  ]);
  return {
    templates: templates.map((t) => ({ id: t.id, name: t.name, type: t.type, signers: t.signers.join(", "), created: fmtDate(t.createdAt), status: t.status, hasPdf: !!t.storageKey })),
    requests: requests.map(({ r, t, ct, co }) => ({ id: r.id, doc: t, signer: ct ? fullName(ct) : "", listing: co ?? "-", status: r.status === "signed" ? "Signed" : "Sent", at: fmtDate(r.signedAt ?? r.createdAt) })),
  };
}

/* ---------- Settings ---------- */
export async function getSettings(user: SessionUser) {
  const db = await getDb();
  const [[org], members, fields, sources, types, stages, [mb], [me]] = await Promise.all([
    db.select().from(s.orgs).where(eq(s.orgs.id, user.orgId)),
    db.select({ id: s.users.id, name: s.users.name, email: s.users.email, role: s.users.role }).from(s.users).where(eq(s.users.orgId, user.orgId)).orderBy(asc(s.users.name)),
    db.select().from(s.customFields).where(eq(s.customFields.orgId, user.orgId)).orderBy(asc(s.customFields.name)),
    db.select().from(s.leadSources).where(eq(s.leadSources.orgId, user.orgId)).orderBy(asc(s.leadSources.name)),
    db.select().from(s.contactTypes).where(eq(s.contactTypes.orgId, user.orgId)).orderBy(asc(s.contactTypes.name)),
    getStages(user.orgId),
    db.select({ provider: s.mailboxes.provider, email: s.mailboxes.email, status: s.mailboxes.status, canRead: s.mailboxes.canRead, lastError: s.mailboxes.lastError }).from(s.mailboxes).where(eq(s.mailboxes.userId, user.id)),
    db.select({ notifyPrefs: s.users.notifyPrefs }).from(s.users).where(eq(s.users.id, user.id)),
  ]);
  return {
    usage: user.role === "admin" ? await getUsage(user.orgId) : null,
    orgSettings: await orgSettings(user.orgId), orgSlug: org.slug,
    inboundLog: user.role === "admin" ? (await db.select().from(s.inboundEmails).where(eq(s.inboundEmails.orgId, user.orgId)).orderBy(desc(s.inboundEmails.createdAt)).limit(10)).map((e) => ({ id: e.id, from: e.fromAddr, subject: e.subject, status: e.status, detail: e.detail, at: fmtDateTime(e.createdAt) })) : [],
    mailbox: mb ?? null, mailProviders: { google: configured("google"), microsoft: configured("microsoft") }, notifyPrefs: me?.notifyPrefs ?? {},
    org: { name: org.name, timezone: org.timezone, inboundKey: user.role === "admin" ? org.inboundKey : "", brand: org.brand, resolved: resolveBrand(org.id, org.name, org.brand, org.slug === DEFAULT_ORG_SLUG) },
    members, customFields: fields.map((f) => ({ id: f.id, name: f.name, scope: f.scope, fieldType: f.fieldType })),
    leadSources: sources.map((x) => ({ id: x.id, name: x.name })), contactTypes: types.map((x) => ({ id: x.id, name: x.name })), stages,
    signature: user.signature,
  };
}
async function getUsage(orgId: string) {
  const db = await getDb();
  const since = new Date(Date.now() - 30 * 864e5);
  const n = async (q: Promise<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  const [members, contacts, companies, listings, emails, bytes] = await Promise.all([
    n(db.select({ n: count() }).from(s.users).where(eq(s.users.orgId, orgId))),
    n(db.select({ n: count() }).from(s.contacts).where(eq(s.contacts.orgId, orgId))),
    n(db.select({ n: count() }).from(s.companies).where(eq(s.companies.orgId, orgId))),
    n(db.select({ n: count() }).from(s.companies).where(and(eq(s.companies.orgId, orgId), isNotNull(s.companies.listingStage)))),
    n(db.select({ n: count() }).from(s.sentEmails).where(and(eq(s.sentEmails.orgId, orgId), gte(s.sentEmails.sentAt, since)))),
    n(db.select({ n: sql<number>`coalesce(sum(${s.dataRoomItems.size}), 0)` }).from(s.dataRoomItems).where(and(eq(s.dataRoomItems.orgId, orgId), eq(s.dataRoomItems.kind, "file")))),
  ]);
  return { members, contacts, companies, listings, emails30d: emails, storageBytes: bytes };
}
export type SettingsData = Awaited<ReturnType<typeof getSettings>>;

/* ---------- Branding ---------- */
export const DEFAULT_ORG_SLUG = "tupelo";

export async function getOrgBrand(orgId: string) {
  const db = await getDb();
  const [o] = await db.select().from(s.orgs).where(eq(s.orgs.id, orgId));
  return o ? resolveBrand(o.id, o.name, o.brand, o.slug === DEFAULT_ORG_SLUG) : null;
}

/** Login page branding: the org that owns this host, if any. */
export async function getBrandForHost(host: string | null) {
  const h = (host ?? "").toLowerCase().split(":")[0];
  if (!h) return null;
  const db = await getDb();
  const [o] = await db.select().from(s.orgs).where(eq(s.orgs.domain, h));
  return o ? resolveBrand(o.id, o.name, o.brand, o.slug === DEFAULT_ORG_SLUG) : null;
}

/** Branding for public pages, resolved from the capability they hold (inquiry token / form id / contact id). */
export async function getBrandForToken(tok: string) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(tok)) return null;
  const db = await getDb();
  const [r] = await db.select({ orgId: s.inquiries.orgId }).from(s.inquiries).where(eq(s.inquiries.token, tok));
  return r ? getOrgBrand(r.orgId) : null;
}
export async function getBrandForForm(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select({ orgId: s.forms.orgId }).from(s.forms).where(eq(s.forms.id, id));
  return r ? getOrgBrand(r.orgId) : null;
}
export async function getBrandForContact(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [r] = await db.select({ orgId: s.contacts.orgId }).from(s.contacts).where(eq(s.contacts.id, id));
  return r ? getOrgBrand(r.orgId) : null;
}


/* ---------- Platform (marketing blog + sales leads). Callers must have passed requirePlatformAdmin(). ---------- */
export async function listAllPosts() {
  const db = await getDb();
  const rows = await db.select().from(s.posts).orderBy(desc(s.posts.publishedAt));
  return rows.map((p) => ({ id: p.id, slug: p.slug, title: p.title, category: p.category, draft: p.draft, date: fmtDate(p.publishedAt), scheduled: p.publishedAt.getTime() > Date.now() }));
}
export async function getPostForEdit(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [p] = await db.select().from(s.posts).where(eq(s.posts.id, id));
  return p ? { id: p.id, slug: p.slug, title: p.title, category: p.category, excerpt: p.excerpt, body: p.body, draft: p.draft, publishedAt: p.publishedAt.toISOString().slice(0, 16) } : null;
}
export async function postCategoriesAll() {
  const db = await getDb();
  return (await db.selectDistinct({ c: s.posts.category }).from(s.posts).orderBy(asc(s.posts.category))).map((r) => r.c);
}
export async function listLeads() {
  const db = await getDb();
  const rows = await db.select().from(s.salesLeads).orderBy(desc(s.salesLeads.createdAt)).limit(500);
  return rows.map((l) => ({ id: l.id, name: l.name, email: l.email, company: l.company, phone: l.phone, message: l.message, source: l.source, status: l.status, notes: l.notes, at: fmtDateTime(l.createdAt) }));
}

/** Platform screen: every org with headcount, listings and its admins. */
export async function listTenants() {
  const db = await getDb();
  const [orgs, users, listings] = await Promise.all([
    db.select().from(s.orgs).orderBy(asc(s.orgs.createdAt)),
    db.select({ id: s.users.id, orgId: s.users.orgId, name: s.users.name, email: s.users.email, role: s.users.role, platformAdmin: s.users.platformAdmin }).from(s.users),
    db.select({ orgId: s.companies.orgId, n: count() }).from(s.companies).where(isNotNull(s.companies.listingStage)).groupBy(s.companies.orgId),
  ]);
  return orgs.map((o) => ({
    id: o.id, name: o.name, slug: o.slug, domain: o.domain ?? "", created: fmtDateTime(o.createdAt), isPlatformOrg: o.slug === DEFAULT_ORG_SLUG,
    members: users.filter((u) => u.orgId === o.id).length, listings: Number(listings.find((l) => l.orgId === o.id)?.n ?? 0),
    admins: users.filter((u) => u.orgId === o.id && u.role === "admin" && !u.platformAdmin).map((u) => ({ id: u.id, name: u.name, email: u.email })),
  }));
}
