"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { setTemplateStatus } from "@/lib/actions/esign";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Data = { templates: { id: string; name: string; type: string; signers: string; created: string; status: string; hasPdf: boolean }[]; requests: { id: string; doc: string; signer: string; listing: string; status: string; at: string }[] };

export function EsignList({ data }: { data: Data }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const toggle = (id: string, to: "Active" | "Draft") => start(async () => { await setTemplateStatus(id, to); router.refresh(); });
  const [tab, setTab] = useState<"templates" | "requests">("templates");
  return (
    <>
      <PageHeader title="E-Signatures" description="Send NDAs and agreements for signing from anywhere." actions={<Link href="/e-signatures/new"><Button><Plus className="h-4 w-4" />Add Template</Button></Link>} />
      <Tabs tabs={[{ id: "templates", label: "Templates" }, { id: "requests", label: "Signature requests" }]} value={tab} onChange={setTab} className="mb-5" />
      {tab === "templates" ? (
        <TableShell>
          <thead><tr><Th sortable>Name</Th><Th>Template type</Th><Th>Signers</Th><Th sortable>Created</Th><Th>Status</Th></tr></thead>
          <tbody>{data.templates.length === 0 && <tr><Td colSpan={5} className="py-10 text-center text-muted-foreground">No templates yet. Add your NDA to get started.</Td></tr>}
          {data.templates.map((t) => (
            <Tr key={t.id}><Td className="font-medium">{t.name}</Td><Td><Badge tone="blue">{t.type}</Badge></Td><Td className="text-neutral-600">{t.signers}</Td><Td className="text-neutral-600">{t.created}</Td><Td><button disabled={pending} onClick={() => toggle(t.id, t.status === "Active" ? "Draft" : "Active")} title="Click to toggle" aria-label={`${t.name} is ${t.status}. Toggle`}><Badge tone={t.status === "Active" ? "green" : "gray"}>{t.status}</Badge></button></Td></Tr>
          ))}</tbody>
        </TableShell>
      ) : (
        <TableShell>
          <thead><tr><Th>Document</Th><Th>Signer</Th><Th>Listing</Th><Th>Status</Th><Th>Date</Th></tr></thead>
          <tbody>{data.requests.length === 0 && <tr><Td colSpan={5} className="py-10 text-center text-muted-foreground">No signature requests yet.</Td></tr>}
          {data.requests.map((r) => (
            <Tr key={r.id}><Td className="font-medium">{r.doc}</Td><Td className="text-blue-600">{r.signer}</Td><Td>{r.listing}</Td><Td><Badge tone={r.status === "Signed" ? "green" : "yellow"}>{r.status}</Badge></Td><Td className="text-neutral-600">{r.at}</Td></Tr>
          ))}</tbody>
        </TableShell>
      )}
    </>
  );
}
