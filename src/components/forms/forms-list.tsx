"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchInput, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { createForm, deleteForm } from "@/lib/actions/forms";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const tone = { Contact: "pink", "Company Profile": "yellow", "Buyer Profile": "blue" } as const;

type Row = { id: string; name: string; type: string; status: string; created: string };

export function FormsList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<keyof typeof tone>("Buyer Profile");
  const [error, setError] = useState("");
  const create = () => start(async () => {
    const r = await createForm({ name, type });
    if (!r.ok) return setError(r.error);
    setOpen(false); setName(""); setError(""); router.push(`/forms/${(r.data as { id: string }).id}`);
  });
  const remove = (r: Row) => { if (confirm(`Delete "${r.name}" and its responses?`)) start(async () => { const x = await deleteForm(r.id); if (!x.ok) alert(x.error); router.refresh(); }); };
  return (
    <>
      <PageHeader title="Forms" actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add Form</Button>} />
      <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="mb-4 w-72" aria-label="Search by name" />
      <TableShell>
        <thead><tr><Th sortable>Name</Th><Th>Type</Th><Th sortable>Created</Th><Th>Status</Th><Th className="w-16">Actions</Th></tr></thead>
        <tbody>
          {rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => (
            <Tr key={r.id} onClick={() => router.push(`/forms/${r.id}`)}>
              <Td className="font-medium">{r.name}</Td><Td><Badge tone={tone[r.type as keyof typeof tone] ?? "gray"}>{r.type}</Badge></Td>
              <Td className="text-neutral-600">{r.created}</Td><Td><Badge tone={r.status === "Public" ? "orange" : "gray"}>{r.status}</Badge></Td><Td><button aria-label={`Delete ${r.name}`} onClick={(e) => { e.stopPropagation(); remove(r); }} className="rounded p-1 text-neutral-500 hover:bg-muted">Delete</button></Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />
      <Modal open={open} onClose={() => setOpen(false)} title="Add form" className="max-w-md" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={create} disabled={!name.trim() || pending}>Create form</Button></>}>
        <div className="space-y-4">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Buyer Questionnaire" autoFocus /></Field>
          <Field label="Type"><Select value={type} onChange={(e) => setType(e.target.value as keyof typeof tone)}>{Object.keys(tone).map((t) => <option key={t}>{t}</option>)}</Select></Field>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
