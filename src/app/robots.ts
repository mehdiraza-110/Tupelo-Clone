import { appUrl } from "@/lib/env";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/marketplace/", "/blog"], disallow: ["/api/", "/sign/", "/dr/", "/f/", "/unsubscribe/", "/login", "/dashboard", "/companies", "/listings", "/contacts", "/inquiries", "/unlock-requests", "/email-campaigns", "/forms", "/e-signatures", "/settings"] }],
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
