"use server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import type { ListingConfig } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { fail, ok, ownCompany, requireUser } from "./guard";

const uuid = z.string().uuid();
const optUuid = z.string().uuid().nullish().or(z.literal("").transform(() => null));

/* ---------- Tasks ---------- */
const TaskIn = z.object({ title: z.string().trim().min(1, "Title is required").max(200), description: z.string().max(2000).default(""), due: z.string().nullish(), assigneeId: optUuid, contactId: optUuid, companyId: optUuid });
export async function createTask(input: z.input<typeof TaskIn>) {
  const user = await requireUser(); const p = TaskIn.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  if (p.data.companyId && !(await ownCompany(user, p.data.companyId))) return fail("Company not found");
  const due = p.data.due ? new Date(p.data.due) : null;
  if (due && Number.isNaN(due.getTime())) return fail("Invalid due date");
  const [row] = await db.insert(s.tasks).values({ orgId: user.orgId, title: p.data.title, description: p.data.description, dueAt: due, assigneeId: p.data.assigneeId ?? user.id, contactId: p.data.contactId ?? null, companyId: p.data.companyId ?? null }).returning({ id: s.tasks.id });
  return ok(row);
}
export async function completeTask(id: string) {
  const user = await requireUser(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  await db.update(s.tasks).set({ doneAt: new Date() }).where(and(eq(s.tasks.id, id), eq(s.tasks.orgId, user.orgId)));
  return ok();
}
export async function deleteTask(id: string) {
  const user = await requireUser(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  await db.delete(s.tasks).where(and(eq(s.tasks.id, id), eq(s.tasks.orgId, user.orgId)));
  return ok();
}

/* ---------- Companies ---------- */
const CompanyIn = z.object({ name: z.string().trim().min(1, "Name is required").max(200), stage: z.string().min(1), industry: z.string().max(120).default("") });
export async function createCompany(input: z.input<typeof CompanyIn>) {
  const user = await requireUser(); const p = CompanyIn.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const [row] = await db.insert(s.companies).values({ orgId: user.orgId, brokerId: user.id, ...p.data }).returning({ id: s.companies.id });
  return ok(row);
}

const CompanyPatch = z.object({ name: z.string().trim().min(1).max(200).optional(), stage: z.string().min(1).optional(), city: z.string().max(120).optional(), industry: z.string().max(120).optional(), leadSource: z.string().max(120).optional(), brokerId: uuid.optional() });
export async function updateCompany(id: string, patch: z.input<typeof CompanyPatch>) {
  const user = await requireUser(); const p = CompanyPatch.safeParse(patch);
  if (!p.success) return fail(p.error.issues[0].message);
  const c = await ownCompany(user, id); if (!c) return fail("Company not found");
  const db = await getDb();
  if (p.data.brokerId) {
    if (user.role !== "admin") return fail("Only admins can change the broker");
    const [b] = await db.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.id, p.data.brokerId), eq(s.users.orgId, user.orgId)));
    if (!b) return fail("Broker not found");
  }
  await db.update(s.companies).set(p.data).where(eq(s.companies.id, id));
  return ok();
}

const Fin = z.object({ asking: z.coerce.number().min(0), cashFlow: z.coerce.number().min(0), ebitda: z.coerce.number().min(0), revenue: z.coerce.number().min(0) });
export async function updateFinancials(id: string, input: z.input<typeof Fin>) {
  const user = await requireUser(); const p = Fin.safeParse(input);
  if (!p.success) return fail("Enter numbers only (no currency symbols).");
  if (!(await ownCompany(user, id))) return fail("Company not found");
  const db = await getDb(); await db.update(s.companies).set(p.data).where(eq(s.companies.id, id));
  return ok();
}

export async function assignContact(companyId: string, contactId: string, role: "Main Contact" | "Referrer") {
  const user = await requireUser();
  if (!(await ownCompany(user, companyId))) return fail("Company not found");
  const db = await getDb();
  const [ct] = await db.select({ id: s.contacts.id }).from(s.contacts).where(and(eq(s.contacts.id, contactId), eq(s.contacts.orgId, user.orgId)));
  if (!ct) return fail("Contact not found. Add them to Contacts first.");
  await db.update(s.companies).set({ mainContactId: ct.id, contactRole: role }).where(eq(s.companies.id, companyId));
  return ok();
}

export async function addNote(companyId: string, text: string) {
  const user = await requireUser(); const t = text.trim();
  if (!t) return fail("Write something first."); if (t.length > 5000) return fail("Note is too long.");
  if (!(await ownCompany(user, companyId))) return fail("Company not found");
  const db = await getDb(); await db.insert(s.notes).values({ orgId: user.orgId, companyId, authorId: user.id, text: t });
  return ok();
}

export async function createFolder(companyId: string, name: string) {
  const user = await requireUser(); const n = name.trim();
  if (!n || n.length > 120) return fail("Enter a folder name.");
  if (!(await ownCompany(user, companyId))) return fail("Company not found");
  const db = await getDb();
  const [row] = await db.insert(s.dataRoomItems).values({ orgId: user.orgId, companyId, kind: "folder", name: n }).returning({ id: s.dataRoomItems.id });
  return ok(row);
}

const ListingIn = z.object({
  stage: z.string().min(1), headline: z.string().max(200).default(""), description: z.string().max(5000).default(""), tags: z.array(z.string()).default([]),
  marketplaces: z.record(z.string(), z.object({ posted: z.boolean(), url: z.string().max(500).optional(), adNumber: z.string().max(20).optional() })).default({}),
  ndaTemplateId: optUuid, buyerProfileFormId: optUuid, ndaCampaignId: optUuid, noNdaCampaignId: optUuid, cimCampaignId: optUuid,
  cimFolderIds: z.array(uuid).default([]), releaseMode: z.enum(["auto", "manual"]).default("manual"), published: z.boolean().default(false),
});
/** "Submit Listing": validates marketplace Ad #s (7 digits, needed to match inbound inquiry emails) and saves automation config. */
export async function saveListing(companyId: string, input: z.input<typeof ListingIn>) {
  const user = await requireUser(); const p = ListingIn.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const c = await ownCompany(user, companyId); if (!c) return fail("Company not found");
  for (const [name, m] of Object.entries(p.data.marketplaces)) {
    if (m.posted && name === "BizBuySell" && !/^\d{7}$/.test(m.adNumber ?? "")) return fail("BizBuySell Ad # must be 7 digits. It's the number on the marketplace ad, not your internal ID.");
  }
  const db = await getDb();
  const { stage, ...rest } = p.data;
  const listing: ListingConfig = { ...rest, ndaTemplateId: rest.ndaTemplateId ?? null, buyerProfileFormId: rest.buyerProfileFormId ?? null, ndaCampaignId: rest.ndaCampaignId ?? null, noNdaCampaignId: rest.noNdaCampaignId ?? null, cimCampaignId: rest.cimCampaignId ?? null };
  if (p.data.published && (!p.data.headline.trim() || !p.data.description.trim())) return fail("Add a headline and description before publishing to the marketplace. Buyers see only those, never the company name.");
  const soldNow = stage === "Sold" && c.listingStage !== "Sold";
  await db.update(s.companies).set({ listing, listingStage: stage, soldAt: soldNow ? new Date() : stage === "Sold" ? c.soldAt : null }).where(eq(s.companies.id, companyId));
  return ok();
}

/* ---------- Contacts ---------- */
const ContactIn = z.object({ firstName: z.string().trim().min(1, "First name is required").max(80), lastName: z.string().trim().max(80).default(""), email: z.string().trim().toLowerCase().email("Enter a valid email").or(z.literal("")).default(""), phone: z.string().max(40).default(""), type: z.string().min(1).default("Buyer") });
export async function createContact(input: z.input<typeof ContactIn>) {
  const user = await requireUser(); const p = ContactIn.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  if (p.data.email) {
    const [dup] = await db.select({ id: s.contacts.id }).from(s.contacts).where(and(eq(s.contacts.orgId, user.orgId), eq(s.contacts.email, p.data.email)));
    if (dup) return fail("A contact with that email already exists.");
  }
  const [row] = await db.insert(s.contacts).values({ orgId: user.orgId, ...p.data, email: p.data.email || null }).returning({ id: s.contacts.id });
  return ok(row);
}

/* ---------- Pipelines & settings (admin) ---------- */
const SYSTEM_LISTING_STAGES = ["Listed", "LOI", "Escrow", "Purchase Agreement", "Sold"];
const StagesIn = z.object({ pipeline: z.enum(["companies", "listings", "inquiries"]), stages: z.array(z.object({ from: z.string().nullable(), to: z.string().trim().min(1).max(40) })).min(1).max(20) });
/** Renames propagate to existing records. Removing a stage that still has records is refused. */
export async function savePipelineStages(input: z.input<typeof StagesIn>) {
  const user = await requireAdmin(); const p = StagesIn.safeParse(input);
  if (!p.success) return fail("Every stage needs a name.");
  const { pipeline, stages } = p.data;
  const names = stages.map((x) => x.to.toLowerCase());
  if (new Set(names).size !== names.length) return fail("Stage names must be unique.");
  const db = await getDb();
  const existing = await db.select().from(s.pipelineStages).where(and(eq(s.pipelineStages.orgId, user.orgId), eq(s.pipelineStages.pipeline, pipeline)));
  const kept = new Set(stages.map((x) => x.from).filter(Boolean));
  const removed = existing.filter((e) => !kept.has(e.name));
  if (pipeline === "listings") {
    for (const x of stages) if (x.from && SYSTEM_LISTING_STAGES.includes(x.from) && x.from !== x.to) return fail(`"${x.from}" drives dashboard totals and can't be renamed.`);
    for (const r of removed) if (SYSTEM_LISTING_STAGES.includes(r.name)) return fail(`"${r.name}" drives dashboard totals and can't be removed.`);
  }
  const col = pipeline === "inquiries" ? s.inquiries.stage : pipeline === "listings" ? s.companies.listingStage : s.companies.stage;
  const table = pipeline === "inquiries" ? s.inquiries : s.companies;
  for (const r of removed) {
    const [{ n }] = await db.select({ n: count() }).from(table).where(and(eq(table.orgId, user.orgId), eq(col, r.name)));
    if (n > 0) return fail(`"${r.name}" still has ${n} record${n === 1 ? "" : "s"}. Move them first.`);
  }
  for (const x of stages) if (x.from && x.from !== x.to) await db.update(table).set({ [pipeline === "inquiries" ? "stage" : pipeline === "listings" ? "listingStage" : "stage"]: x.to }).where(and(eq(table.orgId, user.orgId), eq(col, x.from)));
  await db.delete(s.pipelineStages).where(and(eq(s.pipelineStages.orgId, user.orgId), eq(s.pipelineStages.pipeline, pipeline)));
  await db.insert(s.pipelineStages).values(stages.map((x, position) => ({ orgId: user.orgId, pipeline, name: x.to, position })));
  return ok();
}

export async function saveSignature(signature: string) {
  const user = await requireUser(); if (signature.length > 2000) return fail("Signature is too long.");
  const db = await getDb(); await db.update(s.users).set({ signature }).where(eq(s.users.id, user.id));
  return ok();
}
