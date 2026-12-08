import "server-only";

export type Outgoing = { to: string; fromName: string; replyTo: string; subject: string; html: string; text: string;
  /** When set and that user has a connected mailbox, the email is sent from it. */ senderId?: string };
export type SendResult = { ok: true; providerId: string } | { ok: false; bounced: boolean; error: string };

/**
 * Provider selection:
 *   RESEND_API_KEY set -> Resend (needs a verified EMAIL_FROM address).
 *   otherwise          -> "dev" provider: nothing leaves the machine; the email is stored in sent_emails and logged.
 * A sender with a connected Gmail/Microsoft mailbox sends from it first (src/lib/mailbox/send.ts); any failure falls back to the above.
 */
export async function sendEmail(m: Outgoing): Promise<SendResult> {
  if (m.senderId) {
    const { sendViaMailbox } = await import("@/lib/mailbox/send");
    const r = await sendViaMailbox(m.senderId, m);
    if (r) return r;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:dev] to=${m.to} subject="${m.subject}"`);
    // Addresses on this reserved domain simulate a hard bounce so bounce handling is testable without a mail server.
    if (m.to.endsWith("@bounce.invalid")) return { ok: false, bounced: true, error: "Simulated hard bounce" };
    return { ok: true, providerId: `dev_${Date.now().toString(36)}` };
  }
  const from = process.env.EMAIL_FROM;
  if (!from) return { ok: false, bounced: false, error: "EMAIL_FROM is not set" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${m.fromName} <${from}>`, to: [m.to], reply_to: m.replyTo, subject: m.subject, html: m.html, text: m.text }),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, bounced: res.status === 422, error: j.message ?? `Provider error ${res.status}` };
    return { ok: true, providerId: j.id ?? "unknown" };
  } catch (e) {
    return { ok: false, bounced: false, error: e instanceof Error ? e.message : "Network error" };
  }
}
