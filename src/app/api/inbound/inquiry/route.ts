import { eq } from "drizzle-orm";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { ingestInquiry } from "@/lib/engine";
import { allow, clientIp } from "@/lib/rate-limit";

/**
 * Marketplace lead webhook. Auth: `x-api-key: <org inbound key>` (Settings > Organization > Emails shows it).
 * POST { marketplace: "BizBuySell", adNumber: "1234567", email, firstName, lastName?, phone? }
 */
const Body = z.object({
  marketplace: z.string().min(1).max(60), adNumber: z.string().min(1).max(20),
  email: z.string().email().max(200), firstName: z.string().min(1).max(80), lastName: z.string().max(80).optional(), phone: z.string().max(40).optional(),
});

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export async function POST(req: Request) {
  if (!(await allow(`inbound:ip:${clientIp(req.headers)}`, 120, 60))) return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  const key = req.headers.get("x-api-key") ?? "";
  if (key.length < 16) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const db = await getDb();
  const [org] = await db.select().from(s.orgs).where(eq(s.orgs.inboundKey, key));
  // Look up by key, then compare in constant time as defense in depth.
  if (!org || !same(org.inboundKey, key)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid body", issues: parsed.error.issues.map((i) => i.message) }, { status: 400 });

  const r = await ingestInquiry({ orgId: org.id, ...parsed.data, source: parsed.data.marketplace });
  if (!r.ok) return Response.json({ error: r.error }, { status: 404 });
  return Response.json({ inquiryId: r.inquiryId, duplicate: r.duplicate, path: r.path }, { status: r.duplicate ? 200 : 201 });
}
