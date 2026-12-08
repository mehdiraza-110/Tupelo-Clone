import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

export const DEFAULT_FILE_ACCESS_DAYS = 14;
export const MAX_FILE_ACCESS_DAYS = 365;

export async function orgSettings(orgId: string) {
  const db = await getDb();
  const [o] = await db.select({ settings: s.orgs.settings }).from(s.orgs).where(eq(s.orgs.id, orgId));
  const v = o?.settings ?? {};
  return {
    fileAccessDays: Math.min(MAX_FILE_ACCESS_DAYS, Math.max(1, Math.round(v.fileAccessDays ?? DEFAULT_FILE_ACCESS_DAYS))),
    watermark: v.watermark ?? false,
    website: { enabled: v.website?.enabled ?? false, headline: v.website?.headline ?? "", intro: v.website?.intro ?? "", contactEmail: v.website?.contactEmail ?? "", showFinancials: v.website?.showFinancials ?? true },
  };
}
