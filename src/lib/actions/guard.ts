import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireUser, type SessionUser } from "@/lib/auth";

export type Result<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };
export const ok = <T>(data?: T): Result<T> => ({ ok: true, data });
export const fail = (error: string): Result<never> => ({ ok: false, error });

/** Loads a company only if it belongs to the user's org (and, for non-admins, to them). */
export async function ownCompany(user: SessionUser, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await getDb();
  const [c] = await db.select().from(s.companies).where(and(eq(s.companies.id, id), eq(s.companies.orgId, user.orgId)));
  if (!c || (user.role !== "admin" && c.brokerId !== user.id)) return null;
  return c;
}
export { requireUser };
