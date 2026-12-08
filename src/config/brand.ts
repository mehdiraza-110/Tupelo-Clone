/**
 * Single source of truth for branding. For a white-label tenant, swap this
 * object (or load it per-tenant at runtime) and the colors in `theme`.
 * Nothing else in the app hard-codes the product name, logos or accent.
 */
export const brand = {
  name: "Tupelo",
  tagline: "Where Buying and Selling a Business Comes Together",
  wordmark: "/brand/tupelo.svg",
  markLetter: "t",
  supportEmail: "support@tupelosmb.com",
  domain: "tupelosmb.com",
  theme: {
    primary: "#0a0a0a",
    primaryForeground: "#ffffff",
    accent: "#4922d8",
    chartBlue: "#2f6fe4",
    chartOrange: "#e8a24e",
    chartGreen: "#4cb782",
  },
};

export type Brand = typeof brand;
