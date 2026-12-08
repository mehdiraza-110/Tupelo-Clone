import "server-only";
import { eq, or } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { HEX } from "@/lib/brand";
import { provisionOrg } from "@/lib/provision";

export type TenantInput = { name: string; slug: string; adminEmail: string; adminName?: string; domain?: string; primary?: string; accent?: string };
export type TenantResult = { ok: true; orgId: string; adminEmail: string; tempPassword: string; inboundKey: string } | { ok: false; error: string };

/** Validates and creates a white-label client org. Shared by the platform screen and `npm run tenant:create`. */
export async function createTenant(i: TenantInput): Promise<TenantResult> {
  const name = i.name.trim(), slug = i.slug.trim().toLowerCase(), email = i.adminEmail.trim().toLowerCase();
  const domain = i.domain?.trim().toLowerCase() || null;
  if (!name || name.length > 80) return { ok: false, error: "Enter a company name (80 characters max)." };
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) return { ok: false, error: "Slug must be lowercase letters, digits and dashes." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "Enter a valid admin email." };
  if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return { ok: false, error: "Domain must look like crm.example.com." };
  for (const [k, v] of [["Primary", i.primary], ["Accent", i.accent]] as const) if (v && !HEX.test(v)) return { ok: false, error: `${k} color must be #rrggbb.` };
  const db = await getDb();
  const [dup] = await db.select({ id: s.orgs.id }).from(s.orgs).where(or(eq(s.orgs.slug, slug), domain ? eq(s.orgs.domain, domain) : undefined));
  if (dup) return { ok: false, error: "An org with that slug or domain already exists." };
  const [user] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email));
  if (user) return { ok: false, error: "That admin email already has an account (emails are unique across all orgs)." };
  const r = await provisionOrg({ name, slug, domain, brand: { name, primary: i.primary || undefined, accent: i.accent || undefined }, admin: { name: i.adminName?.trim() || "Admin", email } });
  return { ok: true, orgId: r.org.id, adminEmail: email, tempPassword: r.tempPassword, inboundKey: r.org.inboundKey };
}
