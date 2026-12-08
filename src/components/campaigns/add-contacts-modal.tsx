"use client";
import { FilterMenu } from "@/components/lists/list-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, RadioGroup, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { useState } from "react";

export type Audience = { contacts: { id: string; name: string; email: string; type: string; inquiredOn: string[] }[]; listings: { id: string; name: string; city: string }[] };

export function AddContactsModal({ open, onClose, audience, onSubmit, error, pending }: {
  open: boolean; onClose: () => void; audience: Audience; pending: boolean; error: string;
  onSubmit: (contactIds: string[], when: "now" | string) => void;
}) {
  const [step, setStep] = useState<"pick" | "send">("pick");
  const [sel, setSel] = useState<string[]>([]);
  const [listing, setListing] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState("");

  const rows = audience.contacts.filter((c) => (types.length ? types.includes(c.type) : true)).filter((c) => (listing ? c.inquiredOn.includes(listing) : true));
  const allOn = rows.length > 0 && rows.every((r) => sel.includes(r.id));
  const reset = () => { setStep("pick"); setSel([]); setListing(""); setTypes([]); setWhen("now"); setDate(""); onClose(); };
  const typeOptions = [...new Set(audience.contacts.map((c) => c.type))];

  return (
    <Modal open={open} onClose={reset} title="Add Contacts to Campaign" className="max-w-3xl"
      description="This list only includes contacts with email addresses who have not unsubscribed. Contacts already in the campaign are skipped."
      footer={step === "pick" ? (
        <><Button variant="outline" onClick={reset}>Cancel</Button><Button disabled={sel.length === 0} onClick={() => setStep("send")}>Continue with {sel.length} contacts</Button></>
      ) : (
        <><Button variant="outline" onClick={() => setStep("pick")}>Back</Button>
          <Button disabled={pending || (when === "later" && !date)} onClick={() => onSubmit(sel, when === "now" ? "now" : new Date(date).toISOString())}>{pending ? "Working..." : when === "now" ? "Send now" : "Schedule"}</Button></>
      )}>
      {step === "pick" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <FilterMenu label="Contact Type" groups={[{ name: "Contact Type", options: typeOptions }]} selected={types} onToggle={(v) => setTypes((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />
            <Select value={listing} onChange={(e) => setListing(e.target.value)} className="h-8 w-64 text-xs" aria-label="Listing inquired on">
              <option value="">Listing inquired on: any</option>{audience.listings.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
            </Select>
          </div>
          <div className="max-h-80 overflow-auto rounded-lg border scroll-thin">
            <table className="w-full text-sm">
              <thead className="sticky top-0"><tr className="bg-neutral-50 text-left text-[11px] uppercase tracking-wide text-neutral-500">
                <th className="w-10 px-3 py-2"><Checkbox checked={allOn} onChange={(v) => setSel(v ? rows.map((r) => r.id) : [])} label="Select all" /></th>
                <th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Type</th></tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted-foreground">No contacts match.</td></tr>}
                {rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="px-3 py-2"><Checkbox checked={sel.includes(r.id)} onChange={(v) => setSel(v ? [...sel, r.id] : sel.filter((x) => x !== r.id))} label={`Select ${r.name}`} /></td>
                    <td className="px-3 py-2 font-medium">{r.name}</td><td className="px-3 py-2 text-neutral-600">{r.email}</td><td className="px-3 py-2"><Badge tone="blue">{r.type}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">{rows.length} results</p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm">{sel.length} contacts will be enrolled. Do you want to send the campaign now or schedule it for later?</p>
          <RadioGroup value={when} onChange={setWhen} options={[{ value: "now", label: "Send now" }, { value: "later", label: "Schedule for later" }]} />
          {when === "later" && <Field label="Send on"><Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} /></Field>}
          <p className="text-xs text-muted-foreground">Marketing emails are limited to 400 per broker per rolling 24 hours. Extra emails wait and send automatically.</p>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
