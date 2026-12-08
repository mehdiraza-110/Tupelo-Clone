import { PageBody } from "@/components/app/page-header";
import { CampaignList } from "@/components/campaigns/campaign-list";
import { requireUser } from "@/lib/auth";
import { listCampaigns } from "@/lib/queries";

export const metadata = { title: "Automated Campaigns" };
export default async function Page() {
  const user = await requireUser();
  return <PageBody><CampaignList kind="automated" rows={await listCampaigns(user, "automated")} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
