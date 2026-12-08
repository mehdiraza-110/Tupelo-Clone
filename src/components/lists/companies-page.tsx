import { PageBody } from "@/components/app/page-header";
import { requireUser } from "@/lib/auth";
import { getContactOptions, listCompanies } from "@/lib/queries";
import { Suspense } from "react";
import { CompaniesTable } from "./companies-table";

/** Server wrapper shared by /companies and /listings. */
export async function CompaniesPage({ mode }: { mode: "companies" | "listings" }) {
  const user = await requireUser();
  const [rows, contacts] = await Promise.all([listCompanies(user), getContactOptions(user)]);
  return (
    <PageBody>
      <Suspense><CompaniesTable mode={mode} rows={rows} contacts={contacts} /></Suspense>
    </PageBody>
  );
}
