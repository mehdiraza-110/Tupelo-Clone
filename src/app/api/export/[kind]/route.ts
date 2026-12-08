import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema as s } from "@/db";
import { getUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

export async function GET(_req: Request, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const user = await getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (user.role !== "admin") return new NextResponse("Admins only", { status: 403 });
  const db = await getDb();
  let csv: string;
  if (kind === "contacts") {
    const rows = await db.select().from(s.contacts).where(eq(s.contacts.orgId, user.orgId)).orderBy(asc(s.contacts.createdAt));
    csv = toCsv(["First Name", "Last Name", "Email", "Phone", "Type", "Unsubscribed", "Created"], rows.map((c) => [c.firstName, c.lastName, c.email, c.phone, c.type, c.unsubscribed ? "yes" : "no", c.createdAt.toISOString()]));
  } else if (kind === "companies") {
    const rows = await db.select({ c: s.companies, broker: s.users.name }).from(s.companies).leftJoin(s.users, eq(s.users.id, s.companies.brokerId)).where(eq(s.companies.orgId, user.orgId)).orderBy(asc(s.companies.createdAt));
    csv = toCsv(["Name", "Stage", "Listing Stage", "City", "Industry", "Lead Source", "Broker", "Asking Price", "Revenue", "Cash Flow", "EBITDA", "Created"],
      rows.map(({ c, broker }) => [c.name, c.stage, c.listingStage, c.city, c.industry, c.leadSource, broker, c.asking, c.revenue, c.cashFlow, c.ebitda, c.createdAt.toISOString()]));
  } else if (kind === "inquiries") {
    const rows = await db.select({ i: s.inquiries, ct: s.contacts, co: s.companies.name }).from(s.inquiries).innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.orgId, user.orgId)).orderBy(asc(s.inquiries.createdAt));
    csv = toCsv(["Buyer", "Email", "Company", "Source", "Stage", "NDA Signed", "Created"], rows.map(({ i, ct, co }) => [`${ct.firstName} ${ct.lastName}`.trim(), ct.email, co, i.source, i.stage, i.ndaSignedAt?.toISOString(), i.createdAt.toISOString()]));
  } else return new NextResponse("Not found", { status: 404 });
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
