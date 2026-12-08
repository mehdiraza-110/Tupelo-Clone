"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { requirePlatformAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { createTenant as create, type TenantInput } from "@/lib/tenant";
import { randomBytes } from "node:crypto";
import { fail, ok } from "./guard";

const uuid = z.string().uuid();
const Post = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug can only use lowercase letters, numbers and dashes").max(100),
  category: z.string().trim().min(1, "Category is required").max(60), excerpt: z.string().trim().max(400).default(""),
  body: z.string().max(60000).default(""), draft: z.boolean(), publishedAt: z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), "Pick a valid publish date"),
});

/** Create (id = null) or update a post. Slugs are unique and identify the public URL. */
export async function savePost(id: string | null, input: z.input<typeof Post>) {
  await requirePlatformAdmin(); const p = Post.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  if (id !== null && !uuid.safeParse(id).success) return fail("Bad id");
  if (!p.data.draft && !p.data.body.trim()) return fail("Write the post body before publishing, or save it as a draft.");
  const db = await getDb();
  const [clash] = await db.select({ id: s.posts.id }).from(s.posts).where(eq(s.posts.slug, p.data.slug));
  if (clash && clash.id !== id) return fail("Another post already uses that slug.");
  const values = { ...p.data, publishedAt: new Date(p.data.publishedAt) };
  if (id) { await db.update(s.posts).set(values).where(eq(s.posts.id, id)); return ok({ id }); }
  const [row] = await db.insert(s.posts).values(values).returning({ id: s.posts.id });
  return ok(row);
}

export async function deletePost(id: string) {
  await requirePlatformAdmin(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb(); await db.delete(s.posts).where(eq(s.posts.id, id));
  return ok();
}

export async function updateLead(id: string, patch: { status?: "new" | "contacted" | "closed"; notes?: string }) {
  await requirePlatformAdmin();
  const p = z.object({ status: z.enum(["new", "contacted", "closed"]).optional(), notes: z.string().max(5000).optional() }).safeParse(patch);
  if (!uuid.safeParse(id).success || !p.success) return fail("Invalid update");
  const db = await getDb(); await db.update(s.salesLeads).set(p.data).where(eq(s.salesLeads.id, id));
  return ok();
}

export async function deleteLead(id: string) {
  await requirePlatformAdmin(); if (!uuid.safeParse(id).success) return fail("Bad id");
  const db = await getDb(); await db.delete(s.salesLeads).where(eq(s.salesLeads.id, id));
  return ok();
}

export async function createTenant(input: TenantInput) {
  await requirePlatformAdmin();
  const r = await create(input);
  return r.ok ? ok({ adminEmail: r.adminEmail, tempPassword: r.tempPassword, inboundKey: r.inboundKey }) : fail(r.error);
}

export async function updateTenant(id: string, input: { name: string; domain: string }) {
  await requirePlatformAdmin();
  if (!uuid.safeParse(id).success) return fail("Bad id");
  const name = input.name.trim(), domain = input.domain.trim().toLowerCase() || null;
  if (!name || name.length > 80) return fail("Enter a company name (80 characters max).");
  if (domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return fail("Domain must look like crm.example.com.");
  const db = await getDb();
  if (domain) { const [d] = await db.select({ id: s.orgs.id }).from(s.orgs).where(eq(s.orgs.domain, domain)); if (d && d.id !== id) return fail("Another org already uses that domain."); }
  await db.update(s.orgs).set({ name, domain }).where(eq(s.orgs.id, id));
  return ok();
}

/** Gives a tenant admin a new one-time password and signs them out everywhere. Never touches platform admins. */
export async function resetTenantAdminPassword(userId: string) {
  const me = await requirePlatformAdmin();
  if (!uuid.safeParse(userId).success) return fail("Bad id");
  const db = await getDb();
  const [u] = await db.select().from(s.users).where(eq(s.users.id, userId));
  if (!u || u.role !== "admin" || u.platformAdmin || u.id === me.id) return fail("That account can't be reset here.");
  const temp = randomBytes(9).toString("base64url");
  await db.update(s.users).set({ passwordHash: await hashPassword(temp) }).where(eq(s.users.id, u.id));
  await db.delete(s.sessions).where(eq(s.sessions.userId, u.id));
  return ok({ email: u.email, tempPassword: temp });
}
