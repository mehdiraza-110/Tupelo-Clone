import { Container } from "@/components/site/parts";
import { ListingCard } from "@/components/site/listing-card";
import { brand } from "@/config/brand";
import { listPublicListings, type ListingFilters } from "@/lib/site-queries";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata = { title: `Businesses for Sale | ${brand.name}`, description: "Browse businesses for sale listed by brokers across every industry and market." };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => { const n = Number(v.replace(/[$,]/g, "")); return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : undefined; };

function parse(sp: SP): ListingFilters & { raw: Record<string, string> } {
  const sort = one(sp.sort);
  return {
    industry: one(sp.industry).slice(0, 100) || undefined, location: one(sp.location).slice(0, 100) || undefined, min: num(one(sp.min)), max: num(one(sp.max)),
    sort: sort === "price-asc" || sort === "price-desc" ? sort : "newest", page: Math.max(1, Math.min(500, parseInt(one(sp.page)) || 1)),
    raw: { industry: one(sp.industry), location: one(sp.location), min: one(sp.min), max: one(sp.max), sort },
  };
}

const field = "h-10 rounded-md border bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

async function Results({ searchParams }: { searchParams: Promise<SP> }) {
  await connection();
  const f = parse(await searchParams);
  const { rows, total, page, pages, industries } = await listPublicListings(f);
  const qs = (p: number) => { const u = new URLSearchParams(Object.entries(f.raw).filter(([, v]) => v)); if (p > 1) u.set("page", String(p)); const s = u.toString(); return `/marketplace/listings${s ? `?${s}` : ""}`; };
  const filtered = Object.values(f.raw).some(Boolean);
  return (
    <>
      <form method="get" className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-4" aria-label="Filter listings">
        <label className="text-xs font-medium text-neutral-600">Industry<br /><select name="industry" defaultValue={f.raw.industry} className={`${field} mt-1 w-48`}><option value="">All industries</option>{industries.map((i) => <option key={i}>{i}</option>)}</select></label>
        <label className="text-xs font-medium text-neutral-600">Location<br /><input name="location" defaultValue={f.raw.location} placeholder="City or state" className={`${field} mt-1 w-40`} /></label>
        <label className="text-xs font-medium text-neutral-600">Min price<br /><input name="min" inputMode="numeric" defaultValue={f.raw.min} placeholder="$0" className={`${field} mt-1 w-28`} /></label>
        <label className="text-xs font-medium text-neutral-600">Max price<br /><input name="max" inputMode="numeric" defaultValue={f.raw.max} placeholder="Any" className={`${field} mt-1 w-28`} /></label>
        <label className="text-xs font-medium text-neutral-600">Sort<br /><select name="sort" defaultValue={f.sort} className={`${field} mt-1 w-40`}><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label>
        <button className="h-10 rounded-md bg-accent px-5 text-sm font-semibold text-white hover:bg-[#3a1bb0]">Apply</button>
        {filtered && <Link href="/marketplace/listings" className="h-10 content-center text-sm text-neutral-600 hover:text-accent">Clear</Link>}
        <p className="ml-auto self-center text-sm text-neutral-600" role="status">{total.toLocaleString()} {total === 1 ? "result" : "results"}</p>
      </form>

      <div className="mt-6 space-y-5">
        {rows.length === 0 && <div className="rounded-2xl border bg-white p-12 text-center text-neutral-600"><p className="font-medium">No listings match.</p><p className="mt-1 text-sm">{filtered ? "Try widening your filters." : "Check back soon, new listings are added regularly."}</p></div>}
        {rows.map((l) => <ListingCard key={l.id} l={l} />)}
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={qs(page - 1)} rel="prev" className="rounded-md border bg-white px-4 py-2 hover:bg-neutral-50">Previous</Link> : <span />}
          <span className="text-neutral-600">Page {page} of {pages}</span>
          {page < pages ? <Link href={qs(page + 1)} rel="next" className="rounded-md border bg-white px-4 py-2 hover:bg-neutral-50">Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export default function MarketplacePage({ searchParams }: { searchParams: Promise<SP> }) {
  return (
    <div className="bg-neutral-50 py-14">
      <Container>
        <h1 className="text-center text-3xl font-semibold tracking-tight md:text-4xl">Find the Best Businesses for Sale</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-neutral-600">Browse businesses listed by brokers across every industry and market. Company names stay confidential until you sign an NDA.</p>
        <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-2xl bg-white" />}><Results searchParams={searchParams} /></Suspense>
      </Container>
    </div>
  );
}
