import { PageBody } from "@/components/app/page-header";
import { UnlockRequests } from "@/components/lists/unlock-requests";
import { requireUser } from "@/lib/auth";
import { listUnlockRequests } from "@/lib/queries";

export const metadata = { title: "Unlock Requests" };
export default async function Page() {
  const user = await requireUser();
  return <PageBody><UnlockRequests rows={await listUnlockRequests(user)} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
