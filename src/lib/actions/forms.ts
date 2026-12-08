"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { fail, ok, requireUser } from "./guard";

const TYPES = ["Contact", "Company Profile", "Buyer Profile"] as const;
const uuid = z.string().uuid();
const q = (label: string, type = "Single-line Text", required = true) => ({ id: label, label, source: `Contact: ${label}`, type, required, visibleTo: "all" as const });

export async function createForm(input: { name: string; type: string }) {
  const user = await requireUser();
  const p = z.object({ name: z.string().trim().min(1, "Name is required").max(120), type: z.enum(TYPES) }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const starter = [q("First Name"), q("Last Name"), q("Email Address", "Email")];
  const [row] = await db.insert(s.forms).values({ orgId: user.orgId, name: p.data.name, type: p.data.type, questions: starter }).returning({ id: s.forms.id });
  return ok(row);
}

const Save = z.object({
  name: z.string().trim().min(1).max(120), status: z.enum(["Public", "Restricted"]),
  questions: z.array(z.object({ id: z.string().min(1).max(200), label: z.string().min(1).max(200), source: z.string().max(250), type: z.string().max(40), required: z.boolean(), visibleTo: z.enum(["all", "individual", "institutional"]) })).min(1, "A form needs at least one question").max(80),
});
export async function saveForm(id: string, input: z.input<typeof Save>) {
  const user = await requireUser(); const p = Save.safeParse(input);
  if (!uuid.safeParse(id).success) return fail("Bad id");
  if (!p.success) return fail(p.error.issues[0].message);
  const labels = p.data.questions.map((x) => x.label.toLowerCase());
  if (new Set(labels).size !== labels.length) return fail("Each question can only appear once.");
  const db = await getDb();
  const [f] = await db.select().from(s.forms).where(and(eq(s.forms.id, id), eq(s.forms.orgId, user.orgId)));
  if (!f) return fail("Form not found");
  if (f.type !== "Contact" && !p.data.questions.some((x) => x.label === "Email Address")) return fail("Include an Email Address question so responses can be matched to a contact.");
  await db.update(s.forms).set(p.data).where(eq(s.forms.id, id));
  return ok();
}

export async function deleteForm(id: string) {
  const user = await requireUser(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  const listings = await db.select({ name: s.companies.name, listing: s.companies.listing }).from(s.companies).where(eq(s.companies.orgId, user.orgId));
  const inUse = listings.filter((c) => (c.listing as { buyerProfileFormId?: string | null }).buyerProfileFormId === id);
  if (inUse.length) return fail(`This form is used by ${inUse.length} listing${inUse.length === 1 ? "" : "s"} (${inUse.slice(0, 3).map((c) => c.name).join(", ")}). Remove it from them first.`);
  await db.delete(s.forms).where(and(eq(s.forms.id, id), eq(s.forms.orgId, user.orgId)));
  return ok();
}
