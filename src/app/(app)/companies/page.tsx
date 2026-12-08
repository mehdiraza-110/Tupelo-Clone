import { CompaniesPage } from "@/components/lists/companies-page";

export const metadata = { title: "Companies" };
export default function Page() {
  return <CompaniesPage mode="companies" />;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
