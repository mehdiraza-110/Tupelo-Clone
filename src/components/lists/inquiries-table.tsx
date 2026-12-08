"use client";
import { useAppData } from "@/components/app/app-data";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { addInquiry } from "@/lib/actions/flow";
import type { Inquiry } from "@/lib/mock-data";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { FilterMenu, ListToolbar } from "./list-toolbar";
import { StageBadge } from "./stage-badge";

const SOURCES = ["Direct", "BizBuySell", "BusinessBroker.net", "DealStream", "BizBen", "Referral"];

export function InquiriesTable({ rows: all, listings }: { rows: Inquiry[]; listings: { id: string; name: string }[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const { stages: stageLists } = useAppData();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [stages, setStages] = useState<string[]>(sp.get("stage")?.split(",").filter(Boolean) ?? []);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const blank = { companyId: "", firstName: "", lastName: "", email: "", phone: "", source: "Direct" };
  const [f, setF] = useState(blank);
  const rows = all.filter((i) => (stages.length ? stages.includes(i.stage) : true)).filter((i) => `${i.contact} ${i.company}`.toLowerCase().includes(q.toLowerCase()));

  const submit = () => start(async () => {
    const r = await addInquiry(f);
    if (!r.ok) return setError(r.error);
    const path = (r.data as { path: string }).path;
    setNotice(path === "nda" ? "Inquiry added. The NDA email was sent and reminders are scheduled." : path === "no-nda" ? "Inquiry added. This listing is under contract, so the no-NDA message was sent." : "Inquiry added. No campaign is set on this listing, so nothing was emailed.");
    setOpen(false); setF(blank); setError(""); router.refresh();
  });

  return (
    <>
      <PageHeader title="Inquiries" actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add inquiry</Button>} />
      {notice && <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div>}
      <ListToolbar search={q} onSearch={setQ} placeholder="Search by contact or listing" chips={stages} onClear={() => setStages([])}
        filters={<FilterMenu groups={[{ name: "Stage", options: stageLists.inquiries }]} selected={stages} onToggle={(v) => setStages((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />} />
      <TableShell>
        <thead><tr><Th sortable>Contact</Th><Th>Listing</Th><Th>Source</Th><Th>Stage</Th><Th>NDA</Th><Th sortable>Inquired</Th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={6} className="py-12 text-center text-muted-foreground">No inquiries match.</Td></tr>}
          {rows.map((i) => (
            <Tr key={i.id}>
              <Td className="font-medium text-blue-600">{i.contact}</Td><Td>{i.company}</Td><Td className="text-neutral-600">{i.source}</Td>
              <Td><StageBadge stage={i.stage} /></Td><Td><Badge tone={i.ndaSigned ? "green" : "yellow"}>{i.ndaSigned ? "Signed" : "Pending"}</Badge>{i.signedPdf && <a href={`/api/inquiries/${i.id}/signed-nda`} className="ml-2 text-xs text-blue-600 hover:underline">PDF</a>}</Td><Td className="text-neutral-600">{i.date}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />

      <Modal open={open} onClose={() => setOpen(false)} title="Add inquiry" description="Adds the buyer to the listing and starts its automation, same as a marketplace lead."
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={submit} disabled={pending}>{pending ? "Adding..." : "Add inquiry"}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Listing" className="sm:col-span-2"><Select value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}><option value="">Select a listing</option>{listings.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
          <Field label="First name"><Input value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></Field>
          <Field label="Last name" optional><Input value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></Field>
          <Field label="Email" className="sm:col-span-2"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Phone" optional><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Source"><Select value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
