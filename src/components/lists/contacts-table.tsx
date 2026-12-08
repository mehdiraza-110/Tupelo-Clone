"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { createContact } from "@/lib/actions/crm";
import type { Contact } from "@/lib/mock-data";
import { Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FilterMenu, ListToolbar } from "./list-toolbar";

const tones: Tone[] = ["blue", "green", "purple", "pink", "yellow", "orange"];

export function ContactsTable({ rows: all, types }: { rows: Contact[]; types: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [add, setAdd] = useState(false);
  const [error, setError] = useState("");
  const blank = { firstName: "", lastName: "", email: "", phone: "", type: "Buyer" };
  const [f, setF] = useState(blank);
  const tone = (t: string): Tone => tones[Math.max(0, types.indexOf(t)) % tones.length];
  const rows = all.filter((c) => (sel.length ? sel.includes(c.type) : true)).filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));

  const save = () => start(async () => {
    const r = await createContact(f);
    if (!r.ok) return setError(r.error);
    setAdd(false); setF(blank); setError(""); router.refresh();
  });

  return (
    <>
      <PageHeader title="Contacts" actions={<><Link href="/settings/imports"><Button variant="outline"><Upload className="h-4 w-4" />Import</Button></Link><Button onClick={() => { setError(""); setAdd(true); }}><Plus className="h-4 w-4" />Add contact</Button></>} />
      <ListToolbar search={q} onSearch={setQ} placeholder="Search by name, email or phone" chips={sel} onClear={() => setSel([])}
        filters={<FilterMenu groups={[{ name: "Contact type", options: types }]} selected={sel} onToggle={(v) => setSel((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />} />
      <TableShell>
        <thead><tr><Th sortable>Name</Th><Th sortable>Email</Th><Th>Phone</Th><Th>Type</Th><Th>Company</Th><Th sortable>Created</Th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={6} className="py-12 text-center text-muted-foreground">No contacts match.</Td></tr>}
          {rows.map((c) => (
            <Tr key={c.id}>
              <Td className="font-medium">{c.name}</Td><Td className="text-neutral-600">{c.email || "-"}</Td><Td className="text-neutral-600">{c.phone}</Td>
              <Td><Badge tone={tone(c.type)}>{c.type}</Badge></Td><Td className="text-neutral-600">{c.company || "-"}</Td><Td className="text-neutral-600">{c.created}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />
      <Modal open={add} onClose={() => setAdd(false)} title="Add contact" footer={<><Button variant="outline" onClick={() => setAdd(false)}>Cancel</Button><Button onClick={save} disabled={pending}>Save</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name"><Input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} autoFocus /></Field>
          <Field label="Last name" optional><Input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field>
          <Field label="Email" className="sm:col-span-2"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Phone" optional><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{types.map((t) => <option key={t}>{t}</option>)}</Select></Field>
          {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
