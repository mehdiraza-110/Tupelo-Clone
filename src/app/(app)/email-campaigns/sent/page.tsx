import { PageBody } from "@/components/app/page-header";
import { SentEmails } from "@/components/campaigns/sent-emails";
import { requireUser } from "@/lib/auth";
import { listSentEmails } from "@/lib/queries";

export const metadata = { title: "Sent Emails" };
export default async function Page() {
  const user = await requireUser();
  return <PageBody><SentEmails rows={await listSentEmails(user)} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
