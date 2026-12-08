import { PageBody } from "@/components/app/page-header";
import { EsignList } from "@/components/esign/esign-list";
import { requireUser } from "@/lib/auth";
import { listEsign } from "@/lib/queries";

export const metadata = { title: "E-Signatures" };
export default async function Page() {
  const user = await requireUser();
  return <PageBody><EsignList data={await listEsign(user)} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
