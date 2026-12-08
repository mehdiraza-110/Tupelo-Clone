import { Container } from "@/components/site/parts";
import { Thumb } from "@/components/site/listing-card";
import { brand } from "@/config/brand";
import { getPublicListing } from "@/lib/site-queries";
import { money } from "@/lib/utils";
import { ArrowLeft, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { InquiryForm } from "./inquiry-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  await connection();
  const l = await getPublicListing((await params).id);
  return l ? { title: `${l.headline} | ${brand.name}`, description: l.summary } : { title: `Listing | ${brand.name}` };
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const l = await getPublicListing(id);
  if (!l) notFound();
  const stats: [string, number][] = [["Asking price", l.asking], ["Revenue", l.revenue], ["Cash flow", l.cashFlow]];
  return (
    <Container className="py-10">
      <Link href="/marketplace/listings" className="mb-5 inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-accent"><ArrowLeft className="h-4 w-4" />All listings</Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <Thumb id={l.id} label={l.industry} className="h-56 rounded-2xl" />
          <div className="mt-5 flex flex-wrap gap-1.5">
            {l.industry && <span className="rounded-full bg-[#eceeff] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent">{l.industry}</span>}
            {l.underContract && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Under contract</span>}
            {l.tags.map((t) => <span key={t} className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">{t}</span>)}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{l.headline}</h1>
          {l.location && <p className="mt-2 flex items-center gap-1.5 text-neutral-600"><MapPin className="h-4 w-4" />{l.location}</p>}
          <dl className="mt-6 grid grid-cols-3 gap-4 rounded-2xl border p-5">
            {stats.map(([k, v]) => <div key={k}><dt className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">{k}</dt><dd className="mt-1 text-xl font-semibold">{v > 0 ? money(v) : "-"}</dd></div>)}
          </dl>
          <section aria-labelledby="about" className="mt-8"><h2 id="about" className="text-lg font-semibold">About this business</h2><p className="mt-2 whitespace-pre-line leading-relaxed text-neutral-700">{l.summary || "Details are shared after you sign the NDA."}</p></section>
        </div>
        <aside className="self-start rounded-2xl border border-[#dce0ff] bg-white p-6 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Request confidential details</h2>
          <p className="mt-1 text-sm text-neutral-600">We&apos;ll email you an NDA to sign. After that you can get the full package, including the business name.</p>
          <div className="mt-5"><InquiryForm listingId={l.id} /></div>
        </aside>
      </div>
    </Container>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div className="mx-auto my-10 h-96 max-w-6xl animate-pulse rounded-2xl bg-neutral-100" />}><Detail params={params} /></Suspense>;
}
