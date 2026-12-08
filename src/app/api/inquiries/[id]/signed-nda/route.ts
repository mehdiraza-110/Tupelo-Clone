import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { ownCompany } from "@/lib/actions/guard";
import { getUser } from "@/lib/auth";
import { fileResponse } from "@/lib/file-response";

/** Broker download of the signed (stamped) NDA for an inquiry. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [r] = await db.select({ k: s.esignRequests.signedStorageKey, companyId: s.inquiries.companyId }).from(s.esignRequests)
    .innerJoin(s.inquiries, eq(s.inquiries.id, s.esignRequests.inquiryId))
    .where(and(eq(s.esignRequests.inquiryId, id), eq(s.esignRequests.orgId, user.orgId), eq(s.esignRequests.status, "signed")));
  if (!r?.k || !(await ownCompany(user, r.companyId))) return new Response("Not found", { status: 404 });
  return fileResponse(r.k, "Signed NDA.pdf");
}
