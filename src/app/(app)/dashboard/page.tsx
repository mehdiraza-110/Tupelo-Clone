import { PageBody } from "@/components/app/page-header";
import { InquiriesChart, Pipelines, SoldChart, StatCards } from "@/components/dashboard/charts";
import { TasksSection } from "@/components/dashboard/tasks";
import { BrokerFilter } from "@/components/dashboard/broker-filter";
import { requireUser } from "@/lib/auth";
import { getContactOptions, getCompanyOptions } from "@/lib/queries";
import { getDashboard, getTasks, getTeam } from "@/lib/queries";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ broker?: string }> }) {
  const user = await requireUser();
  const { broker } = await searchParams;
  const brokerId = user.role === "admin" && broker && /^[0-9a-f-]{36}$/i.test(broker) ? broker : undefined;
  const [d, tasks, team, contacts, companies] = await Promise.all([
    getDashboard(user, brokerId), getTasks(user), getTeam(user.orgId), getContactOptions(user), getCompanyOptions(user),
  ]);
  return (
    <PageBody className="space-y-8">
      <TasksSection tasks={tasks} contacts={contacts} companies={companies} />
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Deal Flow</h2>
          {user.role === "admin" && <BrokerFilter team={team.map((t) => ({ id: t.id, name: t.name }))} value={brokerId ?? ""} />}
        </div>
        <StatCards d={d} />
        <div className="grid gap-4 lg:grid-cols-2"><InquiriesChart d={d} /><SoldChart d={d} /></div>
        <Pipelines d={d} canEdit={user.role === "admin"} />
      </section>
    </PageBody>
  );
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
