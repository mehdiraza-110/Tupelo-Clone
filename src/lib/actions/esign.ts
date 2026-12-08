"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { fail, ok, requireUser } from "./guard";

const Create = z.object({
  name: z.string().trim().min(1, "Name is required").max(120), type: z.enum(["Listing NDA", "Listing Agreement", "Other"]),
  signers: z.array(z.string().trim().min(1).max(60)).min(1).max(5),
  boxes: z.array(z.object({ signer: z.string(), page: z.number().int().min(1), x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).max(50),
  storageKey: z.string(), fileName: z.string().max(200),
});

export async function createTemplate(input: z.input<typeof Create>) {
  const user = await requireUser(); const p = Create.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  // The uploaded file must belong to this org (keys are `<orgId>/<uuid>`).
  if (!p.data.storageKey.startsWith(`${user.orgId}/`)) return fail("Upload the PDF again.");
  if (!p.data.signers.includes("Buyer") && p.data.type === "Listing NDA") return fail('A listing NDA needs a signer named "Buyer".');
  if (!p.data.boxes.length) return fail("Place at least one signature box.");
  if (p.data.boxes.some((b) => !p.data.signers.includes(b.signer))) return fail("A signature box belongs to a signer that was removed.");
  const db = await getDb();
  const [row] = await db.insert(s.esignTemplates).values({ orgId: user.orgId, name: p.data.name, type: p.data.type, signers: p.data.signers, boxes: p.data.boxes, storageKey: p.data.storageKey, fileName: p.data.fileName }).returning({ id: s.esignTemplates.id });
  return ok(row);
}

export async function setTemplateStatus(id: string, status: "Active" | "Draft") {
  const user = await requireUser(); if (!z.string().uuid().safeParse(id).success) return fail("Bad id");
  const db = await getDb();
  await db.update(s.esignTemplates).set({ status }).where(and(eq(s.esignTemplates.id, id), eq(s.esignTemplates.orgId, user.orgId)));
  return ok();
}
