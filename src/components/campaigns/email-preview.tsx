"use client";
import { useAppData } from "@/components/app/app-data";
import { useBrand } from "@/components/app/brand-scope";
import { Wordmark } from "@/components/app/logo";
import { cn } from "@/lib/utils";
import { Monitor, Smartphone } from "lucide-react";

const sample: Record<string, string> = {
  firstName: "FirstName", fullName: "Full Name", emailAddress: "buyer@email.com",
  listingHeadline: "Test Listing Headline", listingAskingPrice: "$1,250,000",
};
export const fill = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => sample[k] ?? "");

export function EmailPreview({ mode, setMode, kind, subject, title, body, listingIds, pool, first }: {
  mode: "desktop" | "mobile"; setMode: (m: "desktop" | "mobile") => void; kind: "listings" | "text" | "unlock" | "nda" | "reply";
  subject: string; title: string; body: string; listingIds: string[]; pool: { id: string; name: string; city: string }[]; first: boolean;
}) {
  const { user } = useAppData();
  const brand = useBrand();
  const picked = pool.filter((c) => listingIds.includes(c.id));
  return (
    <div className="rounded-xl border bg-neutral-50">
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-semibold">Preview</span>
        <div className="flex gap-1">
          {([["desktop", Monitor], ["mobile", Smartphone]] as const).map(([m, Icon]) => (
            <button key={m} onClick={() => setMode(m)} aria-label={`${m} preview`} aria-pressed={mode === m} className={cn("rounded p-1.5", mode === m ? "bg-white shadow-sm" : "text-neutral-500 hover:bg-white/60")}><Icon className="h-4 w-4" /></button>
          ))}
        </div>
      </div>
      {first && <div className="border-t px-4 py-2 text-xs"><span className="text-muted-foreground">Subject: </span>{fill(subject) || <span className="text-neutral-400">(empty)</span>}</div>}
      <div className="px-4 pb-4">
        <div className={cn("mx-auto rounded-lg bg-white p-6 transition-all", mode === "mobile" ? "max-w-[320px]" : "max-w-full")}>
          {title && <h2 className="mb-3 text-2xl font-semibold">{fill(title)}</h2>}
          <p className="min-h-6 whitespace-pre-wrap font-serif text-sm leading-relaxed">{fill(body) || (kind === "reply" ? "" : <span className="text-neutral-400">Your message appears here.</span>)}</p>
          {kind === "listings" && (
            <div className={cn("mt-5 grid gap-3", mode === "mobile" ? "grid-cols-1" : "grid-cols-2")}>
              {picked.length === 0 && <p className="col-span-full text-xs text-neutral-400">Select listings to feature.</p>}
              {picked.map((c, i) => (
                <div key={c.id} className="overflow-hidden rounded-md border">
                  <div className={cn("h-20", ["bg-gradient-to-br from-slate-700 to-slate-900", "bg-gradient-to-br from-amber-700 to-orange-900", "bg-neutral-200", "bg-gradient-to-br from-sky-700 to-blue-900"][i % 4])} />
                  <div className="space-y-1 p-2.5 text-xs">
                    <div className="truncate font-semibold">{c.name}</div><div className="text-neutral-500">{c.city}</div>
                    <div className="mt-1 rounded bg-primary py-1.5 text-center font-medium text-primary-foreground">View Listing</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {(kind === "unlock" || kind === "nda") && (
            <div className="mt-5 space-y-2 text-xs"><div className="font-serif">Listing of interest:<br />Test Listing Headline</div><div className="inline-block rounded bg-primary px-4 py-2 font-medium text-primary-foreground">{kind === "nda" ? "Sign NDA" : "View Data Room"}</div></div>
          )}
          <div className="mt-6 font-serif text-xs leading-relaxed">Regards,<br />{user.name}<br />{brand.name}<br /><span className="text-blue-700 underline">{user.email}</span></div>
          <Wordmark height={26} className="mt-1" />
          <p className="mt-3 text-[10px] text-neutral-400">Not interested in these emails? <span className="underline">Unsubscribe</span></p>
        </div>
      </div>
    </div>
  );
}
