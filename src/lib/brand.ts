import { brand as defaults } from "@/config/brand";
import type { OrgBrand } from "@/db/schema";

/** What components actually render. Plain data, safe to pass to client components. */
export type ResolvedBrand = {
  name: string; tagline: string; primary: string; primaryForeground: string; accent: string; markLetter: string; supportEmail: string;
  /** null = text wordmark (a tenant without a logo must never show another company's logo). */
  logoUrl: string | null;
};

export const HEX = /^#[0-9a-fA-F]{6}$/;

/** Black or white, whichever reads better on `hex` (WCAG relative luminance). */
export function readableOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.35 ? "#0a0a0a" : "#ffffff";
}

/**
 * `isDefaultOrg`: the original org keeps the built-in logo. Every other org gets its uploaded logo or a text wordmark.
 */
export function resolveBrand(orgId: string, orgName: string, b: OrgBrand, isDefaultOrg: boolean): ResolvedBrand {
  const primary = b.primary && HEX.test(b.primary) ? b.primary : defaults.theme.primary;
  const accent = b.accent && HEX.test(b.accent) ? b.accent : defaults.theme.accent;
  return {
    name: b.name?.trim() || orgName || defaults.name, tagline: b.tagline ?? (isDefaultOrg ? defaults.tagline : ""), primary, primaryForeground: readableOn(primary), accent,
    markLetter: (b.markLetter?.trim() || (b.name || orgName || defaults.name).trim()).slice(0, 1).toLowerCase(), supportEmail: b.supportEmail ?? (isDefaultOrg ? defaults.supportEmail : ""),
    logoUrl: b.logoKey ? `/brand/logo/${orgId}?v=${b.logoVersion ?? 1}` : isDefaultOrg ? defaults.wordmark : null,
  };
}

export const defaultResolved = (): ResolvedBrand => ({
  name: defaults.name, tagline: defaults.tagline, primary: defaults.theme.primary, primaryForeground: readableOn(defaults.theme.primary), accent: defaults.theme.accent,
  markLetter: defaults.markLetter, supportEmail: defaults.supportEmail, logoUrl: defaults.wordmark,
});

/** CSS custom properties applied to a wrapper element; Tailwind's color utilities read these at runtime. */
export const brandStyle = (b: ResolvedBrand) =>
  ({ "--primary": b.primary, "--primary-foreground": b.primaryForeground, "--accent": b.accent, "--ring": b.primary } as React.CSSProperties);
