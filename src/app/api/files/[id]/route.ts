import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { ownCompany } from "@/lib/actions/guard";
import { getUser } from "@/lib/auth";
import { fileResponse } from "@/lib/file-response";

/** Broker download of a data room file. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = await getDb();
  const [f] = await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.id, id), eq(s.dataRoomItems.orgId, user.orgId), eq(s.dataRoomItems.kind, "file")));
  if (!f?.storageKey || !(await ownCompany(user, f.companyId))) return new Response("Not found", { status: 404 });
  return fileResponse(f.storageKey, f.name);
}
