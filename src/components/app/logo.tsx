"use client";
import { cn } from "@/lib/utils";
import { useBrand } from "./brand-scope";

export function BrandMark({ className }: { className?: string }) {
  const b = useBrand();
  return (
    <span aria-hidden className={cn("inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary text-sm font-extrabold leading-none text-primary-foreground", className)}>
      {b.markLetter}
    </span>
  );
}

/** Logo image when the tenant has one, otherwise the company name set in bold text. Never falls back to another brand's logo. */
export function Wordmark({ className, height = 28 }: { className?: string; height?: number }) {
  const b = useBrand();
  if (!b.logoUrl) return <span className={cn("inline-block font-extrabold tracking-tight", className)} style={{ fontSize: height * 0.75, lineHeight: 1 }}>{b.name}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={b.logoUrl} alt={b.name} height={height} style={{ height }} className={cn("w-auto max-w-[220px] object-contain object-left", className)} />;
}
