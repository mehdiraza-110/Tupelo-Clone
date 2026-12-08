import "server-only";
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, sql, type SQL } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { ListingConfig } from "@/db/schema";

export const PUBLIC_STAGES = ["Listed", "LOI", "Escrow", "Purchase Agreement"];
export const PAGE_SIZE = 10;
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * The ONLY shape the public marketplace ever exposes. Company name, contacts, files and the broker are
 * deliberately absent: listings are anonymous until a buyer signs an NDA.
 */
export type PublicListing = {
  id: string; headline: string; summary: string; industry: string; location: string;
  asking: number; revenue: number; cashFlow: number; tags: string[]; underContract: boolean; listedAt: string;
};

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n).trimEnd()}...` : t);
type Row = typeof s.companies.$inferSelect;
const toPublic = (c: Row): PublicListing => {
  const l = c.listing as ListingConfig;
  return {
    id: c.id, headline: l.headline?.trim() || `${c.industry || "Business"} for sale`, summary: clip(l.description?.trim() || "", 220),
    industry: c.industry, location: c.city, asking: c.asking, revenue: c.revenue, cashFlow: c.cashFlow, tags: l.tags ?? [],
    underContract: c.listingStage !== "Listed", listedAt: c.createdAt.toISOString(),
  };
};

const published = () => and(sql`${s.companies.listing}->>'published' = 'true'`, inArray(s.companies.listingStage, PUBLIC_STAGES));

export type ListingFilters = { industry?: string; location?: string; min?: number; max?: number; sort?: "newest" | "price-asc" | "price-desc"; page?: number };

export async function listPublicListings(f: ListingFilters) {
  const db = await getDb();
  const where: (SQL | undefined)[] = [published()];
  if (f.industry) where.push(eq(s.companies.industry, f.industry));
  if (f.location) { const q = `%${f.location.replace(/[%_\\]/g, "")}%`; where.push(ilike(s.companies.city, q)); }
  if (f.min != null) where.push(gte(s.companies.asking, f.min));
  if (f.max != null) where.push(lte(s.companies.asking, f.max));
  const order = f.sort === "price-asc" ? asc(s.companies.asking) : f.sort === "price-desc" ? desc(s.companies.asking) : desc(s.companies.createdAt);
  const page = Math.max(1, f.page ?? 1);
  const [rows, [{ n }], industries] = await Promise.all([
    db.select().from(s.companies).where(and(...where)).orderBy(order, asc(s.companies.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(s.companies).where(and(...where)),
    db.selectDistinct({ industry: s.companies.industry }).from(s.companies).where(published()).orderBy(asc(s.companies.industry)),
  ]);
  return { rows: rows.map(toPublic), total: n, page, pages: Math.max(1, Math.ceil(n / PAGE_SIZE)), industries: industries.map((i) => i.industry).filter(Boolean) };
}

export async function getPublicListing(id: string) {
  if (!UUID.test(id)) return null;
  const db = await getDb();
  const [c] = await db.select().from(s.companies).where(and(eq(s.companies.id, id), published()));
  return c ? toPublic(c) : null;
}

export async function allPublicListingIds() {
  const db = await getDb();
  return db.select({ id: s.companies.id }).from(s.companies).where(published());
}

/* ---------- Blog ---------- */
export async function listPosts(category?: string) {
  const db = await getDb();
  const rows = await db.select().from(s.posts).where(and(eq(s.posts.draft, false), category ? eq(s.posts.category, category) : undefined, lte(s.posts.publishedAt, sql`now()`))).orderBy(desc(s.posts.publishedAt));
  const cats = await db.selectDistinct({ category: s.posts.category }).from(s.posts).where(and(eq(s.posts.draft, false), lte(s.posts.publishedAt, sql`now()`))).orderBy(asc(s.posts.category));
  return { posts: rows, categories: cats.map((c) => c.category) };
}
export async function getPost(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const db = await getDb();
  const [p] = await db.select().from(s.posts).where(and(eq(s.posts.slug, slug), eq(s.posts.draft, false), lte(s.posts.publishedAt, sql`now()`)));
  return p ?? null;
}

/* ---------- Abuse guard shared by public submit forms ---------- */
export async function recentLeadCount(source: string, seconds = 60) {
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(s.salesLeads).where(and(eq(s.salesLeads.source, source), gte(s.salesLeads.createdAt, new Date(Date.now() - seconds * 1000))));
  return n;
}

/** A white-label client's own public listings site (/l/<slug>). Only when the admin switched it on. */
export async function getOrgSite(slug: string) {
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) return null;
  const db = await getDb();
  const [o] = await db.select().from(s.orgs).where(eq(s.orgs.slug, slug));
  const w = o?.settings?.website;
  if (!o || !w?.enabled) return null;
  const { getOrgBrand } = await import("@/lib/queries");
  return { orgId: o.id, brand: (await getOrgBrand(o.id))!, headline: w.headline ?? "", intro: w.intro ?? "", contactEmail: w.contactEmail ?? "", showFinancials: w.showFinancials ?? true };
}

export async function listOrgListings(orgId: string) {
  const db = await getDb();
  const rows = await db.select().from(s.companies).where(and(eq(s.companies.orgId, orgId), published())).orderBy(desc(s.companies.createdAt)).limit(100);
  return rows.map(toPublic);
}

export async function getOrgListing(orgId: string, id: string) {
  if (!UUID.test(id)) return null;
  const db = await getDb();
  const [c] = await db.select().from(s.companies).where(and(eq(s.companies.id, id), eq(s.companies.orgId, orgId), published()));
  return c ? toPublic(c) : null;
}
