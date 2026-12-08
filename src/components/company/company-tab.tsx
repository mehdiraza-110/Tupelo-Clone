"use client";
import { useAppData } from "@/components/app/app-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { TableShell, Td, Th } from "@/components/ui/table";
import { assignContact, updateCompany } from "@/lib/actions/crm";
import { Globe, MapPin, Phone, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { generateCim } from "@/lib/actions/cim";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyData, ContactOption } from "./company-detail";

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><div className="text-sm font-semibold">{label}</div><div className="mt-1 text-sm text-neutral-600">{children}</div></div>
);

export function CompanyTab({ data, contacts }: { data: CompanyData; contacts: ContactOption[] }) {
  const router = useRouter();
  const { stages } = useAppData();
  const [pending, start] = useTransition();
  const { company, brokerEmail, tasks } = data;
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState({ name: company.name, city: company.city, industry: company.industry, leadSource: company.leadSource });
  const [assign, setAssign] = useState(false);
  const [pick, setPick] = useState({ contactId: "", role: "Main Contact" as "Main Contact" | "Referrer" });
  const [error, setError] = useState("");
  const [cimBusy, setCimBusy] = useState(false);
  const [cimMsg, setCimMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const c = company.contact;
  const stageOptions = stages.companies.includes(company.stage) ? stages.companies : [company.stage, ...stages.companies];

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => {
    const r = await fn();
    if (!r.ok) return setError(r.error ?? "Something went wrong");
    setError(""); done?.(); router.refresh();
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <Card>
          <div className="space-y-5 p-5">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <h2 className="font-semibold">{company.name}</h2>
                <Select value={company.stage} disabled={pending} onChange={(e) => run(() => updateCompany(company.id, { stage: e.target.value }))} className="h-7 w-44 text-xs" aria-label="Stage">
                  {stageOptions.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </div>
              <Button variant="link" size="sm" onClick={() => { setError(""); setEdit(true); }}>Edit</Button>
            </div>
            <div className="space-y-1.5 text-sm text-neutral-600">
              <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-blue-600" /><span className="text-blue-600">{company.city || "-"}</span></div>
              <div className="flex items-center gap-2"><Globe className="h-3.5 w-3.5" />-</div>
              <div className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" />-</div>
            </div>
            <Row label="Lead Source">{company.leadSource || "-"}</Row>
            <Row label="Industries">{company.industry ? <Badge tone="blue">{company.industry}</Badge> : "-"}</Row>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between p-5">
         Staffing   <div className="space-y-1.5">
              <h3 className="font-semibold">Company Profile</h3>
              <p className="max-w-md text-sm text-neutral-600">Send the owner your Company Profile Form to collect key employees, products &amp; services, competition and more. Responses feed the CIM.</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Owners" description="List of all the owners of the company" />
          <div className="p-5">
            <TableShell>
              <thead><tr><Th>Contact</Th><Th>Role</Th><Th>Percentage</Th><Th>Weekly Hours</Th><Th>Salary</Th></tr></thead>
              <tbody><tr><Td colSpan={5} className="py-6 text-center text-muted-foreground">No results</Td></tr></tbody>
            </TableShell>
          </div>
        </Card>
      </div>

      <div className="space-y-5">
        <Card className="p-5">
          <h3 className="font-semibold">Broker</h3>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-400 text-[10px] font-bold text-white">{company.broker.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0"><div className="text-sm font-medium">{company.broker}</div><div className="truncate text-xs text-muted-foreground">{brokerEmail}</div></div>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold">Company Contacts</h3>
          {c ? (
            <div className="mt-4 flex flex-col items-center text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-medium text-emerald-700">{c.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
              <Link href="/contacts" className="mt-2 text-sm font-medium text-blue-600">{c.name}</Link>
              <div className="text-xs text-muted-foreground">{c.email}</div><div className="text-xs text-muted-foreground">{c.phone}</div>
              <Badge tone="green" className="mt-2">{c.role}</Badge>
            </div>
          ) : <p className="mt-3 text-sm text-muted-foreground">No contacts assigned yet.</p>}
          <Button variant="outline" size="sm" className="mt-4 w-full justify-center" onClick={() => { setError(""); setAssign(true); }}><Plus className="h-3.5 w-3.5" />{c ? "Change Contact" : "Assign Contact"}</Button>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold">CIM Builder</h3>
          <p className="mt-2 text-sm text-neutral-600">Generate a Confidential Information Memorandum from the company profile and financials.</p>
          <Button className="mt-4 w-full justify-center" disabled={pending} onClick={() => { setCimMsg(null); setCimBusy(true); void generateCim(company.id).then((r) => { setCimBusy(false); setCimMsg(r.ok ? { ok: true, text: `Saved to the Data Room: ${(r.data as { fileName: string }).fileName}` } : { ok: false, text: r.error ?? "Failed" }); if (r.ok) router.refresh(); }); }}><Sparkles className="h-4 w-4" />{cimBusy ? "Writing CIM..." : "Generate CIM"}</Button>
          {cimMsg && <p role={cimMsg.ok ? "status" : "alert"} className={`mt-2 text-xs ${cimMsg.ok ? "text-emerald-700" : "text-danger"}`}>{cimMsg.text}</p>}
          <p className="mt-2 text-xs text-muted-foreground">Creates a draft PDF in the Data Room from this company&apos;s profile, listing description and financials. The facts you entered (not your notes) are sent to an AI service. Review and edit before sharing.</p>
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold">Tasks</h3>
          {tasks.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No open tasks.</p>}
          {tasks.map((t) => <div key={t.id} className="mt-3"><Link href="/dashboard" className="text-sm font-medium text-blue-600">{t.title}</Link><div className="text-xs text-muted-foreground">{t.due || "No due date"}</div></div>)}
        </Card>
      </div>

      <Modal open={edit} onClose={() => setEdit(false)} title="Edit company" description="Use the actual business name. It is never shown publicly."
        footer={<><Button variant="outline" onClick={() => setEdit(false)}>Cancel</Button><Button disabled={pending} onClick={() => run(() => updateCompany(company.id, form), () => setEdit(false))}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Business name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          <Field label="Industry"><Input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} /></Field>
          <Field label="Lead source"><Input value={form.leadSource} onChange={(e) => setForm({ ...form, leadSource: e.target.value })} /></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
      <Modal open={assign} onClose={() => setAssign(false)} title="Assign contact" description="The person must already be in your Contacts."
        footer={<><Button variant="outline" onClick={() => setAssign(false)}>Cancel</Button><Button disabled={pending || !pick.contactId} onClick={() => run(() => assignContact(company.id, pick.contactId, pick.role), () => setAssign(false))}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Contact"><Select value={pick.contactId} onChange={(e) => setPick({ ...pick, contactId: e.target.value })}><option value="">Search for a name</option>{contacts.map((x) => <option key={x.id} value={x.id}>{x.name}{x.email ? ` (${x.email})` : ""}</option>)}</Select></Field>
          <Field label="Role"><Select value={pick.role} onChange={(e) => setPick({ ...pick, role: e.target.value as "Main Contact" | "Referrer" })}><option>Main Contact</option><option>Referrer</option></Select></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
    </div>
  );
}
