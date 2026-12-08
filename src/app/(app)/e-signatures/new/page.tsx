import { TemplateWizard } from "@/components/esign/template-wizard";

export const metadata = { title: "Add template" };
export default function Page() {
  return <TemplateWizard />;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
