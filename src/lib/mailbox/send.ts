import "server-only";
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { getDb, schema as s } from "@/db";
import { decrypt, encrypt } from "@/lib/crypto";
import type { Outgoing, SendResult } from "@/lib/email/provider";
import { refreshTokens, type MailProvider } from "./providers";

const b64 = (v: string) => Buffer.from(v, "utf8").toString("base64");
const header = (v: string) => (/^[\x20-\x7e]*$/.test(v) ? v.replace(/[\r\n]/g, " ") : `=?UTF-8?B?${b64(v)}?=`);

export function buildMime(from: string, fromName: string, m: Outgoing) {
  const bnd = `b_${randomBytes(12).toString("hex")}`;
  const wrap = (v: string) => (b64(v).match(/.{1,76}/g) ?? []).join("\r\n");
  return [
    `From: ${header(fromName)} <${from}>`, `To: ${m.to.replace(/[\r\n<>]/g, "")}`, `Reply-To: ${m.replyTo.replace(/[\r\n<>]/g, "")}`, `Subject: ${header(m.subject)}`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${bnd}"`, "",
    `--${bnd}`, 'Content-Type: text/plain; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrap(m.text),
    `--${bnd}`, 'Content-Type: text/html; charset="UTF-8"', "Content-Transfer-Encoding: base64", "", wrap(m.html), `--${bnd}--`, "",
  ].join("\r\n");
}

export const accessTokenFor = (mb: typeof s.mailboxes.$inferSelect) => freshAccessToken(mb);

async function freshAccessToken(mb: typeof s.mailboxes.$inferSelect) {
  if (mb.expiresAt.getTime() > Date.now() + 60_000) return decrypt(mb.accessToken);
  const t = await refreshTokens(mb.provider as MailProvider, decrypt(mb.refreshToken));
  const db = await getDb();
  await db.update(s.mailboxes).set({
    accessToken: encrypt(t.access_token), expiresAt: new Date(Date.now() + t.expires_in * 1000), status: "active", lastError: null,
    ...(t.refresh_token ? { refreshToken: encrypt(t.refresh_token) } : {}),
  }).where(eq(s.mailboxes.id, mb.id));
  return t.access_token;
}

/** Sends through the user's own mailbox. Returns null when they have none connected (caller uses the system sender). */
export async function sendViaMailbox(userId: string, m: Outgoing): Promise<SendResult | null> {
  const db = await getDb();
  const [mb] = await db.select().from(s.mailboxes).where(eq(s.mailboxes.userId, userId));
  if (!mb || mb.status !== "active") return null;
  try {
    const token = await freshAccessToken(mb);
    if (mb.provider === "google") {
      const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ raw: Buffer.from(buildMime(mb.email, m.fromName, m), "utf8").toString("base64url") }),
      });
      const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!res.ok) throw new Error(j.error?.message ?? `Gmail error ${res.status}`);
      return { ok: true, providerId: `gmail_${j.id ?? "sent"}` };
    }
    const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ message: { subject: m.subject, body: { contentType: "HTML", content: m.html }, toRecipients: [{ emailAddress: { address: m.to } }], replyTo: [{ emailAddress: { address: m.replyTo } }] }, saveToSentItems: true }),
    });
    if (!res.ok) { const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } }; throw new Error(j.error?.message ?? `Graph error ${res.status}`); }
    return { ok: true, providerId: `msgraph_${Date.now().toString(36)}` };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Mailbox error";
    // A dead refresh token (revoked / expired consent) needs the user to reconnect; stop trying until then.
    if (/invalid_grant|AADSTS|revoked|expired/i.test(msg)) await db.update(s.mailboxes).set({ status: "error", lastError: msg.slice(0, 300) }).where(eq(s.mailboxes.id, mb.id));
    else await db.update(s.mailboxes).set({ lastError: msg.slice(0, 300) }).where(eq(s.mailboxes.id, mb.id));
    console.warn(`[mailbox] ${mb.provider} send failed for user ${userId}, using system sender: ${msg}`);
    return null;
  }
}
