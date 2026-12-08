import { timingSafeEqual } from "node:crypto";
import { processDue } from "@/lib/engine";

/** Hit this every minute from any scheduler (Vercel Cron, systemd timer, GitHub Action). Send `Authorization: Bearer $CRON_SECRET`. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got), b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await processDue());
}
export { POST as GET };
