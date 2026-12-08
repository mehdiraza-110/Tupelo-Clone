"use server";
import { and, eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { requireAdmin, requireUser } from "@/lib/auth";
import { NOTIFY_KEYS } from "@/lib/notify-keys";
import { hashPassword } from "@/lib/password";
import { fail, ok } from "./guard";

const uuid = z.string().uuid();

export async function updateOrg(input: { name: string; timezone: string }) {
  const user = await requireAdmin();
  const p = z.object({ name: z.string().trim().min(1, "Name is required").max(120), timezone: z.string().refine((tz) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } }, "Unknown time zone") }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  await db.update(s.orgs).set(p.data).where(eq(s.orgs.id, user.orgId));
  return ok();
}

/** Creates the account with a random one-time password, shown once to the admin to pass along. */
export async function inviteMember(input: { name: string; email: string; role: "admin" | "user" }) {
  const user = await requireAdmin();
  const p = z.object({ name: z.string().trim().min(1, "Name is required").max(100), email: z.string().trim().toLowerCase().email("Enter a valid email"), role: z.enum(["admin", "user"]) }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const [dup] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, p.data.email));
  if (dup) return fail("That email already has an account.");
  const temp = randomBytes(9).toString("base64url");
  await db.insert(s.users).values({ orgId: user.orgId, name: p.data.name, email: p.data.email, role: p.data.role, passwordHash: await hashPassword(temp), signature: `Regards,\n${p.data.name}` });
  return ok({ tempPassword: temp });
}

export async function setMemberRole(id: string, role: "admin" | "user") {
  const user = await requireAdmin();
  if (!uuid.safeParse(id).success) return fail("Bad id");
  if (id === user.id) return fail("You can't change your own role.");
  const db = await getDb();
  await db.update(s.users).set({ role }).where(and(eq(s.users.id, id), eq(s.users.orgId, user.orgId)));
  return ok();
}

export async function regenerateInboundKey() {
  const user = await requireAdmin();
  const db = await getDb();
  const key = randomBytes(24).toString("hex");
  await db.update(s.orgs).set({ inboundKey: key }).where(eq(s.orgs.id, user.orgId));
  return ok({ key });
}

type Kind = "customField" | "leadSource" | "contactType";
export async function addListItem(kind: Kind, name: string, extra?: { scope?: "contact" | "company"; fieldType?: string }) {
  const user = await requireAdmin();
  const n = name.trim();
  if (!n || n.length > 100) return fail("Enter a name (100 characters max).");
  const db = await getDb();
  if (kind === "customField") {
    const scope = extra?.scope ?? "contact";
    const dup = (await db.select({ n: s.customFields.name }).from(s.customFields).where(and(eq(s.customFields.orgId, user.orgId), eq(s.customFields.scope, scope)))).some((x) => x.n.toLowerCase() === n.toLowerCase());
    if (dup) return fail("A field with that name already exists.");
    await db.insert(s.customFields).values({ orgId: user.orgId, scope, name: n, fieldType: extra?.fieldType ?? "Single-line Text" });
  } else if (kind === "leadSource") {
    await db.insert(s.leadSources).values({ orgId: user.orgId, name: n });
  } else {
    if (["buyer", "seller", "referrer"].includes(n.toLowerCase())) return fail("That type already exists.");
    await db.insert(s.contactTypes).values({ orgId: user.orgId, name: n });
  }
  return ok();
}

export async function removeListItem(kind: Kind, id: string) {
  const user = await requireAdmin();
  if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  const t = kind === "customField" ? s.customFields : kind === "leadSource" ? s.leadSources : s.contactTypes;
  await db.delete(t).where(and(eq(t.id, id), eq(t.orgId, user.orgId)));
  return ok();
}

const Brand = z.object({
  name: z.string().trim().min(1, "Company name is required").max(60), tagline: z.string().trim().max(120).default(""),
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Primary color must be a hex value like #0a0a0a"), accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Accent color must be a hex value like #4922d8"),
  markLetter: z.string().trim().max(1).default(""), supportEmail: z.string().trim().email("Enter a valid support email").or(z.literal("")).default(""),
});
export async function saveBrand(input: z.input<typeof Brand>) {
  const user = await requireAdmin(); const p = Brand.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const [org] = await db.select({ brand: s.orgs.brand }).from(s.orgs).where(eq(s.orgs.id, user.orgId));
  await db.update(s.orgs).set({ brand: { ...org.brand, ...p.data, primary: p.data.primary.toLowerCase(), accent: p.data.accent.toLowerCase() } }).where(eq(s.orgs.id, user.orgId));
  return ok();
}

export async function removeLogo() {
  const user = await requireAdmin();
  const db = await getDb();
  const [org] = await db.select({ brand: s.orgs.brand }).from(s.orgs).where(eq(s.orgs.id, user.orgId));
  const { logoKey, ...rest } = org.brand;
  await db.update(s.orgs).set({ brand: { ...rest, logoKey: null, logoVersion: (org.brand.logoVersion ?? 0) + 1 } }).where(eq(s.orgs.id, user.orgId));
  if (logoKey) { const { removeFile } = await import("@/lib/storage"); await removeFile(logoKey); }
  return ok();
}

export async function setNotifyPref(key: string, on: boolean) {
  const user = await requireUser();
  if (!(key in NOTIFY_KEYS)) return fail("Unknown notification");
  const db = await getDb();
  const [me] = await db.select({ p: s.users.notifyPrefs }).from(s.users).where(eq(s.users.id, user.id));
  await db.update(s.users).set({ notifyPrefs: { ...me.p, [key]: on } }).where(eq(s.users.id, user.id));
  return ok();
}

async function patchSettings(orgId: string, patch: (cur: import("@/db/schema").OrgSettings) => import("@/db/schema").OrgSettings) {
  const db = await getDb();
  const [o] = await db.select({ s: s.orgs.settings }).from(s.orgs).where(eq(s.orgs.id, orgId));
  await db.update(s.orgs).set({ settings: patch(o?.s ?? {}) }).where(eq(s.orgs.id, orgId));
}

export async function saveDataRoomSettings(input: { fileAccessDays: number; watermark: boolean }) {
  const user = await requireAdmin();
  const p = z.object({ fileAccessDays: z.number().int().min(1, "Access must last at least 1 day").max(365, "365 days maximum"), watermark: z.boolean() }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  await patchSettings(user.orgId, (c) => ({ ...c, ...p.data }));
  return ok();
}

export async function saveWebsiteSettings(input: { enabled: boolean; headline: string; intro: string; contactEmail: string; showFinancials: boolean }) {
  const user = await requireAdmin();
  const p = z.object({ enabled: z.boolean(), headline: z.string().trim().max(120), intro: z.string().trim().max(1000), contactEmail: z.string().trim().email("Enter a valid contact email").or(z.literal("")), showFinancials: z.boolean() }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  await patchSettings(user.orgId, (c) => ({ ...c, website: p.data }));
  return ok();
}
