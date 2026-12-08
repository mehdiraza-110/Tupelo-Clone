"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { Drawer, Modal } from "@/components/ui/overlay";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { saveSignature, savePipelineStages } from "@/lib/actions/crm";
import { importCompanies, importContacts, type ImportReport } from "@/lib/actions/data";
import { disconnectMailbox } from "@/lib/actions/mailbox";
import { addListItem, inviteMember, saveDataRoomSettings, saveWebsiteSettings, regenerateInboundKey, removeListItem, setMemberRole, setNotifyPref, updateOrg } from "@/lib/actions/settings";
import { NOTIFY_KEYS } from "@/lib/notify-keys";
import type { SettingsData } from "@/lib/queries";
import { ArrowDown, ArrowUp, Check, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, Upload } from "lucide-react";
import { useBrand } from "@/components/app/brand-scope";
import { BrandingPage } from "./branding-page";
import { PageTitle, SaveBar, SettingsCard } from "./primitives";

type Props = { slug: string; data: SettingsData; isAdmin: boolean; appUrl: string };
type R = { ok: boolean; error?: string };

/** Shared save plumbing: runs an action, shows Saved / the error, refreshes server data. */
function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const run = (fn: () => Promise<R>, after?: () => void) => start(async () => {
    const r = await fn();
    if (!r.ok) { setError(r.error ?? "Something went wrong"); setSaved(false); return; }
    setError(""); setSaved(true); after?.(); router.refresh(); setTimeout(() => setSaved(false), 2000);
  });
  return { pending, saved, error, run, setError };
}
const Err = ({ msg }: { msg: string }) => (msg ? <p role="alert" className="mt-2 text-sm text-danger">{msg}</p> : null);
const AdminOnly = () => <p className="rounded-lg border bg-neutral-50 px-4 py-3 text-sm text-muted-foreground">Only admins can change this.</p>;

function General({ data, isAdmin }: Props) {
  const s = useSave();
  const [f, setF] = useState({ name: data.org.name, timezone: data.org.timezone });
  const zones = ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix", "UTC"];
  return (<><PageTitle title="General" description="Your organization's basic details." />
    <SettingsCard title="Organization"><div className="grid gap-4 sm:grid-cols-2">
      <Field label="Organization name"><Input value={f.name} disabled={!isAdmin} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Time zone"><Select value={f.timezone} disabled={!isAdmin} onChange={(e) => setF({ ...f, timezone: e.target.value })}>{[...new Set([f.timezone, ...zones])].map((z) => <option key={z}>{z}</option>)}</Select></Field>
    </div>{isAdmin ? <><Err msg={s.error} /><SaveBar onSave={() => s.run(() => updateOrg(f))} saved={s.saved} /></> : <div className="mt-4"><AdminOnly /></div>}</SettingsCard></>);
}

function Members({ data, isAdmin }: Props) {
  const s = useSave();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", email: "", role: "user" as "admin" | "user" });
  const [temp, setTemp] = useState<{ email: string; pw: string } | null>(null);
  const invite = () => s.run(async () => { const r = await inviteMember(f); if (r.ok) setTemp({ email: f.email, pw: (r.data as { tempPassword: string }).tempPassword }); return r; }, () => { setOpen(false); setF({ name: "", email: "", role: "user" }); });
  return (<><PageTitle title="Members" description="Admins see everyone's deal flow. Users see their own." action={isAdmin && <Button onClick={() => { s.setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add member</Button>} />
    {temp && <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Account created for <b>{temp.email}</b>. One-time password: <code className="rounded bg-white px-1.5 py-0.5 font-mono">{temp.pw}</code>. Share it securely; it won&apos;t be shown again.</div>}
    <TableShell><thead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th></tr></thead><tbody>{data.members.map((m) => (
      <Tr key={m.id}><Td className="font-medium">{m.name}</Td><Td className="text-neutral-600">{m.email}</Td>
        <Td>{isAdmin ? <Select value={m.role} className="h-8 w-28 text-xs" aria-label={`Role for ${m.name}`} onChange={(e) => s.run(() => setMemberRole(m.id, e.target.value as "admin" | "user"))}><option value="admin">Admin</option><option value="user">User</option></Select> : <Badge tone={m.role === "admin" ? "purple" : "gray"}>{m.role === "admin" ? "Admin" : "User"}</Badge>}</Td></Tr>))}</tbody></TableShell>
    <Err msg={s.error} />
    <Modal open={open} onClose={() => setOpen(false)} title="Add member" description="Creates the account and gives you a one-time password to share." className="max-w-md" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={s.pending} onClick={invite}>Create account</Button></>}>
      <div className="space-y-4"><Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as "admin" | "user" })}><option value="user">User</option><option value="admin">Admin</option></Select></Field><Err msg={s.error} /></div></Modal></>);
}

function Emails({ data, isAdmin, appUrl }: Props) {
  const s = useSave();
  const [key, setKey] = useState(data.org.inboundKey);
  const [copied, setCopied] = useState(false);
  const brand = useBrand();
  const url = `${appUrl}/api/inbound/inquiry`;
  const curl = `curl -X POST ${url} \\\n  -H "x-api-key: ${key || "<key>"}" -H "content-type: application/json" \\\n  -d '{"marketplace":"BizBuySell","adNumber":"1234567","email":"buyer@example.com","firstName":"Sam"}'`;
  return (<><PageTitle title="Emails" description={`How inquiries reach ${brand.name}.`} />
    <SettingsCard title="Inbound lead webhook" description="Send marketplace leads here and the NDA automation starts. The Ad # is matched to the listing's marketplace Ad #.">
      {isAdmin ? (<div className="space-y-3">
        <Field label="Endpoint"><Input readOnly value={url} /></Field>
        <Field label="API key (send as x-api-key)"><div className="flex gap-2"><Input readOnly value={key} className="font-mono text-xs" /><Button variant="outline" onClick={() => { navigator.clipboard?.writeText(key); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}</Button></div></Field>
        <pre className="overflow-x-auto rounded-lg bg-neutral-900 p-3 text-xs text-neutral-100">{curl}</pre>
        <Button variant="outline" disabled={s.pending} onClick={() => { if (confirm("Generate a new key? The old one stops working immediately.")) s.run(async () => { const r = await regenerateInboundKey(); if (r.ok) setKey((r.data as { key: string }).key); return r; }); }}>Regenerate key</Button>
        <Err msg={s.error} /></div>) : <AdminOnly />}
    </SettingsCard>
    {isAdmin && (<SettingsCard title="Inbound lead emails" description="Forward your marketplace lead notifications (BizBuySell, BizBen, BusinessBroker.net, DealStream) to an inbound-email service that posts to the endpoint below. The buyer, listing Ad # and contact details are read from the email.">
      <Field label="Email webhook endpoint"><Input readOnly value={`${appUrl}/api/inbound/email`} /></Field>
      <p className="mt-2 text-xs text-muted-foreground">Authenticate with the same API key (x-api-key header, or ?key= if your service can&apos;t set headers). Accepts Postmark, Mailgun and SendGrid inbound formats.</p>
      <div className="mt-4"><div className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">Recent emails</div>
        {data.inboundLog.length === 0 ? <p className="text-sm text-muted-foreground">Nothing received yet.</p> : <ul className="divide-y rounded-lg border">{data.inboundLog.map((e) => <li key={e.id} className="flex items-start justify-between gap-3 px-3 py-2 text-sm"><div className="min-w-0"><div className="truncate font-medium">{e.subject || "(no subject)"}</div><div className="truncate text-xs text-muted-foreground">{e.from} · {e.at}{e.detail ? ` · ${e.detail}` : ""}</div></div><Badge tone={e.status === "created" ? "green" : e.status === "duplicate" ? "gray" : e.status === "ignored" ? "yellow" : "red"}>{e.status}</Badge></li>)}</ul>}</div>
    </SettingsCard>)}</>);
}

function StageEditor({ title, pipeline, initial }: { title: string; pipeline: "companies" | "listings" | "inquiries"; initial: string[] }) {
  const s = useSave();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initial.map((n) => ({ from: n as string | null, to: n })));
  const move = (i: number, d: number) => { const n = [...draft]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setDraft(n); };
  return (<>
    <SettingsCard title={title} description={`Manage the stages of the ${pipeline} pipeline.`} action={<Button variant="outline" size="sm" onClick={() => { setDraft(initial.map((n) => ({ from: n, to: n }))); s.setError(""); setOpen(true); }}>Edit stages</Button>}>
      <div className="flex flex-wrap gap-1.5">{initial.map((x) => <Badge key={x} tone="gray">{x}</Badge>)}</div></SettingsCard>
    <Modal open={open} onClose={() => setOpen(false)} title={`Edit ${title} stages`} description="Rename stages to match how you work. Renames update existing records." className="max-w-md"
      footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={s.pending} onClick={() => s.run(() => savePipelineStages({ pipeline, stages: draft }), () => setOpen(false))}>Save</Button></>}>
      <ul className="space-y-2">{draft.map((d, i) => (
        <li key={i} className="flex items-center gap-1.5"><GripVertical className="h-4 w-4 text-neutral-300" /><Input value={d.to} onChange={(e) => setDraft(draft.map((x, k) => (k === i ? { ...x, to: e.target.value } : x)))} aria-label={`Stage ${i + 1}`} />
          <button aria-label="Move up" onClick={() => move(i, -1)} className="rounded p-1.5 hover:bg-muted"><ArrowUp className="h-3.5 w-3.5" /></button><button aria-label="Move down" onClick={() => move(i, 1)} className="rounded p-1.5 hover:bg-muted"><ArrowDown className="h-3.5 w-3.5" /></button>
          <button aria-label="Delete stage" onClick={() => setDraft(draft.filter((_, k) => k !== i))} className="rounded p-1.5 text-danger hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button></li>))}</ul>
      <Button variant="outline" size="sm" className="mt-3" onClick={() => setDraft([...draft, { from: null, to: "New stage" }])}><Plus className="h-3.5 w-3.5" />Add stage</Button>
      <Err msg={s.error} /></Modal></>);
}
const Pipelines = ({ data, isAdmin }: Props) => (<><PageTitle title="Pipeline Options" description="Stage names show up on the dashboard, filters and the inquiry flow." />
  {!isAdmin && <AdminOnly />}
  {isAdmin && <><StageEditor key={data.stages.companies.join()} title="Companies Pipeline" pipeline="companies" initial={data.stages.companies} /><StageEditor key={data.stages.listings.join()} title="Listings Pipeline" pipeline="listings" initial={data.stages.listings} /><StageEditor key={data.stages.inquiries.join()} title="Inquiries Pipeline" pipeline="inquiries" initial={data.stages.inquiries} />
    <p className="text-xs text-muted-foreground">Listed, LOI, Escrow, Purchase Agreement and Sold drive dashboard totals and can&apos;t be renamed or removed.</p></>}</>);

type Item = { id: string; name: string; fieldType?: string };
function ListPage({ title, description, noun, kind, scope, items, typed, isAdmin }: { title: string; description: string; noun: string; kind: "customField" | "leadSource" | "contactType"; scope?: "contact" | "company"; items: Item[]; typed?: boolean; isAdmin: boolean }) {
  const s = useSave();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kindOf, setKindOf] = useState("Single-line Text");
  return (<><PageTitle title={title} description={description} action={isAdmin && <Button onClick={() => { s.setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add {noun}</Button>} />
    <TableShell><thead><tr><Th>{typed ? "Field name" : "Name"}</Th>{typed && <Th>Type</Th>}<Th className="w-12" /></tr></thead>
      <tbody>{items.length === 0 && <tr><Td colSpan={3} className="py-8 text-center text-muted-foreground">None yet.</Td></tr>}
        {items.map((r) => <Tr key={r.id}><Td className="font-medium">{r.name}</Td>{typed && <Td className="text-neutral-600">{r.fieldType}</Td>}<Td>{isAdmin && <button aria-label={`Delete ${r.name}`} disabled={s.pending} onClick={() => { if (confirm(`Delete "${r.name}"?`)) s.run(() => removeListItem(kind, r.id)); }} className="rounded p-1 text-neutral-500 hover:bg-muted"><Trash2 className="h-4 w-4" /></button>}</Td></Tr>)}</tbody></TableShell>
    <Err msg={s.error} />
    <Drawer open={open} onClose={() => setOpen(false)} title={`Create ${noun}`} footer={<Button className="w-full justify-center" disabled={s.pending} onClick={() => s.run(() => addListItem(kind, name, { scope, fieldType: kindOf }), () => { setOpen(false); setName(""); })}>Save</Button>}>
      <Field label={typed ? "Field Name" : "Name"}><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder={typed ? "Are you a dentist?" : ""} /></Field>
      {typed && <Field label="Field Type"><Select value={kindOf} onChange={(e) => setKindOf(e.target.value)}>{["Single-line Text", "Yes/No", "Select", "Currency", "Number", "Date"].map((t) => <option key={t}>{t}</option>)}</Select></Field>}
      <Err msg={s.error} /></Drawer></>);
}

function UserEmail({ data }: Props) {
  const s = useSave();
  const [sig, setSig] = useState(data.signature);
  return (<><PageTitle title="Email" description="Your email signature is added to every email sent for your listings." />
    <SettingsCard title="Email signature"><Textarea className="min-h-32" value={sig} onChange={(e) => setSig(e.target.value)} aria-label="Email signature" /><Err msg={s.error} /><SaveBar onSave={() => s.run(() => saveSignature(sig))} saved={s.saved} /></SettingsCard>
    <MailboxCard data={data} /></>);
}

const MAIL_ERRORS: Record<string, string> = {
  not_configured: "That provider isn't set up on this server yet.", denied: "Connection was cancelled.", state: "The sign-in expired. Try again.",
  no_email: "Couldn't read your email address from the provider.", no_refresh: "The provider didn't grant ongoing access. Remove the app in your account's connected apps, then try again.", exchange: "The provider rejected the connection. Try again.",
};
function MailboxCard({ data }: { data: SettingsData }) {
  const s = useSave();
  const sp = useSearchParams();
  const mb = data.mailbox;
  const err = sp.get("mailbox_error");
  const label = (p: string) => (p === "google" ? "Gmail" : "Microsoft 365 / Outlook");
  return (<SettingsCard title="Connected mailbox" description="Send campaign and follow-up emails from your own Gmail or Microsoft account, so they land in your Sent folder and replies reach you directly.">
    {sp.get("mailbox_connected") && !err && <p role="status" className="mb-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">Mailbox connected.</p>}
    {err && <p role="alert" className="mb-3 text-sm text-danger">{MAIL_ERRORS[err] ?? "Couldn't connect the mailbox."}</p>}
    {mb ? (<div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3">
        <div><div className="text-sm font-medium">{mb.email}</div><div className="text-xs text-muted-foreground">{label(mb.provider)}</div></div>
        {mb.status === "active" ? <Badge tone="green">Connected</Badge> : <Badge tone="red">Needs reconnecting</Badge>}
      </div>
      {mb.status === "error" && <p className="text-sm text-danger">Access was revoked or expired, so emails are going out through the system sender. Reconnect below.{mb.lastError ? ` (${mb.lastError})` : ""}</p>}
      {mb.status === "active" && !mb.canRead && <p className="text-xs text-muted-foreground">Reply detection is off for this connection. <a className="text-blue-600 underline" href={`/api/mailbox/${mb.provider}/start`}>Reconnect</a> and allow read access to stop follow-ups when a buyer replies.</p>}
      {mb.status === "active" && mb.lastError && <p className="text-xs text-muted-foreground">Last send problem (system sender used for that email): {mb.lastError}</p>}
      <div className="flex gap-2">
        {mb.status === "error" && <a href={`/api/mailbox/${mb.provider}/start`} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">Reconnect</a>}
        <Button variant="outline" disabled={s.pending} onClick={() => { if (confirm("Disconnect this mailbox? Emails will go out through the system sender again.")) s.run(() => disconnectMailbox()); }}>Disconnect</Button>
      </div>
    </div>) : (<div className="flex flex-wrap gap-2">
      {(["google", "microsoft"] as const).map((p) => data.mailProviders[p]
        ? <a key={p} href={`/api/mailbox/${p}/start`} className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted">Connect {label(p)}</a>
        : <span key={p} title="Not configured on this server" className="inline-flex h-9 cursor-not-allowed items-center rounded-md border px-3 text-sm text-muted-foreground opacity-60">Connect {label(p)} (not set up)</span>)}
    </div>)}
    <Err msg={s.error} />
    <p className="mt-3 text-xs text-muted-foreground">We use your mailbox to send, and to notice when a contact replies so their follow-ups stop. We only check whether a reply exists; we never read or store your email.</p>
  </SettingsCard>);
}

function Notifications({ data }: Props) {
  const s = useSave();
  const [prefs, setPrefs] = useState<Record<string, boolean>>(data.notifyPrefs);
  const toggle = (k: string, on: boolean) => { setPrefs((p) => ({ ...p, [k]: on })); s.run(() => setNotifyPref(k, on)); };
  return (<><PageTitle title="Notifications" description="Choose which emails we send you." />
    <SettingsCard title="Email notifications"><ul className="divide-y">
      <li className="flex items-center justify-between py-3"><div><div className="text-sm font-medium">Task due reminders</div><div className="text-xs text-muted-foreground">Email at 8:00 AM ET on the due date, and at the time set. Always on.</div></div><Switch checked onChange={() => {}} label="Task due reminders" disabled /></li>
      {Object.entries(NOTIFY_KEYS).map(([k, v]) => <li key={k} className="flex items-center justify-between py-3"><div><div className="text-sm font-medium">{v.label}</div><div className="text-xs text-muted-foreground">{v.description}</div></div><Switch checked={prefs[k] !== false} onChange={(on) => toggle(k, on)} label={v.label} /></li>)}
    </ul><Err msg={s.error} /></SettingsCard></>);
}

const fmtBytes = (n: number) => (n < 1e6 ? `${Math.round(n / 1e3)} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`);
function Billing({ data, isAdmin }: Props) {
  const u = data.usage;
  if (!isAdmin || !u) return <><PageTitle title="Billing" /><AdminOnly /></>;
  const rows: [string, string][] = [["Team members", String(u.members)], ["Companies", String(u.companies)], ["Active listings", String(u.listings)], ["Contacts", String(u.contacts)], ["Emails sent (last 30 days)", String(u.emails30d)], ["Data room storage", fmtBytes(u.storageBytes)]];
  return (<><PageTitle title="Billing" description="Your plan and usage." />
    <SettingsCard title="Plan"><p className="text-sm">No paid plan is attached to this workspace. Payment collection isn&apos;t connected, so nothing is being charged.</p></SettingsCard>
    <SettingsCard title="Usage"><dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">{rows.map(([k, v]) => <div key={k} className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 text-xl font-semibold">{v}</dd></div>)}</dl></SettingsCard></>);
}

function Importer({ kind, title, columns, template, run }: { kind: string; title: string; columns: string; template: string; run: (csv: string) => Promise<{ ok: boolean; error?: string; data?: ImportReport }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [rep, setRep] = useState<ImportReport | null>(null);
  const onFile = (f: File | undefined) => {
    if (!f) return;
    setError(""); setRep(null);
    if (f.size > 2_000_000) { setError("That file is too large (2 MB max)."); return; }
    f.text().then((csv) => start(async () => {
      const r = await run(csv);
      if (!r.ok || !r.data) { setError(r.error ?? "Import failed"); return; }
      setRep(r.data); router.refresh();
    }));
  };
  return (<SettingsCard title={title} description={`Columns: ${columns}. Existing records are skipped, never overwritten.`}
    action={<a href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`} download={`${kind}-template.csv`} className="text-sm text-neutral-600 underline">Download template</a>}>
    <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Upload className="h-4 w-4" />{pending ? "Importing…" : "Choose CSV file"}
      <input type="file" accept=".csv,text/csv" className="sr-only" aria-label={`${title} CSV file`} disabled={pending} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
    <Err msg={error} />
    {rep && <div role="status" className="mt-3 text-sm"><p><b>{rep.created}</b> imported, <b>{rep.skipped}</b> skipped (already exist or duplicate rows){rep.errors.length ? `, ${rep.errors.length}+ rows with problems` : ""}.</p>
      {rep.errors.length > 0 && <ul className="mt-2 list-disc pl-5 text-danger">{rep.errors.map((e) => <li key={e}>{e}</li>)}</ul>}</div>}
  </SettingsCard>);
}
function Imports({ isAdmin }: Props) {
  if (!isAdmin) return <><PageTitle title="Imports" /><AdminOnly /></>;
  return (<><PageTitle title="Imports" description="Bring in existing records from a CSV file (up to 5,000 rows)." />
    <Importer kind="contacts" title="Import contacts" columns="First Name (required), Last Name, Email (required), Phone, Type" template={"First Name,Last Name,Email,Phone,Type\r\nJane,Doe,jane@example.com,555-0100,Buyer\r\n"} run={importContacts} />
    <Importer kind="companies" title="Import companies" columns="Name (required), City, Industry, Lead Source, Asking Price, Revenue, Cash Flow, EBITDA" template={"Name,City,Industry,Lead Source,Asking Price,Revenue,Cash Flow,EBITDA\r\nAcme Plumbing,Austin,Plumbing,Referral,1200000,2500000,450000,400000\r\n"} run={importCompanies} /></>);
}
function Downloads({ isAdmin }: Props) {
  if (!isAdmin) return <><PageTitle title="Downloads" /><AdminOnly /></>;
  const items = [["contacts", "Contacts", "Every contact with type and unsubscribe status."], ["companies", "Companies", "All companies and listings with financials and broker."], ["inquiries", "Inquiries", "Buyer inquiries with stage and NDA status."]];
  return (<><PageTitle title="Downloads" description="Export your data as CSV." />
    <SettingsCard title="CSV exports"><ul className="divide-y">{items.map(([k, n, d]) => <li key={k} className="flex items-center justify-between py-3"><div><div className="text-sm font-medium">{n}</div><div className="text-xs text-muted-foreground">{d}</div></div>
      <a href={`/api/export/${k}`} download className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Download className="h-4 w-4" />Download</a></li>)}</ul></SettingsCard></>);
}

function DataRoomSettings({ data, isAdmin }: Props) {
  const s = useSave();
  const [days, setDays] = useState(String(data.orgSettings.fileAccessDays));
  const [wm, setWm] = useState(data.orgSettings.watermark);
  return (<><PageTitle title="Data Room" description="Defaults for how buyers get your files." />
    {!isAdmin && <AdminOnly />}
    <SettingsCard title="Buyer access">
      <Field label="Access length (days)" hint="How long a buyer can open the data room after files are released. Applies to future releases."><Input type="number" min={1} max={365} className="w-32" value={days} disabled={!isAdmin} onChange={(e) => setDays(e.target.value)} /></Field>
      <div className="mt-4 flex items-center justify-between"><div><div className="text-sm font-medium">Watermark PDFs</div><div className="text-xs text-muted-foreground">Stamp each downloaded PDF with the buyer&apos;s name, email and the date.</div></div><Switch checked={wm} disabled={!isAdmin} onChange={setWm} label="Watermark PDFs" /></div>
      <Err msg={s.error} />{isAdmin && <SaveBar onSave={() => s.run(() => saveDataRoomSettings({ fileAccessDays: Number(days), watermark: wm }))} saved={s.saved} />}
    </SettingsCard></>);
}

function YourWebsite({ data, isAdmin, appUrl }: Props) {
  const s = useSave();
  const w = data.orgSettings.website;
  const [f, setF] = useState(w);
  const url = `${appUrl}/l/${data.orgSlug}`;
  return (<><PageTitle title="Your Website" description="A public page listing your published listings under your own branding." />
    {!isAdmin && <AdminOnly />}
    <SettingsCard title="Public listings page">
      <div className="flex items-center justify-between"><div><div className="text-sm font-medium">Publish my listings page</div><div className="text-xs text-muted-foreground">Shows listings you have marked &ldquo;Publish to the public marketplace&rdquo;. Never shows company names.</div></div><Switch checked={f.enabled} disabled={!isAdmin} onChange={(v) => setF({ ...f, enabled: v })} label="Publish listings page" /></div>
      {f.enabled && w.enabled && <p className="mt-3 text-sm">Live at <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 underline">{url}</a></p>}
      <div className="mt-4 space-y-3">
        <Field label="Headline" optional><Input value={f.headline} disabled={!isAdmin} onChange={(e) => setF({ ...f, headline: e.target.value })} placeholder="Businesses for sale" /></Field>
        <Field label="Intro" optional><Textarea value={f.intro} disabled={!isAdmin} onChange={(e) => setF({ ...f, intro: e.target.value })} /></Field>
        <Field label="Contact email" optional><Input type="email" value={f.contactEmail} disabled={!isAdmin} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} /></Field>
        <div className="flex items-center justify-between"><div className="text-sm font-medium">Show asking price, revenue and cash flow</div><Switch checked={f.showFinancials} disabled={!isAdmin} onChange={(v) => setF({ ...f, showFinancials: v })} label="Show financials" /></div>
      </div>
      <Err msg={s.error} />{isAdmin && <SaveBar onSave={() => s.run(() => saveWebsiteSettings(f))} saved={s.saved} />}
    </SettingsCard></>);
}

export function SettingsPage(p: Props) {
  const { slug, data, isAdmin } = p;
  switch (slug) {
    case "general": return <General {...p} />;
    case "branding": return <BrandingPage key={JSON.stringify(data.org.brand)} brand={data.org.brand} resolved={data.org.resolved} isAdmin={isAdmin} />;
    case "members": return <Members {...p} />;
    case "emails": return <Emails {...p} />;
    case "pipelines": return <Pipelines {...p} />;
    case "companies/custom-fields": return <ListPage title="Company Custom Fields" description="Extra fields on companies." noun="field" kind="customField" scope="company" typed isAdmin={isAdmin} items={data.customFields.filter((f) => f.scope === "company")} />;
    case "companies/lead-sources": return <ListPage title="Lead Sources" description="Where your company leads come from." noun="source" kind="leadSource" isAdmin={isAdmin} items={data.leadSources} />;
    case "contacts/custom-fields": return <ListPage title="Contact Custom Fields" description="Fields that can be used as Buyer Profile questions." noun="Custom Field" kind="customField" scope="contact" typed isAdmin={isAdmin} items={data.customFields.filter((f) => f.scope === "contact")} />;
    case "contacts/custom-contact-types": return <ListPage title="Custom Contact Types" description="Add contact types beyond Buyer, Seller and Referrer." noun="type" kind="contactType" isAdmin={isAdmin} items={data.contactTypes} />;
    case "user/email": return <UserEmail {...p} />;
    case "user/notifications": return <Notifications {...p} />;
    case "billing": return <Billing {...p} />;
    case "your-website": return <YourWebsite {...p} />;
    case "companies/data-room": return <DataRoomSettings {...p} />;
    case "imports": return <Imports {...p} />;
    case "downloads": return <Downloads {...p} />;
    default: return <PageTitle title="Not found" description="That settings page doesn't exist." />;
  }
}
