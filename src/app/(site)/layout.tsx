import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { brand } from "@/config/brand";
import { Suspense } from "react";

/** Plain header shown while the interactive one (which reads the current path) loads. Same size, so nothing jumps. */
function HeaderFallback() {
  return (
    <header className="sticky top-0 z-40 border-b bg-white/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center px-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand.wordmark} alt={brand.name} className="h-7 w-auto" />
      </div>
    </header>
  );
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">Skip to main content</a>
      <Suspense fallback={<HeaderFallback />}><SiteHeader /></Suspense>
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
