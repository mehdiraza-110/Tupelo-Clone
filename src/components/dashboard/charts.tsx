"use client";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { Popover } from "@/components/ui/overlay";
import { compactMoney, money } from "@/lib/utils";
import { CircleHelp, Eye, Settings2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BLUE = "var(--chart-blue)";
const axis = { fontSize: 11, fill: "#737373" };
type Stat = { value: number; count: number };
type Row = Record<string, number | string>;
export type DashboardData = {
  dealFlow: { active: Stat; underContract: Stat; sold: Stat };
  inquiriesMonthly: Row[]; inquiriesYearly: Row[]; sources: string[]; soldMonthly: Row[]; soldYearly: Row[];
  pipelines: { companies: { stage: string; count: number }[]; listings: { stage: string; count: number }[]; inquiries: { stage: string; count: number }[] };
};

export function StatCard({ label, stat, href, help }: { label: string; stat: Stat; href: string; help: string }) {
  return (
    <Link href={href} className="block rounded-xl border bg-white p-5 transition-shadow hover:shadow-md focus-visible:shadow-md">
      <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-700">{label}<span title={help}><CircleHelp className="h-3.5 w-3.5 text-neutral-400" /></span></div>
      <div className="mt-2 text-3xl font-semibold tracking-tight">{money(stat.value)}</div>
      <div className="mt-1 text-sm text-muted-foreground">{stat.count} {stat.count === 1 ? "listing" : "listings"}</div>
    </Link>
  );
}

export function StatCards({ d }: { d: DashboardData }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <StatCard label="Active Listings" stat={d.dealFlow.active} href="/listings?stage=Listed,LOI,Escrow,Purchase Agreement" help="Listed, LOI, Escrow and Purchase Agreement, by asking price" />
      <StatCard label="Under Contract Listings" stat={d.dealFlow.underContract} href="/listings?stage=LOI,Escrow,Purchase Agreement" help="LOI, Escrow and Purchase Agreement, by asking price" />
      <StatCard label="Sold Listings (Year to Date)" stat={d.dealFlow.sold} href="/listings?stage=Sold" help="Listings that reached Sold this calendar year" />
    </div>
  );
}

function InquiryTip({ active, payload, label, sources }: { active?: boolean; payload?: { payload: Row }[]; label?: string; sources: string[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border bg-white p-3 text-xs shadow-lg">
      <div className="mb-1.5 font-semibold">{label}: {row.total} inquiries</div>
      {sources.filter((s) => Number(row[s]) > 0).map((s) => <div key={s} className="flex justify-between gap-6 text-neutral-600"><span>{s}</span><span className="font-medium text-foreground">{row[s]}</span></div>)}
    </div>
  );
}

const periodSelect = (v: string, set: (s: string) => void) => (
  <Select value={v} onChange={(e) => set(e.target.value)} className="h-8 w-28 text-xs" aria-label="Period"><option>Monthly</option><option>Yearly</option></Select>
);

export function InquiriesChart({ d }: { d: DashboardData }) {
  const [p, setP] = useState("Monthly");
  return (
    <Card>
      <CardHeader title="Inquiries" action={periodSelect(p, setP)} />
      <div className="h-56 px-2 pb-3 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={p === "Monthly" ? d.inquiriesMonthly : d.inquiriesYearly} margin={{ left: -20, right: 8 }}>
            <CartesianGrid vertical={false} stroke="#eee" />
            <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={false} />
            <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<InquiryTip sources={d.sources} />} cursor={{ fill: "#f5f5f5" }} />
            <Bar dataKey="total" fill={BLUE} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function SoldChart({ d }: { d: DashboardData }) {
  const [p, setP] = useState("Monthly");
  return (
    <Card>
      <CardHeader title="Sold Listings" action={periodSelect(p, setP)} />
      <div className="h-56 px-2 pb-3 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={p === "Monthly" ? d.soldMonthly : d.soldYearly} margin={{ left: 4, right: 8 }}>
            <CartesianGrid vertical={false} stroke="#eee" />
            <XAxis dataKey="month" tick={axis} tickLine={false} axisLine={false} />
            <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => compactMoney(v)} width={52} />
            <Tooltip formatter={(v) => [money(Number(v)), "Sold"]} cursor={{ fill: "#f5f5f5" }} />
            <Bar dataKey="total" fill={BLUE} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

const palette = ["var(--chart-orange)", "var(--chart-green)", "#6b8de3", "#b07cc6", "#e07b7b", "#5bb8c4", "#9aa5b1"];

export function PipelineChart({ title, description, data, base, canEdit }: { title: string; description: string; data: { stage: string; count: number }[]; base: "companies" | "listings" | "inquiries"; canEdit: boolean }) {
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const shown = data.filter((x) => !hidden.includes(x.stage));
  return (
    <Card>
      <CardHeader title={title} description={description} action={
        <div className="relative flex items-center gap-1">
          <button onClick={() => setMenu(!menu)} aria-label="Choose visible stages" className="rounded p-1.5 text-neutral-500 hover:bg-muted"><Eye className="h-4 w-4" /></button>
          {canEdit && <Link href="/settings/pipelines" aria-label="Edit stages" className="rounded p-1.5 text-neutral-500 hover:bg-muted"><Settings2 className="h-4 w-4" /></Link>}
          <Popover open={menu} onClose={() => setMenu(false)} className="right-0 top-8 w-52">
            {data.map((x) => (
              <label key={x.stage} className="flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-sm hover:bg-muted">
                <input type="checkbox" className="accent-neutral-900" checked={!hidden.includes(x.stage)} onChange={() => setHidden((h) => (h.includes(x.stage) ? h.filter((y) => y !== x.stage) : [...h, x.stage]))} />{x.stage}
              </label>
            ))}
          </Popover>
        </div>
      } />
      <div className="h-60 px-2 pb-3 pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={shown} margin={{ left: -20, right: 8 }}>
            <CartesianGrid vertical={false} stroke="#eee" />
            <XAxis dataKey="stage" tick={axis} tickLine={false} axisLine={false} interval={0} />
            <YAxis tick={axis} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip cursor={{ fill: "#f5f5f5" }} />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} cursor="pointer" onClick={(x) => router.push(`/${base}?stage=${encodeURIComponent((x as unknown as { stage: string }).stage)}`)}>
              {shown.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function Pipelines({ d, canEdit }: { d: DashboardData; canEdit: boolean }) {
  return (
    <div className="space-y-4">
      <PipelineChart title="Companies Pipeline" description="A high-level view of the companies you are attempting to enter under contract" data={d.pipelines.companies} base="companies" canEdit={canEdit} />
      <PipelineChart title="Listings Pipeline" description="Track every listing from Listed through Sold" data={d.pipelines.listings} base="listings" canEdit={canEdit} />
      <PipelineChart title="Inquiries Pipeline" description="Follow buyers from the first stage through Sold" data={d.pipelines.inquiries} base="inquiries" canEdit={canEdit} />
    </div>
  );
}
