import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import type { ListingConfig } from "@/db/schema";
import type { SessionUser } from "@/lib/auth";
import { generateSections, renderCimPdf, type CimFacts } from "@/lib/cim";
import { getOrgBrand } from "@/lib/queries";
import { putFile } from "@/lib/storage";

/** Builds a CIM from a company's stored facts (never its private notes) and files it in the data room. */
export async function generateCimFor(user: Pick<SessionUser, "orgId" | "name" | "email">, company: typeof s.companies.$inferSelect, deps = { generate: generateSections }) {
  const l = company.listing as ListingConfig;
  const db = await getDb();
  const [broker] = company.brokerId ? await db.select({ name: s.users.name, email: s.users.email }).from(s.users).where(eq(s.users.id, company.brokerId)) : [];
  const brand = await getOrgBrand(company.orgId);
  const facts: CimFacts = {
    name: company.name, industry: company.industry, city: company.city, asking: company.asking, revenue: company.revenue, cashFlow: company.cashFlow, ebitda: company.ebitda,
    headline: l.headline ?? "", description: l.description ?? "", tags: l.tags ?? [], broker: broker?.name ?? user.name, brokerEmail: broker?.email ?? user.email, firm: brand?.name ?? "",
  };
  const pdf = await renderCimPdf(facts, await deps.generate(facts));

  let [folder] = await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.companyId, company.id), eq(s.dataRoomItems.kind, "folder"), eq(s.dataRoomItems.name, "CIM")));
  if (!folder) [folder] = await db.insert(s.dataRoomItems).values({ orgId: company.orgId, companyId: company.id, kind: "folder", name: "CIM" }).returning();
  const name = `CIM - ${company.name.replace(/[\\/\u0000-\u001f"]/g, "").slice(0, 80)} (draft ${new Date().toISOString().slice(0, 10)}).pdf`;
  const key = await putFile(company.orgId, pdf);
  await db.insert(s.dataRoomItems).values({ orgId: company.orgId, companyId: company.id, parentId: folder.id, kind: "file", name, size: pdf.length, storageKey: key });
  return { fileName: name, folderId: folder.id };
}
