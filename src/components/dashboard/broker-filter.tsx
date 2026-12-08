"use client";
import { Select } from "@/components/ui/form";
import { useRouter } from "next/navigation";

export function BrokerFilter({ team, value }: { team: { id: string; name: string }[]; value: string }) {
  const router = useRouter();
  return (
    <Select className="w-40 text-xs" value={value} aria-label="Broker filter" onChange={(e) => router.push(e.target.value ? `/dashboard?broker=${e.target.value}` : "/dashboard")}>
      <option value="">All Brokers</option>
      {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
    </Select>
  );
}
