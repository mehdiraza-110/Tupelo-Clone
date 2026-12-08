import { PageBody } from "@/components/app/page-header";
import { TenantsPanel } from "@/components/platform/tenants-panel";
import { requirePlatformAdmin } from "@/lib/auth";
import { listTenants } from "@/lib/queries";

export const metadata = { title: "Clients" };
export default async function Page() {
  await requirePlatformAdmin();
  return <PageBody><TenantsPanel rows={await listTenants()} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
