import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { appSecret } from "./env";

export const unsubSig = (contactId: string) => createHmac("sha256", appSecret()).update(`unsub:${contactId}`).digest("base64url");

export function verifyUnsub(contactId: string, sig: string) {
  const a = Buffer.from(unsubSig(contactId));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}
