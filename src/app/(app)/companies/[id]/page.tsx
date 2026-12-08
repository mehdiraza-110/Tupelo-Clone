import { PageBody } from "@/components/app/page-header";
import { CompanyDetail } from "@/components/company/company-detail";
import { requireUser } from "@/lib/auth";
import { getCompany, getContactOptions, getListingOptions } from "@/lib/queries";
import { notFound } from "next/navigation";
import { Suspense } from "react";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getCompany(user, id);
  if (!data) notFound();
  const [options, contacts] = await Promise.all([getListingOptions(user.orgId), getContactOptions(user)]);
  return <CompanyDetail data={data} options={options} contacts={contacts} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageBody className="max-w-[1100px]">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}><Detail params={params} /></Suspense>
    </PageBody>
  );
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
