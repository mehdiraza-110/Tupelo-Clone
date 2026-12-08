"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, SearchInput } from "@/components/ui/form";
import { MenuItem, Modal, Popover } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { createCampaign, deleteCampaign, duplicateCampaign } from "@/lib/actions/campaigns";
import { cn } from "@/lib/utils";
import { FileText, ListChecks, Lock, MailQuestion, MoreHorizontal, PenLine, Plus, Building2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export const typeTone: Record<string, Tone> = {
  "Single Listing": "pink", "Multiple Listings": "purple", "Basic Text": "gray",
  "Sign NDA": "blue", "Unlock Files": "green", "Inquiry No NDA": "orange",
};

const marketingTypes = [
  { id: "Single Listing", icon: Building2, desc: "Announce a new listing to buyers or keep past inquirers informed when something changes." },
  { id: "Multiple Listings", icon: ListChecks, desc: "Showcase multiple listings in one email, perfect for sending a curated selection of opportunities." },
  { id: "Basic Text", icon: FileText, desc: "Create simple text-based emails with custom content for any purpose." },
];
const automatedTypes = [
  { id: "Sign NDA", icon: PenLine, desc: "Create a campaign that includes a sign listing NDA link." },
  { id: "Inquiry No NDA", icon: MailQuestion, desc: "Create a campaign used when a listing is under contract and should not include an NDA link." },
  { id: "Unlock Files", icon: Lock, desc: "Create a campaign used when unlocking files or CIM documents." },
];
const labelFor = (id: string) => (id === "Inquiry No NDA" ? "New Inquiry No NDA" : id === "Unlock Files" ? "Unlock Files / CIM" : id);

export type CampaignRow = { id: string; name: string; type: string; by: string; created: string; completed: number; paused: number; replied: number; bounced: number };

export function CampaignList({ kind, rows }: { kind: "marketing" | "automated"; rows: CampaignRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState("");
  const types = kind === "marketing" ? marketingTypes : automatedTypes;
  const go = (id: string) => router.push(`/email-campaigns/${id}`);

  const create = () => start(async () => {
    const r = await createCampaign({ name, type });
    if (!r.ok) return setError(r.error);
    setOpen(false); setName(""); setType(""); setError(""); go((r.data as { id: string }).id);
  });
  const act = (fn: () => Promise<unknown>) => start(async () => { await fn(); setMenu(null); router.refresh(); });

  return (
    <>
      <PageHeader title={kind === "marketing" ? "Marketing Campaigns" : "Automated Campaigns"}
        description={kind === "marketing" ? undefined : "Sequences that run on their own from your listing automations."}
        actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add Campaign</Button>} />
      {kind === "marketing" && (
        <div className="mb-4 flex gap-3 rounded-lg border bg-neutral-50 p-3.5 text-sm text-neutral-600">
          <MailQuestion className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
          <p>Each broker can send up to 400 emails over a rolling 24-hour period. If the limit is reached, sending will resume automatically once enough time has passed. Don&apos;t worry, CIM and NDA emails are not affected by this limit.</p>
        </div>
      )}
      <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by campaign name" className="mb-4 w-72" aria-label="Search by campaign name" />
      <TableShell>
        <thead><tr><Th sortable>Campaign name</Th><Th>Type</Th><Th>Created by</Th><Th sortable>Created</Th><Th>Completed</Th><Th>Paused</Th><Th>Replied</Th><Th>Bounced</Th><Th className="w-12">Actions</Th></tr></thead>
        <tbody>
          {rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())).map((r) => (
            <Tr key={r.id} onClick={() => go(r.id)}>
              <Td className="font-medium">{r.name}</Td>
              <Td><Badge tone={typeTone[r.type] ?? "gray"}>{r.type}</Badge></Td>
              <Td className="text-neutral-600">{r.by}</Td><Td className="text-neutral-600">{r.created}</Td>
              <Td>{r.completed}</Td><Td>{r.paused}</Td><Td>{r.replied}</Td><Td className={cn(r.bounced > 0 && "font-medium text-danger")}>{r.bounced}</Td>
              <Td>
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button aria-label={`Actions for ${r.name}`} onClick={() => setMenu(menu === r.id ? null : r.id)} className="rounded p-1 hover:bg-muted"><MoreHorizontal className="h-4 w-4" /></button>
                  <Popover open={menu === r.id} onClose={() => setMenu(null)} className="right-0 top-6 w-40">
                    <MenuItem onClick={() => go(r.id)}>Edit</MenuItem>
                    <MenuItem onClick={() => act(() => duplicateCampaign(r.id))}>Duplicate</MenuItem>
                    <MenuItem danger onClick={() => { if (confirm(`Delete "${r.name}"? Contacts currently in it will stop receiving emails.`)) act(() => deleteCampaign(r.id)); }}>Delete</MenuItem>
                  </Popover>
                </div>
              </Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={rows.length} />

      <Modal open={open} onClose={() => setOpen(false)} title="New Campaign" className="max-w-md"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={create} disabled={!name.trim() || !type || pending}>Create Campaign</Button></>}>
        <div className="space-y-4">
          <Field label="Campaign name (not shared publicly)"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
          <div role="radiogroup" aria-label="Campaign type" className="space-y-2">
            <p className="text-sm font-medium">What type of campaign are you looking to create?</p>
            {types.map((t) => (
              <button key={t.id} role="radio" aria-checked={type === t.id} onClick={() => setType(t.id)}
                className={cn("flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-neutral-50", type === t.id && "border-neutral-900 bg-neutral-50 ring-1 ring-neutral-900")}>
                <t.icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-600" />
                <span><span className="block text-sm font-medium">{labelFor(t.id)}</span><span className="block text-xs text-muted-foreground">{t.desc}</span></span>
              </button>
            ))}
          </div>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
