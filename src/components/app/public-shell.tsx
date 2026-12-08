import { defaultResolved, type ResolvedBrand } from "@/lib/brand";
import { BrandScope } from "./brand-scope";
import { Wordmark } from "./logo";

/** Card layout shared by every buyer-facing page, in the tenant's brand (or the default when the link is invalid). */
export function PublicShell({ brand, width = "max-w-xl", children }: { brand: ResolvedBrand | null; width?: string; children: React.ReactNode }) {
  return (
    <BrandScope brand={brand ?? defaultResolved()} className="min-h-screen bg-neutral-50 px-4 py-10">
      <main className={`relative mx-auto ${width} rounded-2xl border bg-white p-8 shadow-sm`}>
        <Wordmark height={28} className="mb-6" />
        {children}
      </main>
    </BrandScope>
  );
}
