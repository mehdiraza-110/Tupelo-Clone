"use client";
import { useAppData } from "@/components/app/app-data";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { assignContact, createCompany } from "@/lib/actions/crm";
import type { Company } from "@/lib/mock-data";
import { money } from "@/lib/utils";
import { Plus, UserPlus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { FilterMenu, ListToolbar } from "./list-toolbar";
import { StageBadge } from "./stage-badge";

type ContactOption = { id: string; name: string; email: string };

/** Shared by /companies and /listings. The stage filter comes from ?stage=A,B so dashboard cards deep-link here. */
export function CompaniesTable({ mode, rows: all, contacts }: { mode: "companies" | "listings"; rows: Company[]; contacts: ContactOption[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const { stages: stageLists } = useAppData();
  const [pending, start] = useTransition();
  const [stages, setStages] = useState<string[]>(sp.get("stage")?.split(",").filter(Boolean) ?? []);
  const [q, setQ] = useState("");
  const [assignFor, setAssignFor] = useState<string | null>(null);
  const [assign, setAssign] = useState({ contactId: "", role: "Main Contact" as "Main Contact" | "Referrer" });
  const [add, setAdd] = useState(false);
  const [nc, setNc] = useState({ name: "", stage: stageLists.companies[0] ?? "", industry: "" });
  const [error, setError] = useState("");

  const stageOf = (c: Company) => (mode === "listings" ? c.listingStage : c.stage);
  const options = mode === "listings" ? stageLists.listings : [...stageLists.companies, ...stageLists.listings.filter((s) => !stageLists.companies.includes(s))];
  const rows = all
    .filter((c) => (mode === "listings" ? !!c.listingStage : true))
    .filter((c) => (stages.length ? stages.includes(stageOf(c) ?? "") : true))
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  const toggle = (s: string) => setStages((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));

  const doAssign = () => start(async () => {
    if (!assignFor || !assign.contactId) return setError("Pick a contact.");
    const r = await assignContact(assignFor, assign.contactId, assign.role);
    if (!r.ok) return setError(r.error);
    setAssignFor(null); setError(""); router.refresh();
  });
  const doCreate = () => start(async () => {
    const r = await createCompany(nc);
    if (!r.ok) return setError(r.error);
    setAdd(false); setError(""); router.push(`/companies/${(r.data as { id: string }).id}`);
  });

  return (
    <>
      <PageHeader title={mode === "listings" ? "Listings" : "Companies"} actions={<Button onClick={() => { setError(""); setAdd(true); }}><Plus className="h-4 w-4" />{mode === "listings" ? "Add listing" : "Add company"}</Button>} />
      <ListToolbar search={q} onSearch={setQ} placeholder="Search by company name" chips={stages} onClear={() => setStages([])}
        filters={<FilterMenu groups={[{ name: "Stage", options }]} selected={stages} onToggle={toggle} />} />
      <TableShell>
        <thead><tr>
          <Th sortable>Company</Th><Th sortable>Stage</Th><Th>Location</Th><Th>Industry</Th>
          {mode === "listings" ? <><Th sortable>Asking price</Th><Th>Revenue</Th><Th>Cash flow</Th></> : <Th>Lead source</Th>}
          <Th>Contact</Th><Th>Broker</Th>
        </tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={9} className="py-12 text-center text-muted-foreground">{all.length === 0 ? "Nothing here yet." : "No results match these filters."}</Td></tr>}
          {rows.map((c) => (
            <Tr key={c.id} onClick={() => router.push(`/companies/${c.id}`)}>
              <Td className="font-medium">{c.name}</Td>
              <Td><StageBadge stage={stageOf(c) ?? c.stage} /></Td>
              <Td className="text-neutral-600">{c.city || "-"}</Td>
              <Td className="text-neutral-600">{c.industry || "-"}</Td>
              {mode === "listings" ? <><Td>{c.asking ? money(c.asking) : "-"}</Td><Td>{money(c.revenue)}</Td><Td>{money(c.cashFlow)}</Td></> : <Td className="text-neutral-600">{c.leadSource || "-"}</Td>}
              <Td>
                {c.contact ? <span className="text-blue-600">{c.contact.name}</span> : (
                  <button onClick={(e) => { e.stopPropagation(); setError(""); setAssign({ contactId: "", role: "Main Contact" }); setAssignFor(c.id); }} className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-foreground"><UserPlus className="h-3.5 w-3.5" />Assign Contact</button>
                )}
              </Td>
              <Td className="text-neutral-600">{c.broker}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />

      <Modal open={!!assignFor} onClose={() => setAssignFor(null)} title="Assign contact" description="The person must already be in your Contacts."
        footer={<><Button variant="outline" onClick={() => setAssignFor(null)}>Cancel</Button><Button onClick={doAssign} disabled={pending}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Contact"><Select value={assign.contactId} onChange={(e) => setAssign({ ...assign, contactId: e.target.value })}><option value="">Search for a name</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.email ? ` (${c.email})` : ""}</option>)}</Select></Field>
          <Field label="Role"><Select value={assign.role} onChange={(e) => setAssign({ ...assign, role: e.target.value as "Main Contact" | "Referrer" })}><option>Main Contact</option><option>Referrer</option></Select></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
      <Modal open={add} onClose={() => setAdd(false)} title={mode === "listings" ? "Add listing" : "Add company"}
        footer={<><Button variant="outline" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={doCreate} disabled={pending}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Company name"><Input value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="Actual business name" autoFocus /></Field>
          <Field label="Stage"><Select value={nc.stage} onChange={(e) => setNc({ ...nc, stage: e.target.value })}>{stageLists.companies.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Industry"><Input value={nc.industry} onChange={(e) => setNc({ ...nc, industry: e.target.value })} placeholder="e.g. HVAC Businesses" /></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
