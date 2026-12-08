import { money } from "@/lib/utils";
import type { PublicListing } from "@/lib/site-queries";
import { Building2, MapPin } from "lucide-react";
import Link from "next/link";

const GRADIENTS = ["from-[#c0c5ff] to-[#4922d8]", "from-[#dce0ff] to-[#6d55e8]", "from-[#e3d9ff] to-[#7b3fe4]", "from-[#cfe0ff] to-[#3b6df0]"];
const pick = (id: string) => GRADIENTS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % GRADIENTS.length];

export function Thumb({ id, label, className }: { id: string; label: string; className?: string }) {
  return (
    <div aria-hidden className={`flex items-center justify-center bg-gradient-to-br ${pick(id)} ${className ?? ""}`}>
      <div className="text-center text-white/90"><Building2 className="mx-auto h-9 w-9" /><span className="mt-1 block text-[11px] font-medium uppercase tracking-wide">{label || "Business"}</span></div>
    </div>
  );
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div><div className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">{label}</div><div className="text-lg font-semibold">{value > 0 ? money(value) : "-"}</div></div>
);

export function ListingCard({ l }: { l: PublicListing }) {
  return (
    <article className="relative overflow-hidden rounded-2xl border bg-white transition-shadow focus-within:shadow-md hover:shadow-md md:grid md:grid-cols-[260px_1fr_220px]">
      <Thumb id={l.id} label={l.industry} className="h-40 md:h-full" />
      <div className="p-5">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {l.industry && <span className="rounded-full bg-[#eceeff] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent">{l.industry}</span>}
          {l.underContract && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">Under contract</span>}
        </div>
        <h2 className="text-lg font-semibold leading-snug"><Link href={`/marketplace/listings/${l.id}`} className="after:absolute after:inset-0 hover:text-accent">{l.headline}</Link></h2>
        {l.location && <p className="mt-1 flex items-center gap-1.5 text-sm text-neutral-600"><MapPin className="h-3.5 w-3.5" />{l.location}</p>}
        {l.summary && <p className="mt-2 line-clamp-3 text-sm text-neutral-600">{l.summary}</p>}
      </div>
      <dl className="grid grid-cols-3 gap-3 border-t p-5 md:grid-cols-1 md:border-l md:border-t-0">
        <Stat label="Asking price" value={l.asking} /><Stat label="Revenue" value={l.revenue} /><Stat label="Cash flow" value={l.cashFlow} />
      </dl>
    </article>
  );
}
