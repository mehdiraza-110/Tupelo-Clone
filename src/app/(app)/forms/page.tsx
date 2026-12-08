import { PageBody } from "@/components/app/page-header";
import { FormsList } from "@/components/forms/forms-list";
import { requireUser } from "@/lib/auth";
import { listForms } from "@/lib/queries";

export const metadata = { title: "Forms" };
export default async function Page() {
  const user = await requireUser();
  return <PageBody><FormsList rows={await listForms(user)} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
