import "server-only";
import { extOf, FILE_TYPES, getFile } from "./storage";

/** Always served with a fixed, allowlisted type + nosniff, so an uploaded file can never run as a page. */
export async function fileResponse(key: string, name: string, disposition: "attachment" | "inline" = "attachment") {
  let body: Buffer;
  try { body = await getFile(key); } catch { return new Response("Not found", { status: 404 }); }
  const type = FILE_TYPES[extOf(name)] ?? "application/octet-stream";
  const safe = encodeURIComponent(name);
  const inline = disposition === "inline" && type === "application/pdf";
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": type, "Content-Length": String(body.length), "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${safe}`,
      "Cache-Control": "private, no-store",
      // Downloads can never execute; inline PDFs need the browser viewer, which a sandbox CSP would block.
      ...(inline ? {} : { "Content-Security-Policy": "sandbox" }),
    },
  });
}
