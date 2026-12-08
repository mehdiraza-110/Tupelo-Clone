import "server-only";
import { and, asc, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { accessTokenFor } from "./send";

const CHECK_EVERY_MS = 4 * 60_000;
const MAX_PER_RUN = 40;

/** Did `from` email this mailbox since `since`? Only asks the provider whether a message exists; message content is never fetched. */
export async function hasReplyFrom(provider: "google" | "microsoft", token: string, from: string, since: Date): Promise<boolean> {
  if (!/^[^@\s'"\\]+@[^@\s'"\\]+$/.test(from)) return false;
  if (provider === "google") {
    const q = encodeURIComponent(`from:${from} after:${Math.floor(since.getTime() / 1000)} -in:chats`);
    const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=1&fields=messages(id)`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Gmail ${res.status}`);
    return ((await res.json()) as { messages?: unknown[] }).messages?.length ? true : false;
  }
  const filter = encodeURIComponent(`from/emailAddress/address eq '${from}' and receivedDateTime ge ${since.toISOString()}`);
  const res = await fetch(`https://graph.microsoft.com/v1.0/me/messages?$filter=${filter}&$top=1&$select=id`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Graph ${res.status}`);
  return ((await res.json()) as { value?: unknown[] }).value?.length ? true : false;
}

/**
 * Marks active enrollments "replied" (which stops the drip) when the contact has written back to the sender's
 * connected mailbox. Runs from the scheduler; each mailbox is checked at most every few minutes and only if it granted read access.
 */
export async function checkReplies(): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - CHECK_EVERY_MS);
  const boxes = await db.select().from(s.mailboxes).where(and(eq(s.mailboxes.status, "active"), eq(s.mailboxes.canRead, true), or(isNull(s.mailboxes.lastReplyCheck), lt(s.mailboxes.lastReplyCheck, cutoff))));
  let marked = 0;
  for (const mb of boxes) {
    await db.update(s.mailboxes).set({ lastReplyCheck: new Date() }).where(eq(s.mailboxes.id, mb.id));
    const rows = await db.select({ id: s.enrollments.id, email: s.contacts.email, sentAt: s.sentEmails.sentAt }).from(s.sentEmails)
      .innerJoin(s.enrollments, eq(s.enrollments.id, s.sentEmails.enrollmentId)).innerJoin(s.contacts, eq(s.contacts.id, s.enrollments.contactId))
      .where(and(eq(s.sentEmails.senderId, mb.userId), eq(s.enrollments.status, "active"), eq(s.sentEmails.status, "sent"))).orderBy(asc(s.sentEmails.sentAt)).limit(500);
    const byContact = new Map<string, { ids: string[]; since: Date }>();
    for (const r of rows) {
      if (!r.email) continue;
      const cur = byContact.get(r.email);
      if (cur) { if (!cur.ids.includes(r.id)) cur.ids.push(r.id); } else byContact.set(r.email, { ids: [r.id], since: r.sentAt });
    }
    let token: string;
    try { token = await accessTokenFor(mb); } catch { continue; }
    let n = 0;
    for (const [email, { ids, since }] of byContact) {
      if (n++ >= MAX_PER_RUN) break;
      try {
        if (await hasReplyFrom(mb.provider, token, email, since)) {
          await db.update(s.enrollments).set({ status: "replied", nextSendAt: null }).where(and(inArray(s.enrollments.id, ids), eq(s.enrollments.status, "active")));
          marked += ids.length;
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "error";
        // 401/403 = the connection predates the read permission or lost it: stop asking until they reconnect.
        if (/ 40[13]$/.test(msg)) await db.update(s.mailboxes).set({ canRead: false }).where(eq(s.mailboxes.id, mb.id));
        break;
      }
    }
  }
  return marked;
}
