import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getFile } from "@/lib/storage";

/** Public blog images. Only the three raster types we sniffed at upload time are ever served, with nosniff. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [m] = await db.select().from(s.media).where(eq(s.media.id, id));
  if (!m || !["image/png", "image/jpeg", "image/webp"].includes(m.mime)) return new Response("Not found", { status: 404 });
  let body: Buffer;
  try { body = await getFile(m.storageKey); } catch { return new Response("Not found", { status: 404 }); }
  return new Response(new Uint8Array(body), { headers: { "Content-Type": m.mime, "Content-Length": String(body.length), "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable", "Content-Security-Policy": "sandbox" } });
}
