"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { updateFinancials } from "@/lib/actions/crm";
import type { Company } from "@/lib/mock-data";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function FinancialsTab({ company }: { company: Company }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({ asking: String(company.asking || ""), cashFlow: String(company.cashFlow || ""), ebitda: String(company.ebitda || ""), revenue: String(company.revenue || "") });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const field = (k: keyof typeof v, label: string) => (
    <Field label={label}><Input value={v[k]} inputMode="numeric" onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/[$,\s]/g, "") })} placeholder="0" /></Field>
  );
  const save = () => start(async () => {
    const r = await updateFinancials(company.id, { asking: v.asking || "0", cashFlow: v.cashFlow || "0", ebitda: v.ebitda || "0", revenue: v.revenue || "0" });
    setMsg(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  });
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold">Financial Details</h2>
      <p className="mb-5 text-sm text-muted-foreground">Provide the company&apos;s financial information. Asking price drives the dashboard totals.</p>
      <div className="grid gap-4 sm:grid-cols-2">{field("asking", "Asking Price")}{field("cashFlow", "Cash Flow")}{field("ebitda", "EBITDA")}{field("revenue", "Revenue")}</div>
      <div className="mt-6 flex items-center justify-end gap-3">
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-danger"}`}>{msg.text}</span>}
        <Button onClick={save} disabled={pending}>{pending ? "Saving..." : "Save financials"}</Button>
      </div>
    </Card>
  );
}
