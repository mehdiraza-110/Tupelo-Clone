import { CampaignEditor } from "@/components/campaigns/campaign-editor";
import { requireUser } from "@/lib/auth";
import { getCampaign, getCampaignAudience } from "@/lib/queries";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Campaign" };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const campaign = await getCampaign(user, id);
  if (!campaign) notFound();
  return <CampaignEditor key={campaign.id} campaign={campaign} audience={await getCampaignAudience(user)} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div className="m-8 h-96 animate-pulse rounded-xl bg-muted" />}><Editor params={params} /></Suspense>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
