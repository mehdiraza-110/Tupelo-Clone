import { brand } from "@/config/brand";
import { nav } from "@/site/content";
import { cacheLife } from "next/cache";
import Link from "next/link";

export async function SiteFooter() {
  "use cache";
  cacheLife("days");
  const year = new Date().getFullYear();
  return (
    <footer className="border-t bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.wordmark} alt={brand.name} className="h-7 w-auto" />
          <p className="mt-3 max-w-xs text-sm text-neutral-600">{brand.tagline}</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Brokers</h2>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600">{nav.brokers.slice(1).map((i) => <li key={i.href}><Link href={i.href} className="hover:text-accent">{i.label}</Link></li>)}</ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold">Company</h2>
          <ul className="mt-3 space-y-2 text-sm text-neutral-600">
            {nav.main.map((i) => <li key={i.href}><Link href={i.href} className="hover:text-accent">{i.label}</Link></li>)}
            <li><Link href="/sales" className="hover:text-accent">Talk to Sales</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-neutral-500">
          <p>&copy; {year} {brand.name}. All rights reserved.</p>
          <div className="flex gap-5"><Link href="/terms-of-service" className="hover:text-accent">Terms of Service</Link><Link href="/privacy-policy" className="hover:text-accent">Privacy Policy</Link></div>
        </div>
      </div>
    </footer>
  );
}
