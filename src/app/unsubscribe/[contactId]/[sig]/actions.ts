"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema as s } from "@/db";
import { verifyUnsub } from "@/lib/token";

export async function confirmUnsubscribe(contactId: string, sig: string) {
  if (!verifyUnsub(contactId, sig)) redirect("/");
  const db = await getDb();
  await db.update(s.contacts).set({ unsubscribed: true }).where(eq(s.contacts.id, contactId));
  // Stop anything still scheduled for this contact.
  await db.update(s.enrollments).set({ status: "paused", nextSendAt: null }).where(and(eq(s.enrollments.contactId, contactId), eq(s.enrollments.status, "active")));
  redirect(`/unsubscribe/${contactId}/${sig}?done=1`);
}
