import { InquiryForm } from "@/app/(site)/marketplace/listings/[id]/inquiry-form";
import { getOrgListing, getOrgSite } from "@/lib/site-queries";
import { money } from "@/lib/utils";
import { ArrowLeft, MapPin } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

type P = { params: Promise<{ slug: string; id: string }> };

async function Detail({ params }: P) {
  await connection();
  const { slug, id } = await params;
  const site = await getOrgSite(slug);
  const l = site ? await getOrgListing(site.orgId, id) : null;
  if (!site || !l) notFound();
  return (
    <div style={{ ["--color-accent" as string]: site.brand.primary }}>
      <header className="border-b" style={{ background: site.brand.primary, color: site.brand.primaryForeground }}>
        <div className="mx-auto flex h-16 max-w-5xl items-center px-5"><Link href={`/l/${slug}`} className="text-lg font-semibold">{site.brand.name}</Link></div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <Link href={`/l/${slug}`} className="mb-5 inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:underline"><ArrowLeft className="h-4 w-4" />All listings</Link>
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">{l.headline}</h1>
            {l.location && <p className="mt-2 flex items-center gap-1.5 text-neutral-600"><MapPin className="h-4 w-4" />{l.location}</p>}
            {site.showFinancials && <dl className="mt-6 grid grid-cols-3 gap-4 rounded-2xl border p-5">{([["Asking price", l.asking], ["Revenue", l.revenue], ["Cash flow", l.cashFlow]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">{k}</dt><dd className="mt-1 text-xl font-semibold">{v > 0 ? money(v) : "-"}</dd></div>)}</dl>}
            <p className="mt-6 whitespace-pre-line leading-relaxed text-neutral-700">{l.summary || "Details are shared after you sign the NDA."}</p>
          </div>
          <aside className="self-start rounded-2xl border p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Request confidential details</h2>
            <p className="mt-1 text-sm text-neutral-600">We&apos;ll email you an NDA to sign. After that you can get the full package, including the business name.</p>
            <div className="mt-5"><InquiryForm listingId={l.id} /></div>
          </aside>
        </div>
      </main>
    </div>
  );
}
export default function Page({ params }: P) {
  return <Suspense fallback={<div className="mx-auto my-10 h-96 max-w-5xl animate-pulse rounded-2xl bg-neutral-100" />}><Detail params={params} /></Suspense>;
}
