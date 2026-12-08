import { and, eq } from "drizzle-orm";
import { createHash, timingSafeEqual } from "node:crypto";
import { getDb, schema as s } from "@/db";
import { ingestInquiry } from "@/lib/engine";
import { parseMarketplaceEmail } from "@/lib/marketplace-email";
import { allow, clientIp } from "@/lib/rate-limit";

/**
 * Inbound-email webhook for marketplace lead notifications. Point an inbound-parse service (Postmark, Mailgun,
 * SendGrid, Resend) at this URL and forward the marketplace's lead emails to its address.
 * Auth: `x-api-key: <org inbound key>` (or `?key=`, for services that can't set headers).
 * Accepts JSON or form posts; field names of the common providers are recognised.
 */
const same = (a: string, b: string) => { const x = createHash("sha256").update(a).digest(), y = createHash("sha256").update(b).digest(); return timingSafeEqual(x, y); };
const pick = (o: Record<string, unknown>, ...keys: string[]) => { for (const k of keys) { const v = o[k]; if (typeof v === "string" && v.trim()) return v; } return ""; };

export async function POST(req: Request) {
  if (!(await allow(`inbound-email:ip:${clientIp(req.headers)}`, 120, 60))) return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  const url = new URL(req.url);
  const key = req.headers.get("x-api-key") ?? url.searchParams.get("key") ?? "";
  if (key.length < 16) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  const [org] = await db.select().from(s.orgs).where(eq(s.orgs.inboundKey, key));
  if (!org || !same(org.inboundKey, key)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const ct = req.headers.get("content-type") ?? "";
  let body: Record<string, unknown> = {};
  if (ct.includes("application/json")) body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  else if (ct.includes("form")) { const fd = await req.formData().catch(() => null); if (fd) for (const [k, v] of fd.entries()) if (typeof v === "string") body[k] = v; }
  const from = pick(body, "From", "from", "sender", "envelope_from"), subject = pick(body, "Subject", "subject");
  const text = pick(body, "TextBody", "text", "body-plain", "stripped-text", "plain"), html = pick(body, "HtmlBody", "html", "body-html");
  if (!from && !subject && !text && !html) return Response.json({ error: "Empty message" }, { status: 400 });
  // Providers send a Message-ID; without one, fall back to a content hash so a retried delivery is still recognised.
  const messageId = (pick(body, "MessageID", "Message-ID", "message-id", "Message-Id") || createHash("sha256").update(`${from}|${subject}|${text || html}`).digest("hex")).slice(0, 300);

  const log = async (status: "created" | "duplicate" | "ignored" | "error", detail = "") =>
    db.insert(s.inboundEmails).values({ orgId: org.id, messageId, fromAddr: from.slice(0, 300), subject: subject.slice(0, 300), status, detail: detail.slice(0, 500) }).onConflictDoNothing();

  const [seen] = await db.select({ id: s.inboundEmails.id }).from(s.inboundEmails).where(and(eq(s.inboundEmails.orgId, org.id), eq(s.inboundEmails.messageId, messageId)));
  if (seen) return Response.json({ status: "duplicate" });

  const lead = parseMarketplaceEmail({ from, subject, text, html });
  if (!lead) { await log("ignored", "Not recognised as a marketplace lead email (no marketplace, listing number or buyer email found)."); return Response.json({ status: "ignored" }); }
  const r = await ingestInquiry({ orgId: org.id, ...lead, source: lead.marketplace });
  if (!r.ok) { await log("error", r.error); return Response.json({ status: "error", error: r.error }, { status: 202 }); }
  await log(r.duplicate ? "duplicate" : "created", `${lead.marketplace} #${lead.adNumber}`);
  return Response.json({ status: r.duplicate ? "duplicate" : "created", inquiryId: r.inquiryId }, { status: r.duplicate ? 200 : 201 });
}
