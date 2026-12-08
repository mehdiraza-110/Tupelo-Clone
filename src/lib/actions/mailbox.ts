"use server";
import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { ok } from "./guard";

export async function disconnectMailbox() {
  const user = await requireUser();
  const db = await getDb();
  await db.delete(s.mailboxes).where(eq(s.mailboxes.userId, user.id));
  return ok();
}
