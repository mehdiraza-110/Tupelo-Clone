import { eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { getFile } from "@/lib/storage";
import { sniffImage } from "@/lib/image";

/** Public by design: a logo appears on login, buyer pages and in emails. Re-validated on every read; served as a plain image only. */
export async function GET(_: Request, { params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orgId)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [o] = await db.select({ brand: s.orgs.brand }).from(s.orgs).where(eq(s.orgs.id, orgId));
  const key = o?.brand.logoKey;
  if (!key) return new Response("Not found", { status: 404 });
  let buf: Buffer;
  try { buf = await getFile(key); } catch { return new Response("Not found", { status: 404 }); }
  const type = sniffImage(buf);
  if (!type) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), {
    // ?v=<version> in the URL changes whenever the logo does, so it's safe to cache hard.
    headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
