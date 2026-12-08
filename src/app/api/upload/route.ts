import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { ownCompany } from "@/lib/actions/guard";
import { getUser } from "@/lib/auth";
import { sniffImage } from "@/lib/image";
import { extOf, FILE_TYPES, looksLikePdf, MAX_UPLOAD_BYTES, putFile, removeFile, safeName } from "@/lib/storage";

/**
 * POST multipart: file + kind.
 *  kind=dataroom  (+ companyId, optional parentId)  -> creates a data room file, returns { id }
 *  kind=template                                      -> stores an NDA PDF, returns { key, fileName } for createTemplate
 */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "File is too large (25 MB max)." }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file provided." }, { status: 400 });
  if (file.size === 0) return Response.json({ error: "That file is empty." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "File is too large (25 MB max)." }, { status: 413 });

  const kindEarly = String(form?.get("kind") ?? "");
  if (kindEarly === "logo") {
    // Admin-only, small, real raster image (checked by content, not by name).
    if (user.role !== "admin") return Response.json({ error: "Only admins can change branding." }, { status: 403 });
    if (file.size > 1024 * 1024) return Response.json({ error: "Logo must be 1 MB or smaller." }, { status: 413 });
    const lb = Buffer.from(await file.arrayBuffer());
    if (!sniffImage(lb)) return Response.json({ error: "Logo must be a PNG, JPG or WebP image." }, { status: 415 });
    const ldb = await getDb();
    const [org] = await ldb.select({ brand: s.orgs.brand }).from(s.orgs).where(eq(s.orgs.id, user.orgId));
    const newKey = await putFile(user.orgId, lb);
    await ldb.update(s.orgs).set({ brand: { ...org.brand, logoKey: newKey, logoVersion: (org.brand.logoVersion ?? 0) + 1 } }).where(eq(s.orgs.id, user.orgId));
    if (org.brand.logoKey) await removeFile(org.brand.logoKey);
    return Response.json({ ok: true });
  }

  if (kindEarly === "blog-image") {
    if (!user.platformAdmin) return Response.json({ error: "Platform admins only." }, { status: 403 });
    if (file.size > 5 * 1024 * 1024) return Response.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
    const ib = Buffer.from(await file.arrayBuffer());
    const mime = sniffImage(ib);
    if (!mime) return Response.json({ error: "Use a PNG, JPG or WebP image." }, { status: 415 });
    const idb = await getDb();
    const key = await putFile(user.orgId, ib);
    const [m] = await idb.insert(s.media).values({ storageKey: key, mime, name: safeName(file.name), size: ib.length }).returning({ id: s.media.id });
    return Response.json({ id: m.id, url: `/media/${m.id}` });
  }

  const name = safeName(file.name);
  const ext = extOf(name);
  if (!FILE_TYPES[ext]) return Response.json({ error: `.${ext || "?"} files aren't allowed. Use PDF, Word, Excel, CSV, TXT, PNG or JPG.` }, { status: 415 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (ext === "pdf" && !looksLikePdf(buf)) return Response.json({ error: "That doesn't look like a valid PDF." }, { status: 415 });

  const kind = String(form?.get("kind") ?? "");
  const db = await getDb();

  if (kind === "template") {
    if (ext !== "pdf") return Response.json({ error: "NDA templates must be PDFs." }, { status: 415 });
    const key = await putFile(user.orgId, buf);
    return Response.json({ key, fileName: name });
  }

  if (kind === "dataroom") {
    const companyId = String(form?.get("companyId") ?? "");
    const company = await ownCompany(user, companyId);
    if (!company) return Response.json({ error: "Company not found." }, { status: 404 });
    const parent = String(form?.get("parentId") ?? "") || null;
    if (parent) {
      const [p] = await db.select({ id: s.dataRoomItems.id }).from(s.dataRoomItems).where(and(eq(s.dataRoomItems.id, parent), eq(s.dataRoomItems.companyId, company.id), eq(s.dataRoomItems.kind, "folder")));
      if (!p) return Response.json({ error: "Folder not found." }, { status: 404 });
    }
    const key = await putFile(user.orgId, buf);
    try {
      const [row] = await db.insert(s.dataRoomItems).values({ orgId: user.orgId, companyId: company.id, parentId: parent, kind: "file", name, size: buf.length, storageKey: key }).returning({ id: s.dataRoomItems.id });
      return Response.json({ id: row.id });
    } catch (e) {
      await removeFile(key); // don't orphan the bytes if the row failed
      throw e;
    }
  }
  return Response.json({ error: "Unknown upload kind." }, { status: 400 });
}
