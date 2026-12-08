import { SettingsPage } from "@/components/settings/settings-pages";
import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { getSettings } from "@/lib/queries";
import { Suspense } from "react";

async function Inner({ params }: { params: Promise<{ slug: string[] }> }) {
  const user = await requireUser();
  const { slug } = await params;
  return <SettingsPage slug={slug.join("/")} data={await getSettings(user)} isAdmin={user.role === "admin"} appUrl={appUrl()} />;
}
export default function Page({ params }: { params: Promise<{ slug: string[] }> }) {
  return <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}><Inner params={params} /></Suspense>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
