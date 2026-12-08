import { redirect } from "next/navigation";
export default function Page() { redirect("/email-campaigns/marketing"); }

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
