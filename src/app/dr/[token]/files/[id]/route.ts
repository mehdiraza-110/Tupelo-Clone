import { getDb, schema as s } from "@/db";
import { and, eq } from "drizzle-orm";
import { getDataRoom, watermarkFor } from "@/lib/engine";
import { watermarkPdf } from "@/lib/pdf";
import { getFile } from "@/lib/storage";
import { fileResponse } from "@/lib/file-response";

/** Buyer download. Only works while the buyer's files are released and unexpired, and only for files in the shared folders. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const dr = await getDataRoom(token);
  if (dr.state !== "ok" || !dr.folders.some((f) => f.files.some((x) => x.id === id))) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [f] = await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.id, id), eq(s.dataRoomItems.kind, "file")));
  if (!f?.storageKey) return new Response("Not found", { status: 404 });
  const mark = f.name.toLowerCase().endsWith(".pdf") ? await watermarkFor(token) : null;
  if (mark) {
    try {
      const body = await watermarkPdf(await getFile(f.storageKey), mark);
      return new Response(new Uint8Array(body), { headers: { "Content-Type": "application/pdf", "Content-Length": String(body.length), "X-Content-Type-Options": "nosniff", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, "Cache-Control": "private, no-store", "Content-Security-Policy": "sandbox" } });
    } catch { /* unreadable or encrypted PDF: fall through to the plain download */ }
  }
  return fileResponse(f.storageKey, f.name);
}
