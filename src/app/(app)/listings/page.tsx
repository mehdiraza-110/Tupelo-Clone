import { CompaniesPage } from "@/components/lists/companies-page";

export const metadata = { title: "Listings" };
export default function Page() {
  return <CompaniesPage mode="listings" />;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
