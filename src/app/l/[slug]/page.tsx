import { money } from "@/lib/utils";
import { getOrgSite, listOrgListings } from "@/lib/site-queries";
import { MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  await connection();
  const site = await getOrgSite((await params).slug);
  return site ? { title: `${site.brand.name} | Businesses for sale`, description: site.intro || undefined } : { title: "Not found" };
}

async function Site({ params }: P) {
  await connection();
  const { slug } = await params;
  const site = await getOrgSite(slug);
  if (!site) notFound();
  const listings = await listOrgListings(site.orgId);
  return (
    <div style={{ ["--site" as string]: site.brand.primary }}>
      <header className="border-b" style={{ background: site.brand.primary, color: site.brand.primaryForeground }}>
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {site.brand.logoUrl ? <img src={site.brand.logoUrl} alt={site.brand.name} className="h-8 w-auto" /> : <span className="text-lg font-semibold">{site.brand.name}</span>}
          {site.contactEmail && <a href={`mailto:${site.contactEmail}`} className="text-sm underline">{site.contactEmail}</a>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="text-3xl font-semibold tracking-tight">{site.headline || "Businesses for sale"}</h1>
        {site.intro && <p className="mt-2 max-w-2xl whitespace-pre-line text-neutral-600">{site.intro}</p>}
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {listings.length === 0 && <p className="rounded-2xl border p-10 text-center text-neutral-600 sm:col-span-2">No listings are published right now. Please check back soon.</p>}
          {listings.map((l) => (
            <article key={l.id} className="relative rounded-2xl border p-5 transition-shadow focus-within:shadow-md hover:shadow-md">
              {l.industry && <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-700">{l.industry}</span>}
              {l.underContract && <span className="ml-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Under contract</span>}
              <h2 className="mt-2 text-lg font-semibold leading-snug"><Link href={`/l/${slug}/${l.id}`} className="after:absolute after:inset-0">{l.headline}</Link></h2>
              {l.location && <p className="mt-1 flex items-center gap-1 text-sm text-neutral-600"><MapPin className="h-3.5 w-3.5" />{l.location}</p>}
              {site.showFinancials && <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">{([["Asking", l.asking], ["Revenue", l.revenue], ["Cash flow", l.cashFlow]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] uppercase tracking-wide text-neutral-500">{k}</dt><dd className="font-semibold">{v > 0 ? money(v) : "-"}</dd></div>)}</dl>}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
export default function Page({ params }: P) {
  return <Suspense fallback={<div className="mx-auto my-10 h-96 max-w-5xl animate-pulse rounded-2xl bg-neutral-100" />}><Site params={params} /></Suspense>;
}
