import "server-only";
import { sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";

/**
 * Fixed-window limiter. Returns true when the call is allowed. One atomic upsert per call, so concurrent
 * requests can't both slip under the cap. A failure to reach the DB fails open: a limiter outage shouldn't lock everyone out.
 */
export async function allow(key: string, max: number, windowSeconds: number) {
  try {
    const db = await getDb();
    const [row] = await db.insert(s.rateLimits).values({ key, count: 1 }).onConflictDoUpdate({
      target: s.rateLimits.key,
      set: {
        count: sql`CASE WHEN ${s.rateLimits.windowStart} < now() - make_interval(secs => ${windowSeconds}) THEN 1 ELSE ${s.rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${s.rateLimits.windowStart} < now() - make_interval(secs => ${windowSeconds}) THEN now() ELSE ${s.rateLimits.windowStart} END`,
      },
    }).returning({ count: s.rateLimits.count });
    return row.count <= max;
  } catch (e) {
    console.warn("[rate-limit] failed open:", e instanceof Error ? e.message : e);
    return true;
  }
}

/** True when `key` has already reached `max` in its current window. Does not count a hit. */
export async function exhausted(key: string, max: number, windowSeconds: number) {
  try {
    const db = await getDb();
    const [row] = await db.select({ count: s.rateLimits.count }).from(s.rateLimits).where(sql`${s.rateLimits.key} = ${key} AND ${s.rateLimits.windowStart} >= now() - make_interval(secs => ${windowSeconds})`);
    return (row?.count ?? 0) >= max;
  } catch { return false; }
}

/** Best-effort client IP behind a proxy. Only used to bucket limits, never for security decisions. */
export function clientIp(h: Headers) {
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}
