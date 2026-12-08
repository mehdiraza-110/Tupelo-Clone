import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { getDb, schema } from "@/db";

const COOKIE = "session";
const TTL_DAYS = 14;

export type SessionUser = { id: string; orgId: string; name: string; email: string; role: "admin" | "user"; initials: string; signature: string; platformAdmin: boolean };

const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

export async function createSession(userId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_DAYS * 864e5);
  await db.insert(schema.sessions).values({ token, userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await getDb()).delete(schema.sessions).where(eq(schema.sessions.token, token));
  jar.delete(COOKIE);
}

/** Data Access Layer entry point. Returns null when signed out. Memoized per request. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  // Everything after this is request-time (session expiry, per-user data), never part of the static shell.
  await connection();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ id: schema.users.id, orgId: schema.users.orgId, name: schema.users.name, email: schema.users.email, role: schema.users.role, signature: schema.users.signature, platformAdmin: schema.users.platformAdmin })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.token, token), gt(schema.sessions.expiresAt, new Date())));
  return row ? { ...row, initials: initials(row.name) } : null;
});

/** Use in pages / actions. Redirects to /login when signed out. */
export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "admin") throw new Error("Admins only");
  return u;
}

/** Platform operator only (marketing blog, sales leads). An org admin is NOT enough. */
export async function requirePlatformAdmin() {
  const u = await requireUser();
  if (!u.platformAdmin) throw new Error("Platform admins only");
  return u;
}
