"use client";
import { brandStyle, defaultResolved, type ResolvedBrand } from "@/lib/brand";
import { createContext, useContext } from "react";

const Ctx = createContext<ResolvedBrand | null>(null);

/** Provides the brand to descendants and applies its colors as CSS variables. Wrap every page tree that shows branding. */
export function BrandScope({ brand, className, children }: { brand: ResolvedBrand; className?: string; children: React.ReactNode }) {
  return <Ctx value={brand}><div style={brandStyle(brand)} className={className}>{children}</div></Ctx>;
}

export const useBrand = () => useContext(Ctx) ?? defaultResolved();
