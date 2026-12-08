import "server-only";
import { and, count, eq, gte } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

const UUID = /^[0-9a-f-]{36}$/i;
/** Max accepted submissions per form per minute (stops a script from flooding a public form). */
const PER_MINUTE_CAP = 30;

export async function getPublicForm(id: string) {
  if (!UUID.test(id)) return null;
  const db = await getDb();
  const [f] = await db.select().from(s.forms).where(and(eq(s.forms.id, id), eq(s.forms.status, "Public")));
  return f ? { id: f.id, name: f.name, type: f.type, questions: f.questions } : null;
}

export async function submitPublicForm(id: string, answers: Record<string, string>, honeypot: string) {
  // Bots fill every field; humans never see this one. Pretend success so they don't adapt.
  if (honeypot) return { ok: true as const };
  const f = await getPublicForm(id);
  if (!f) return { ok: false as const, error: "This form isn't accepting responses." };
  const db = await getDb();
  const [form] = await db.select({ orgId: s.forms.orgId }).from(s.forms).where(eq(s.forms.id, id));

  const [{ n }] = await db.select({ n: count() }).from(s.formResponses).where(and(eq(s.formResponses.formId, id), gte(s.formResponses.createdAt, new Date(Date.now() - 60_000))));
  if (n >= PER_MINUTE_CAP) return { ok: false as const, error: "Too many submissions right now. Please try again in a minute." };

  const clean: Record<string, string> = {};
  for (const q of f.questions) {
    const v = (answers[q.label] ?? "").trim().slice(0, 2000);
    if (q.required && !v) return { ok: false as const, error: `"${q.label}" is required.` };
    if (q.type === "Email" && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return { ok: false as const, error: "Enter a valid email address." };
    clean[q.label] = v;
  }

  const email = (clean["Email Address"] ?? "").toLowerCase();
  let contactId: string | null = null;
  if (email) {
    const [existing] = await db.select().from(s.contacts).where(and(eq(s.contacts.orgId, form.orgId), eq(s.contacts.email, email)));
    if (existing) {
      contactId = existing.id;
      await db.update(s.contacts).set({ profile: { ...(existing.profile as object), ...clean } }).where(eq(s.contacts.id, existing.id));
    } else {
      const [c] = await db.insert(s.contacts).values({ orgId: form.orgId, firstName: clean["First Name"] || email.split("@")[0], lastName: clean["Last Name"] ?? "", email, phone: clean["Phone Number"] ?? "", type: f.type === "Company Profile" ? "Seller" : "Buyer", profile: clean }).returning({ id: s.contacts.id });
      contactId = c.id;
    }
  }
  await db.insert(s.formResponses).values({ orgId: form.orgId, formId: id, contactId, answers: clean });
  return { ok: true as const };
}
