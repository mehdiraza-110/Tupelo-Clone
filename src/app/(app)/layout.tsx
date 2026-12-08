import { AppDataProvider } from "@/components/app/app-data";
import { BrandScope } from "@/components/app/brand-scope";
import { AppSidebar } from "@/components/app/sidebar";
import { defaultResolved } from "@/lib/brand";
import { requireUser } from "@/lib/auth";
import { countBadges, getOrgBrand, getStages, getTeam } from "@/lib/queries";
import { Suspense } from "react";

// Every page here is per-user, live data, so it can't be part of a prerendered shell. Navigation streams behind loading.tsx.
export const instant = false;

/** Auth + shared data live behind one Suspense boundary so the shell streams (Cache Components). */
async function Shell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [stages, team, badges, brand] = await Promise.all([getStages(user.orgId), getTeam(user.orgId), countBadges(user), getOrgBrand(user.orgId)]);
  return (
    <BrandScope brand={brand ?? defaultResolved()} className="h-screen">
      <AppDataProvider value={{ user: { id: user.id, name: user.name, email: user.email, initials: user.initials, role: user.role, platformAdmin: user.platformAdmin }, stages, team: team.map((t) => ({ id: t.id, name: t.name })), badges }}>
        <div className="flex h-screen overflow-hidden">
          <AppSidebar />
          <main className="scroll-thin min-w-0 flex-1 overflow-y-auto pt-12 lg:pt-0">{children}</main>
        </div>
      </AppDataProvider>
    </BrandScope>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="flex h-screen"><aside className="hidden w-[232px] shrink-0 border-r bg-sidebar lg:block" /><main className="flex-1" /></div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
