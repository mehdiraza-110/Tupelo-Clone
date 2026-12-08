"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { denyUnlock, ingestInquiry, releaseFiles } from "@/lib/engine";
import { fail, ok, ownCompany, requireUser } from "./guard";

const AddInquiry = z.object({
  companyId: z.string().uuid("Pick a listing"), email: z.string().trim().email("Enter a valid email"),
  firstName: z.string().trim().min(1, "First name is required").max(80), lastName: z.string().trim().max(80).default(""),
  phone: z.string().max(40).default(""), source: z.string().max(60).default("Direct"),
});

/** Manually add a buyer to a listing. Runs exactly the same automation as a marketplace lead (NDA email, reminders, etc). */
export async function addInquiry(input: z.input<typeof AddInquiry>) {
  const user = await requireUser(); const p = AddInquiry.safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  if (!(await ownCompany(user, p.data.companyId))) return fail("Listing not found");
  const r = await ingestInquiry({ orgId: user.orgId, ...p.data });
  if (!r.ok) return fail(r.error);
  if (r.duplicate) return fail("That buyer has already inquired on this listing.");
  return ok({ path: r.path });
}

/** Approve or deny a manual file release. Approving releases files and starts the CIM follow-up sequence. */
export async function resolveUnlock(requestId: string, approve: boolean) {
  const user = await requireUser();
  if (!z.string().uuid().safeParse(requestId).success) return fail("Bad id");
  const db = await getDb();
  const [row] = await db.select({ u: s.unlockRequests, co: s.companies }).from(s.unlockRequests)
    .innerJoin(s.inquiries, eq(s.inquiries.id, s.unlockRequests.inquiryId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId))
    .where(and(eq(s.unlockRequests.id, requestId), eq(s.unlockRequests.orgId, user.orgId)));
  if (!row || (user.role !== "admin" && row.co.brokerId !== user.id)) return fail("Request not found");
  if (row.u.status !== "pending") return fail("That request was already handled.");
  if (approve) await releaseFiles(row.u.inquiryId); else await denyUnlock(requestId);
  return ok();
}
