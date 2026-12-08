"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { emailBrand, enrollContacts } from "@/lib/engine";
import { renderEmail } from "@/lib/email/render";
import { sendEmail } from "@/lib/email/provider";
import { fail, ok, requireUser } from "./guard";

const TYPES = ["Single Listing", "Multiple Listings", "Basic Text", "Sign NDA", "Unlock Files", "Inquiry No NDA"] as const;
const uuid = z.string().uuid();

export async function createCampaign(input: { name: string; type: string }) {
  const user = await requireUser();
  const p = z.object({ name: z.string().trim().min(1, "Name is required").max(120), type: z.enum(TYPES) }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const steps = [{ subject: "", title: "", body: "", delayDays: 0 }];
  const [row] = await db.insert(s.campaigns).values({ orgId: user.orgId, name: p.data.name, type: p.data.type, createdBy: user.id, steps }).returning({ id: s.campaigns.id });
  return ok(row);
}

const Save = z.object({
  steps: z.array(z.object({ subject: z.string().max(300), title: z.string().max(200), body: z.string().max(20000), delayDays: z.number().int().min(0).max(365) })).min(1).max(10),
  listingIds: z.array(uuid).max(50), includeUnsubscribe: z.boolean(),
});
export async function saveCampaign(id: string, input: z.input<typeof Save>) {
  const user = await requireUser(); const p = Save.safeParse(input);
  if (!uuid.safeParse(id).success || !p.success) return fail("Invalid campaign");
  const db = await getDb();
  const [c] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  if (!c) return fail("Campaign not found");
  if (!p.data.steps[0].subject.trim() && c.type !== "Sign NDA" && c.type !== "Unlock Files" && c.type !== "Inquiry No NDA") return fail("The first email needs a subject.");
  if (!p.data.steps.every((st) => st.body.trim())) return fail("Every email needs a body.");
  // Merge fields must be real tokens; this catches pasted text that has a typo.
  const known = new Set(["firstName", "fullName", "emailAddress", "listingHeadline", "listingAskingPrice"]);
  for (const st of p.data.steps) for (const m of `${st.subject} ${st.title} ${st.body}`.matchAll(/\{\{(\w+)\}\}/g)) if (!known.has(m[1])) return fail(`Unknown merge field {{${m[1]}}}. Pick fields from the menu after typing {{.`);
  await db.update(s.campaigns).set(p.data).where(eq(s.campaigns.id, id));
  return ok();
}

export async function deleteCampaign(id: string) {
  const user = await requireUser(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  await db.delete(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  return ok();
}

export async function duplicateCampaign(id: string) {
  const user = await requireUser(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  const [c] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  if (!c) return fail("Campaign not found");
  const [row] = await db.insert(s.campaigns).values({ orgId: user.orgId, name: `${c.name} (copy)`, type: c.type, createdBy: user.id, steps: c.steps, listingIds: c.listingIds, includeUnsubscribe: c.includeUnsubscribe }).returning({ id: s.campaigns.id });
  return ok(row);
}

/** Enroll chosen contacts in a marketing campaign, now or scheduled. Skips unsubscribed / no-email / already-enrolled. */
export async function addContactsToCampaign(id: string, contactIds: string[], when: "now" | string) {
  const user = await requireUser();
  if (!uuid.safeParse(id).success || contactIds.length === 0 || contactIds.length > 5000) return fail("Pick at least one contact.");
  const sendAt = when === "now" ? new Date() : new Date(when);
  if (Number.isNaN(sendAt.getTime())) return fail("Invalid schedule time.");
  if (when !== "now" && sendAt.getTime() < Date.now() - 60_000) return fail("Pick a time in the future.");
  const db = await getDb();
  const [c] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  if (!c) return fail("Campaign not found");
  if (!["Single Listing", "Multiple Listings", "Basic Text"].includes(c.type)) return fail("Automated campaigns are enrolled by listing automations, not by hand.");
  if (!c.steps[0]?.subject.trim() || !c.steps[0]?.body.trim()) return fail("Save the first email (subject and body) before adding contacts.");
  return ok(await enrollContacts(user.orgId, id, contactIds, sendAt));
}

export async function sendTestEmail(id: string, to: string) {
  const user = await requireUser();
  if (!z.string().email().safeParse(to).success) return fail("Enter a valid email.");
  const db = await getDb();
  const [c] = await db.select().from(s.campaigns).where(and(eq(s.campaigns.id, id), eq(s.campaigns.orgId, user.orgId)));
  const step = c?.steps[0];
  if (!c || !step) return fail("Campaign not found");
  const ctx = { firstName: "FirstName", fullName: "Full Name", emailAddress: to, listingHeadline: "Test Listing Headline", listingAskingPrice: "$1,250,000" };
  const { html, text } = renderEmail({ ...(await emailBrand(user.orgId)), title: step.title, body: step.body, ctx, signature: user.signature || `Regards,\n${user.name}`, contactId: user.id, unsubscribe: c.includeUnsubscribe });
  const r = await sendEmail({ senderId: user.id, to, fromName: user.name, replyTo: user.email, subject: `[Test] ${step.subject || c.name}`, html, text });
  return r.ok ? ok() : fail(r.error);
}

/** Preview a sent email. Non-admins can only open emails they sent. */
export async function getSentEmail(id: string) {
  const user = await requireUser();
  if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  const [e] = await db.select().from(s.sentEmails).where(and(eq(s.sentEmails.id, id), eq(s.sentEmails.orgId, user.orgId)));
  if (!e || (user.role !== "admin" && e.senderId !== user.id)) return fail("Email not found");
  return ok({ subject: e.subject, to: e.toEmail, html: e.html, error: e.error ?? "" });
}
