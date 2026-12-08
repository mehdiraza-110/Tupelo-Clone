"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge, type Tone } from "@/components/ui/badge";
import { Select, Textarea } from "@/components/ui/form";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { deleteLead, updateLead } from "@/lib/actions/platform";
import { cn } from "@/lib/utils";
import { ChevronDown, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";

type Lead = { id: string; name: string; email: string; company: string; phone: string; message: string; source: string; status: "new" | "contacted" | "closed"; notes: string; at: string };
const tone: Record<Lead["status"], Tone> = { new: "blue", contacted: "yellow", closed: "gray" };
const FILTERS = ["all", "new", "contacted", "closed"] as const;

export function LeadsTable({ rows }: { rows: Lead[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const shown = rows.filter((r) => filter === "all" || r.status === filter);
  const count = (f: string) => (f === "all" ? rows.length : rows.filter((r) => r.status === f).length);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    const r = await fn(); setError(r.ok ? "" : r.error ?? "Failed"); router.refresh();
  });

  return (
    <>
      <PageHeader title="Sales leads" description="Requests from the Talk to Sales form on the marketing site." />
      <div role="tablist" aria-label="Filter by status" className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium capitalize", filter === f ? "border-neutral-900 bg-neutral-900 text-white" : "hover:bg-muted")}>{f} ({count(f)})</button>
        ))}
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
      <TableShell>
        <thead><tr><Th className="w-8" /><Th>Name</Th><Th>Company</Th><Th>Received</Th><Th>Status</Th><Th className="w-10" /></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><Td colSpan={6} className="py-12 text-center text-muted-foreground">{rows.length === 0 ? "No requests yet." : "Nothing with that status."}</Td></tr>}
          {shown.map((r) => (
            <Fragment key={r.id}>
              <Tr onClick={() => setOpen(open === r.id ? null : r.id)}>
                <Td><ChevronDown aria-hidden className={cn("h-4 w-4 text-neutral-400 transition-transform", open !== r.id && "-rotate-90")} /></Td>
                <Td><div className="font-medium">{r.name}</div><a href={`mailto:${r.email}`} onClick={(e) => e.stopPropagation()} className="text-xs text-blue-600 hover:underline">{r.email}</a></Td>
                <Td className="text-neutral-600">{r.company || "-"}</Td><Td className="whitespace-nowrap text-neutral-600">{r.at}</Td>
                <Td>
                  <div onClick={(e) => e.stopPropagation()}>
                  <Select value={r.status} disabled={pending} aria-label={`Status for ${r.name}`} className="h-8 w-32 text-xs" onChange={(e) => run(() => updateLead(r.id, { status: e.target.value as Lead["status"] }))}>
                    <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
                  </Select>
                  </div>
                </Td>
                <Td><Badge tone={tone[r.status]}>{r.status}</Badge></Td>
              </Tr>
              {open === r.id && (
                <tr className="bg-neutral-50/60"><td colSpan={6} className="space-y-3 px-6 py-4">
                  <div className="grid gap-2 text-sm sm:grid-cols-3"><div><span className="text-xs text-muted-foreground">Phone</span><br />{r.phone || "-"}</div><div><span className="text-xs text-muted-foreground">Source</span><br />{r.source}</div></div>
                  <div><div className="text-xs text-muted-foreground">Message</div><p className="mt-1 whitespace-pre-wrap text-sm">{r.message || "(none)"}</p></div>
                  <div>
                    <label htmlFor={`n-${r.id}`} className="text-xs text-muted-foreground">Internal notes</label>
                    <Textarea id={`n-${r.id}`} value={notes[r.id] ?? r.notes} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} onBlur={() => notes[r.id] !== undefined && notes[r.id] !== r.notes && run(() => updateLead(r.id, { notes: notes[r.id] }))} className="mt-1" placeholder="Saved when you click away" />
                  </div>
                  <button onClick={() => { if (confirm(`Delete the request from ${r.name}?`)) run(() => deleteLead(r.id)); }} className="inline-flex items-center gap-1.5 text-xs text-danger hover:underline"><Trash2 className="h-3.5 w-3.5" />Delete request</button>
                </td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </TableShell>
    </>
  );
}
