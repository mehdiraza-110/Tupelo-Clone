"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { addContactsToCampaign, saveCampaign, sendTestEmail } from "@/lib/actions/campaigns";
import { ArrowDown, ArrowLeft, Clock, Paperclip, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AddContactsModal, type Audience } from "./add-contacts-modal";
import { typeTone } from "./campaign-list";
import { EmailPreview } from "./email-preview";
import { MergeInput } from "./merge-input";

type Step = { subject: string; title: string; body: string; delayDays: number };
export type EditorCampaign = {
  id: string; name: string; type: string; steps: Step[]; listingIds: string[]; includeUnsubscribe: boolean;
  enrolled: { id: string; name: string; email: string; status: string; step: string }[];
};

export function CampaignEditor({ campaign, audience }: { campaign: EditorCampaign; audience: Audience }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { id, type, name } = campaign;
  const kind = type.includes("Listing") ? "listings" : type === "Sign NDA" ? "nda" : type === "Unlock Files" ? "unlock" : "text";
  const multiple = type === "Multiple Listings";
  const automated = ["Sign NDA", "Unlock Files", "Inquiry No NDA"].includes(type);
  const listingPool = audience.listings;

  const [tab, setTab] = useState<"editor" | "contacts">("editor");
  const [steps, setSteps] = useState<Step[]>(campaign.steps.length ? campaign.steps : [{ subject: "", title: "", body: "", delayDays: 0 }]);
  const [listings, setListings] = useState<string[]>(campaign.listingIds);
  const [mode, setMode] = useState<"desktop" | "mobile">("desktop");
  const [unsub, setUnsub] = useState(campaign.includeUnsubscribe);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addError, setAddError] = useState("");
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testMsg, setTestMsg] = useState("");
  const [delayIdx, setDelayIdx] = useState<number | null>(null);
  const [enrolled, setEnrolled] = useState<string | null>(null);

  const upd = (i: number, p: Partial<Step>) => { setSteps(steps.map((s, k) => (k === i ? { ...s, ...p } : s))); setDirty(true); setSaved(false); };
  const persist = async () => saveCampaign(id, { steps, listingIds: listings, includeUnsubscribe: unsub });
  const save = () => start(async () => {
    const r = await persist();
    if (!r.ok) return setError(r.error);
    setError(""); setDirty(false); setSaved(true); router.refresh(); setTimeout(() => setSaved(false), 2500);
  });
  const enroll = (contactIds: string[], when: "now" | string) => start(async () => {
    if (dirty) { const r = await persist(); if (!r.ok) return setAddError(r.error); setDirty(false); }
    const r = await addContactsToCampaign(id, contactIds, when);
    if (!r.ok) return setAddError(r.error);
    const st = r.data as { enrolled: number; skippedUnsubscribed: number; skippedNoEmail: number; skippedDuplicate: number };
    const skipped = st.skippedUnsubscribed + st.skippedNoEmail + st.skippedDuplicate;
    setEnrolled(`${st.enrolled} contacts enrolled${when === "now" ? " and sending now" : ", scheduled"}.${skipped ? ` ${skipped} skipped (already enrolled, unsubscribed or no email).` : ""}`);
    setAddError(""); setAddOpen(false); setTab("contacts"); router.refresh();
  });
  const test = () => start(async () => {
    if (dirty) { const r = await persist(); if (!r.ok) return setTestMsg(r.error); setDirty(false); }
    const r = await sendTestEmail(id, testTo);
    setTestMsg(r.ok ? "Test email sent." : r.error);
  });
  const rows = campaign.enrolled;

  return (
    <div className="min-h-full">
      <header className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href={automated ? "/email-campaigns/automated" : "/email-campaigns/marketing"} aria-label="Back" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link>
          <h1 className="text-xl font-semibold tracking-tight">{name}</h1>
          <Badge tone={typeTone[type] ?? "gray"}>{type}</Badge>
          <span className="text-sm text-muted-foreground">Sends from the listing&apos;s broker</span>
        </div>
        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
          {saved && <span role="status" className="text-xs text-emerald-700">Saved</span>}
          {error && <span role="alert" className="max-w-xs text-xs text-danger">{error}</span>}
          {!automated && <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" />Add Contacts to Campaign</Button>}
          <Button variant="outline" onClick={() => setTestOpen(true)}>Send test email</Button>
          <Button onClick={save} disabled={!dirty || pending}>{pending ? "Saving..." : "Save changes"}</Button>
        </div>
      </header>
      <Tabs className="mt-4 px-6 lg:px-8" tabs={[{ id: "editor", label: "Editor" }, { id: "contacts", label: "Contacts" }]} value={tab} onChange={setTab} />

      {tab === "contacts" ? (
        <div className="px-6 py-6 lg:px-8">
          {enrolled && <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{enrolled}</div>}
          {rows.length === 0 ? (
            <div className="rounded-xl border bg-white p-10 text-center text-sm text-muted-foreground">No contacts enrolled yet.{!automated && <> Use <b>Add Contacts to Campaign</b> to start.</>}</div>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-white">
              <table className="w-full text-sm"><thead><tr className="bg-neutral-50 text-left text-[11px] uppercase tracking-wide text-neutral-500"><th className="px-4 py-2.5">Contact</th><th className="px-4 py-2.5">Email</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Progress</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.id} className="border-t"><td className="px-4 py-2.5 font-medium">{r.name}</td><td className="px-4 py-2.5 text-neutral-600">{r.email}</td><td className="px-4 py-2.5"><Badge tone={r.status === "bounced" ? "red" : r.status === "completed" ? "green" : r.status === "active" ? "blue" : "gray"}>{r.status}</Badge></td><td className="px-4 py-2.5 text-neutral-600">Step {r.step}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
      ) : (
        <div className="px-6 py-5 lg:px-8">
          <p className="mb-4 text-sm text-muted-foreground">Customize the emails in this campaign and click save when you are done.</p>
          {steps.map((s, i) => (
            <div key={i}>
              {i > 0 && (
                <div className="my-3 flex flex-col items-center">
                  <ArrowDown className="h-3.5 w-3.5 text-neutral-400" />
                  <button onClick={() => setDelayIdx(i)} className="my-1 inline-flex items-center gap-1.5 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-700">
                    <Clock className="h-3 w-3" />Send email in {s.delayDays} {s.delayDays === 1 ? "day" : "days"}<Pencil className="h-3 w-3" aria-label="Edit timing" />
                  </button>
                  <ArrowDown className="h-3.5 w-3.5 text-neutral-400" />
                </div>
              )}
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-4 rounded-xl border bg-white p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Email {i + 1}</h2>
                    {i > 0 && <button aria-label={`Delete email ${i + 1}`} onClick={() => { setSteps(steps.filter((_, k) => k !== i)); setDirty(true); }} className="rounded p-1 text-danger hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}
                  </div>
                  {i === 0 && kind === "listings" && (
                    <Field label="Listings" hint={listingPool.length ? "Select from your listings." : "No listings yet. Submit a listing first."}>
                      <div className="flex flex-wrap gap-1.5 rounded-md border p-2">
                        {listingPool.map((c) => {
                          const on = listings.includes(c.id);
                          return (
                            <button key={c.id} onClick={() => { setListings(on ? listings.filter((x) => x !== c.id) : multiple ? [...listings, c.id] : [c.id]); setDirty(true); }} aria-pressed={on}
                              className={`rounded-md border px-2 py-1 text-xs ${on ? "border-neutral-900 bg-neutral-900 text-white" : "bg-neutral-50 hover:bg-neutral-100"}`}>{c.name}</button>
                          );
                        })}
                      </div>
                    </Field>
                  )}
                  {i === 0 ? (
                    <Field label="Subject"><MergeInput label="Subject" value={s.subject} onChange={(v) => upd(i, { subject: v })} placeholder="Hello {{firstName}}" /></Field>
                  ) : (
                    <Field label="Subject"><p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">This email will send as a reply to the previous email in the campaign, so no subject line is needed.</p></Field>
                  )}
                  <Field label="Title"><Input value={s.title} onChange={(e) => upd(i, { title: e.target.value })} /></Field>
                  <Field label="Body"><MergeInput label="Body" multiline value={s.body} onChange={(v) => upd(i, { body: v })} placeholder="Write your email... Use {{firstName}} etc. to insert merge fields." /></Field>
                  <div>
                    <div className="text-sm font-medium">Attachment</div>
                    <Button variant="outline" size="sm" className="mt-1.5"><Paperclip className="h-3.5 w-3.5" />Add File</Button>
                    <div className="mt-1 text-xs text-muted-foreground">Max 3 MB</div>
                  </div>
                  <label className="flex items-center gap-2 text-xs"><Checkbox checked={unsub} onChange={(v) => { setUnsub(v); setDirty(true); }} label="Include unsubscribe link" />Include unsubscribe link at bottom of email (recommended)</label>
                </div>
                <EmailPreview mode={mode} setMode={setMode} kind={i > 0 ? "reply" : (kind as "listings")} subject={s.subject} title={s.title} body={s.body} listingIds={listings} pool={listingPool} first={i === 0} />
              </div>
            </div>
          ))}
          <div className="mt-5 flex justify-center">
            <Button variant="outline" onClick={() => { setSteps([...steps, { subject: "", title: "", body: "", delayDays: 3 }]); setDirty(true); }}><Plus className="h-4 w-4" />Add Follow-up Email</Button>
          </div>
          {automated && <p className="mt-3 text-center text-xs text-muted-foreground">Follow-ups keep sending until the buyer completes the required action (e.g. signing the NDA).</p>}
        </div>
      )}

      <AddContactsModal open={addOpen} onClose={() => setAddOpen(false)} audience={audience} onSubmit={enroll} error={addError} pending={pending} />
      <Modal open={testOpen} onClose={() => setTestOpen(false)} title="Send test email" description="Sends Email 1 with sample merge-field values." className="max-w-md"
        footer={<><Button variant="outline" onClick={() => setTestOpen(false)}>Close</Button><Button onClick={test} disabled={pending || !testTo}>Send test</Button></>}>
        <Field label="Send to"><Input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@brokerage.com" /></Field>
        {testMsg && <p role="status" className="mt-2 text-sm text-muted-foreground">{testMsg}</p>}
      </Modal>
      <Modal open={delayIdx !== null} onClose={() => setDelayIdx(null)} title="Email timing" className="max-w-sm"
        footer={<Button onClick={() => setDelayIdx(null)}>Done</Button>}>
        {delayIdx !== null && <Field label="Send this email after the previous one (days)"><Input type="number" min={1} value={steps[delayIdx].delayDays} onChange={(e) => upd(delayIdx, { delayDays: Math.max(1, Number(e.target.value) || 1) })} /></Field>}
      </Modal>
    </div>
  );
}
