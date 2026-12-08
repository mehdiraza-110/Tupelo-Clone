import { appUrl } from "@/lib/env";
import { allPublicListingIds, listPosts } from "@/lib/site-queries";
import { featurePages } from "@/site/content";
import type { MetadataRoute } from "next";
import { connection } from "next/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = appUrl();
  const [listings, { posts }] = await Promise.all([allPublicListingIds(), listPosts()]);
  const fixed = ["", "/brokers", "/buyers", "/sellers", "/marketplace/listings", "/blog", "/sales", ...featurePages.map((f) => `/brokers/${f.slug}`)];
  return [
    ...fixed.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const })),
    ...listings.map((l) => ({ url: `${base}/marketplace/listings/${l.id}`, changeFrequency: "daily" as const })),
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.publishedAt })),
  ];
}
