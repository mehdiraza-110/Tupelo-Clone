import { PageBody } from "@/components/app/page-header";
import { LeadsTable } from "@/components/platform/leads-table";
import { requirePlatformAdmin } from "@/lib/auth";
import { listLeads } from "@/lib/queries";

export const metadata = { title: "Sales leads" };
export default async function Page() {
  await requirePlatformAdmin();
  return <PageBody><LeadsTable rows={await listLeads()} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
