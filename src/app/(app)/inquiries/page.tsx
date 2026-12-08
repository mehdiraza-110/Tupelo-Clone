import { PageBody } from "@/components/app/page-header";
import { InquiriesTable } from "@/components/lists/inquiries-table";
import { requireUser } from "@/lib/auth";
import { getCompanyOptions, listInquiries } from "@/lib/queries";
import { Suspense } from "react";

export const metadata = { title: "Inquiries" };
export default async function Page() {
  const user = await requireUser();
  const [rows, companies] = await Promise.all([listInquiries(user), getCompanyOptions(user)]);
  return (
    <PageBody>
      <Suspense><InquiriesTable rows={rows} listings={companies.filter((c) => c.listingStage).map((c) => ({ id: c.id, name: c.name }))} /></Suspense>
    </PageBody>
  );
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
