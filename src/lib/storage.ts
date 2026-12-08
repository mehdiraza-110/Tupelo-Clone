import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/**
 * Local-disk file storage (UPLOAD_DIR, default ./.data/uploads). Keys are `<orgId>/<uuid>`; nothing user-supplied
 * ever reaches the filesystem path. Swap this module for S3/R2 in production, the interface is just put/get/remove.
 */
const root = () => process.env.UPLOAD_DIR ?? path.join(process.cwd(), ".data", "uploads");
const KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const resolve = (key: string) => {
  if (!KEY.test(key)) throw new Error("Invalid storage key");
  return path.join(/*turbopackIgnore: true*/ root(), key);
};

const bucket = () => process.env.S3_BUCKET;
let s3c: S3Client | undefined;
const s3 = () =>
  (s3c ??= new S3Client({
    region: process.env.S3_REGION ?? "us-east-1",
    ...(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
      ? { credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY } }
      : {}),
  }));

/** S3 when S3_BUCKET is set (Amplify/serverless has no persistent disk), local disk otherwise. */
export async function putFile(orgId: string, data: Buffer) {
  const key = `${orgId}/${randomUUID()}`;
  if (!KEY.test(key)) throw new Error("Invalid storage key");
  if (bucket()) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: data }));
    return key;
  }
  const file = resolve(key);
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  await fs.writeFile(/*turbopackIgnore: true*/ file, data, { flag: "wx" });
  return key;
}

export async function getFile(key: string) {
  if (bucket()) {
    if (!KEY.test(key)) throw new Error("Invalid storage key");
    const r = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  return fs.readFile(/*turbopackIgnore: true*/ resolve(key));
}

export async function removeFile(key: string) {
  if (bucket()) {
    if (!KEY.test(key)) throw new Error("Invalid storage key");
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key })).catch(() => {});
    return;
  }
  await fs.unlink(/*turbopackIgnore: true*/ resolve(key)).catch(() => {});
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** Extension allowlist plus the content type we serve it as. Anything else is rejected. */
export const FILE_TYPES: Record<string, string> = {
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", csv: "text/csv", txt: "text/plain",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
};
export const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
export const safeName = (name: string) => name.replace(/[\\/\u0000-\u001f"]/g, "_").slice(0, 150) || "file";

/** A real PDF starts with %PDF; cheap check so a renamed .exe isn't accepted as one. */
export const looksLikePdf = (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-";
