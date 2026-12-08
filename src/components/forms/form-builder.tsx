"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, SearchInput, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import { saveForm } from "@/lib/actions/forms";
import type { FormQuestion } from "@/db/schema";
import { cn } from "@/lib/utils";
import { ArrowLeft, Check, Copy, Plus, Share2, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type FormData = { id: string; name: string; type: string; status: "Public" | "Restricted"; questions: FormQuestion[] };
type Response = { id: string; who: string; at: string; answers: Record<string, unknown> };

const SYSTEM_FIELDS: [string, string][] = [
  ["First Name", "Single-line Text"], ["Last Name", "Single-line Text"], ["Email Address", "Email"], ["Phone Number", "Phone Number"],
  ["Desired Salary", "Currency"], ["Max Cash Flow", "Currency"], ["Max Revenue", "Currency"], ["Min Asking Price", "Currency"],
  ["Buyer Type", "Buyer Type"], ["Liquid Net Worth", "Currency"], ["Industries of Interest", "Single-line Text"],
];
const VIS = { all: "All buyer types", individual: "Individual", institutional: "Private Equity Group, Family Office, Strategic" } as const;

export function FormBuilder({ form, responses, customFields, shareUrl }: { form: FormData; responses: Response[]; customFields: { name: string; fieldType: string }[]; shareUrl: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"editor" | "responses">("editor");
  const [name, setName] = useState(form.name);
  const [status, setStatus] = useState(form.status);
  const [qs, setQs] = useState<FormQuestion[]>(form.questions);
  const [sel, setSel] = useState(qs[0]?.id ?? "");
  const [add, setAdd] = useState(false);
  const [cond, setCond] = useState(false);
  const [share, setShare] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [copied, setCopied] = useState(false);
  const dynamic = form.type === "Buyer Profile";
  const cur = qs.find((x) => x.id === sel);

  const change = (next: FormQuestion[]) => { setQs(next); setDirty(true); setSaved(false); };
  const mut = (id: string, p: Partial<FormQuestion>) => change(qs.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const addQ = (label: string, type: string, custom: boolean) => {
    if (qs.some((x) => x.label === label)) return;
    change([...qs, { id: label, label, source: custom ? `Custom field: ${label}` : `Contact: ${label}`, type, required: false, visibleTo: "all" }]);
    setSel(label); setAdd(false);
  };
  const save = () => start(async () => {
    const r = await saveForm(form.id, { name, status, questions: qs });
    if (!r.ok) return setError(r.error);
    setError(""); setDirty(false); setSaved(true); router.refresh(); setTimeout(() => setSaved(false), 2000);
  });
  const catalog = [
    { group: "Custom Fields", custom: true, items: customFields.map((c) => [c.name, c.fieldType] as [string, string]) },
    { group: "Standard Fields", custom: false, items: SYSTEM_FIELDS },
  ];

  return (
    <div className="min-h-full bg-neutral-50/50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-6 py-3">
        <div className="flex items-center gap-3">
          <Link href="/forms" aria-label="Back" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link>
          <input value={name} onChange={(e) => { setName(e.target.value); setDirty(true); }} aria-label="Form name" className="rounded px-1 text-base font-semibold hover:bg-muted focus:bg-muted focus:outline-none" />
          <Badge tone="blue">{form.type}</Badge>
        </div>
        <Tabs tabs={[{ id: "editor", label: "Editor" }, { id: "responses", label: `Responses (${responses.length})` }]} value={tab} onChange={setTab} className="border-b-0" />
        <div className="flex items-center gap-2">
          {error && <span role="alert" className="max-w-xs text-xs text-danger">{error}</span>}
          {dirty && !error && <span className="text-xs text-muted-foreground">Unsaved changes</span>}{saved && <span role="status" className="text-xs text-emerald-700">Saved</span>}
          <Button variant="outline" size="sm" onClick={() => setShare(true)}><Share2 className="h-3.5 w-3.5" />Share</Button>
          <Button size="sm" disabled={!dirty || pending} onClick={save}>{pending ? "Saving..." : "Save"}</Button>
        </div>
      </header>

      {tab === "responses" ? (
        <div className="mx-auto max-w-4xl p-8">
          {responses.length === 0 ? (
            <div className="rounded-xl border bg-white p-10 text-center text-sm text-muted-foreground"><Users className="mx-auto mb-2 h-5 w-5" />No responses yet.</div>
          ) : responses.map((r) => (
            <div key={r.id} className="mb-3 rounded-xl border bg-white p-4">
              <div className="mb-2 flex justify-between text-sm"><b>{r.who}</b><span className="text-muted-foreground">{r.at}</span></div>
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{Object.entries(r.answers).map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{String(v) || "-"}</dd></div>)}</dl>
            </div>
          ))}
        </div>
      ) : (
        <div className="mx-auto grid max-w-5xl gap-6 px-6 py-8 lg:grid-cols-[1fr_220px]">
          <div className="space-y-3">
            {qs.map((x) => (
              <div key={x.id} onClick={() => setSel(x.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setSel(x.id)}
                className={cn("cursor-pointer rounded-xl border bg-white p-4 transition-shadow", sel === x.id ? "border-blue-500 ring-2 ring-blue-100" : "hover:shadow-sm")}>
                <div className="text-sm font-medium">{x.label}{x.required && <span className="text-danger">*</span>}</div>
                <div className="mt-1 text-xs text-neutral-400">Response will save to {x.source}</div>
                {dynamic && (
                  <div className="mt-3 flex items-center justify-between rounded-md bg-neutral-100 px-3 py-1.5 text-xs text-neutral-600">
                    <span>Visible to: {VIS[x.visibleTo]}</span>
                    <button onClick={(e) => { e.stopPropagation(); setCond(true); }} aria-label="Edit visibility" className="text-neutral-500 hover:text-foreground">Edit</button>
                  </div>
                )}
              </div>
            ))}
            <div className="flex justify-center pt-2"><Button variant="outline" onClick={() => setAdd(true)}><Plus className="h-4 w-4" />Add Question</Button></div>
          </div>
          <aside className="space-y-3 self-start rounded-xl border bg-white p-4 text-sm lg:sticky lg:top-6">
            {cur ? (<>
              <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="font-medium">{cur.type}</span></div>
              <div className="flex items-center justify-between"><span>Required</span><Switch checked={cur.required} onChange={(v) => mut(cur.id, { required: v })} label="Required" /></div>
              {dynamic && <button onClick={() => setCond(true)} className="w-full rounded-md border px-3 py-1.5 text-left hover:bg-muted">Conditional questions</button>}
              <button onClick={() => setAdd(true)} className="w-full rounded-md px-1 py-1 text-left hover:bg-muted">Add question</button>
              <button onClick={() => { change(qs.filter((x) => x.id !== cur.id)); setSel(""); }} className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-danger hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" />Delete question</button>
            </>) : <p className="text-xs text-muted-foreground">Select a question to edit its settings.</p>}
          </aside>
        </div>
      )}

      <Modal open={add} onClose={() => setAdd(false)} title="Add question" description="Missing a question? Create a custom field in Settings > Contacts > Custom Fields first." className="max-w-md">
        <SearchInput value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search..." className="mb-3" aria-label="Search questions" />
        {catalog.map((g) => (
          <div key={g.group} className="mb-3">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{g.group}</div>
            {g.items.length === 0 && <p className="px-2 py-1 text-xs text-muted-foreground">None yet.</p>}
            {g.items.filter(([l]) => l.toLowerCase().includes(filter.toLowerCase())).map(([l, t]) => (
              <button key={l} onClick={() => addQ(l, t, g.custom)} disabled={qs.some((x) => x.label === l)} className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-muted disabled:opacity-40">
                <span className="text-sm">{l}</span><span className="text-xs text-muted-foreground">{t}</span>
              </button>
            ))}
          </div>
        ))}
      </Modal>

      <Modal open={cond} onClose={() => setCond(false)} title="Buyer Type Conditional Questions" description="Choose which questions each group of buyers is asked." className="max-w-lg" footer={<Button onClick={() => setCond(false)}>Done</Button>}>
        {([["individual", "Individual"], ["institutional", "Private Equity Group, Family Office, Strategic"]] as const).map(([k, label]) => (
          <div key={k} className="mb-4">
            <h3 className="mb-1.5 text-sm font-semibold">{label}</h3>
            {qs.map((x) => {
              const asked = x.visibleTo === "all" || x.visibleTo === k;
              return (
                <label key={x.id} className="flex items-center gap-2 py-0.5 text-sm">
                  <Checkbox checked={asked} label={x.label} onChange={(v) => {
                    // all -> only the other group; only this group -> all; (can't hide from both)
                    const other = k === "individual" ? "institutional" : "individual";
                    mut(x.id, { visibleTo: v ? (x.visibleTo === other ? "all" : x.visibleTo) : (x.visibleTo === "all" ? other : x.visibleTo) });
                  }} />{x.label}
                </label>
              );
            })}
          </div>
        ))}
      </Modal>

      <Modal open={share} onClose={() => setShare(false)} title="Share form" className="max-w-md" footer={<Button onClick={() => setShare(false)}>Done</Button>}>
        <div className="space-y-4">
          <Field label="Status"><div className="flex items-center gap-3 text-sm"><Switch checked={status === "Public"} onChange={(v) => { setStatus(v ? "Public" : "Restricted"); setDirty(true); }} label="Public" />{status === "Public" ? "Public: anyone with the link can respond" : "Restricted: not accepting responses"}</div></Field>
          {status === "Public" && (
            <Field label="Public link" hint="Save the form after changing the status.">
              <div className="flex gap-2"><Input readOnly value={shareUrl} /><Button variant="outline" onClick={() => { navigator.clipboard?.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button></div>
            </Field>
          )}
        </div>
      </Modal>
    </div>
  );
}
