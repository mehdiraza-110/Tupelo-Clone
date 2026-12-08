"use client";
import { PageHeader } from "@/components/app/page-header";
import { FilterMenu, ListToolbar } from "@/components/lists/list-toolbar";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { getSentEmail } from "@/lib/actions/campaigns";
import { useState, useTransition } from "react";
import { typeTone } from "./campaign-list";

export type SentRow = { id: string; contact: string; email: string; sender: string; type: string; campaign: string; company: string; status: string; step: string; at: string; error: string };

export function SentEmails({ rows: all }: { rows: SentRow[] }) {
  const [q, setQ] = useState("");
  const [f, setF] = useState<string[]>([]);
  const [, start] = useTransition();
  const [view, setView] = useState<{ subject: string; to: string; html: string; error: string } | null>(null);
  const [viewError, setViewError] = useState("");
  const open = (id: string) => start(async () => { const r = await getSentEmail(id); if (r.ok) { setView(r.data as never); setViewError(""); } else setViewError(r.error); });
  const rows = all.filter((r) => `${r.contact} ${r.email}`.toLowerCase().includes(q.toLowerCase())).filter((r) => (f.length ? f.includes(r.type) || f.includes(r.status) : true));
  return (
    <>
      <PageHeader title="Sent Emails" />
      <ListToolbar search={q} onSearch={setQ} placeholder="Search by contact or email address" chips={f} onClear={() => setF([])}
        filters={<FilterMenu groups={[{ name: "Campaign type", options: Object.keys(typeTone) }, { name: "Status", options: ["Sent", "Bounced", "Failed"] }]} selected={f} onToggle={(v) => setF((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />} />
      <TableShell>
        <thead><tr><Th>Contact</Th><Th>Email</Th><Th>Sender</Th><Th>Type</Th><Th>Campaign</Th><Th>Company</Th><Th>Status</Th><Th sortable>Sent at</Th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={8} className="py-12 text-center text-muted-foreground">No emails sent yet.</Td></tr>}
          {rows.map((r) => (
            <Tr key={r.id} onClick={() => open(r.id)}>
              <Td className="whitespace-nowrap font-medium text-blue-600">{r.contact}</Td><Td className="max-w-48 truncate text-neutral-600" >{r.email}</Td><Td className="text-neutral-600">{r.sender}</Td>
              <Td><Badge tone={typeTone[r.type] ?? "gray"}>{r.type}</Badge></Td><Td className="text-blue-600">{r.campaign}</Td><Td className="whitespace-nowrap text-blue-600">{r.company}</Td>
              <Td><span className="flex items-center gap-1.5" title={r.error || undefined}><Badge tone={r.status === "Sent" ? "green" : "red"}>{r.status}</Badge><Badge>{r.step}</Badge></span></Td>
              <Td className="whitespace-nowrap text-neutral-600">{r.at}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />
      {viewError && <p role="alert" className="mt-2 text-sm text-danger">{viewError}</p>}
      <Modal open={!!view} onClose={() => setView(null)} title={view?.subject ?? ""} description={view ? `To ${view.to}` : undefined} className="max-w-2xl">
        {view?.error && <p className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-800">Delivery problem: {view.error}</p>}
        {/* Sandboxed: no scripts, no same-origin access, so stored email HTML can never run code in the app. */}
        {view && <iframe title="Email preview" sandbox="" srcDoc={view.html} className="h-96 w-full rounded border bg-white" />}
      </Modal>
    </>
  );
}
