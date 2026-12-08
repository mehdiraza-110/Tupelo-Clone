"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { createTenant, resetTenantAdminPassword, updateTenant } from "@/lib/actions/platform";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Tenant = { id: string; name: string; slug: string; domain: string; created: string; isPlatformOrg: boolean; members: number; listings: number; admins: { id: string; name: string; email: string }[] };
type Secret = { title: string; lines: [string, string][] };
const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const EMPTY = { name: "", slug: "", adminName: "", adminEmail: "", domain: "", primary: "", accent: "" };

export function TenantsPanel({ rows }: { rows: Tenant[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [secret, setSecret] = useState<Secret | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [slugTouched, setSlugTouched] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [edit, setEdit] = useState({ name: "", domain: "" });
  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v, ...(k === "name" && !slugTouched ? { slug: slugify(v) } : {}) }));

  const run = <T,>(fn: () => Promise<{ ok: boolean; error?: string; data?: T }>, then: (d: T) => void) => start(async () => {
    const r = await fn();
    if (!r.ok) { setError(r.error ?? "Failed"); return; }
    setError(""); then(r.data as T); router.refresh();
  });

  return (<>
    <PageHeader title="Clients" description="White-label organizations. Each has its own data, branding, and optional custom domain." actions={<Button onClick={() => { setForm(EMPTY); setSlugTouched(false); setError(""); setCreating(true); }}><Plus className="h-4 w-4" />New client</Button>} />
    {error && !creating && !editing && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
    {secret && (
      <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <b>{secret.title}</b> Copy these now; they are not shown again.
        <dl className="mt-2 space-y-1 font-mono text-xs">{secret.lines.map(([k, v]) => <div key={k}><dt className="inline text-amber-700">{k}: </dt><dd className="inline select-all font-semibold">{v}</dd></div>)}</dl>
        <button onClick={() => setSecret(null)} className="mt-2 text-xs underline">Dismiss</button>
      </div>
    )}
    <TableShell>
      <thead><tr><Th>Client</Th><Th>Domain</Th><Th>Members</Th><Th>Listings</Th><Th>Admins</Th><Th>Created</Th><Th className="w-20" /></tr></thead>
      <tbody>{rows.map((t) => (
        <Tr key={t.id}>
          <Td><div className="font-medium">{t.name} {t.isPlatformOrg && <Badge tone="purple">Your org</Badge>}</div><div className="text-xs text-muted-foreground">{t.slug}</div></Td>
          <Td className="text-neutral-600">{t.domain || "-"}</Td><Td>{t.members}</Td><Td>{t.listings}</Td>
          <Td>{t.admins.length === 0 ? <span className="text-muted-foreground">-</span> : t.admins.map((a) => (
            <div key={a.id} className="flex items-center gap-2 text-xs"><span>{a.email}</span>
              <button disabled={pending} className="text-blue-600 hover:underline" aria-label={`Reset password for ${a.email}`}
                onClick={() => { if (confirm(`Reset the password for ${a.email}? They will be signed out everywhere.`)) run(() => resetTenantAdminPassword(a.id), (d: { email: string; tempPassword: string }) => setSecret({ title: "Password reset.", lines: [["Admin", d.email], ["One-time password", d.tempPassword]] })); }}>Reset password</button></div>))}</Td>
          <Td className="whitespace-nowrap text-neutral-600">{t.created}</Td>
          <Td><button className="text-sm text-blue-600 hover:underline" aria-label={`Edit ${t.name}`} onClick={() => { setEditing(t); setEdit({ name: t.name, domain: t.domain }); setError(""); }}>Edit</button></Td>
        </Tr>))}</tbody>
    </TableShell>

    <Drawer open={creating} onClose={() => setCreating(false)} title="New client" footer={<Button className="w-full justify-center" disabled={pending}
      onClick={() => run(() => createTenant({ name: form.name, slug: form.slug, adminName: form.adminName, adminEmail: form.adminEmail, domain: form.domain, primary: form.primary, accent: form.accent }),
        (d: { adminEmail: string; tempPassword: string; inboundKey: string }) => { setCreating(false); setSecret({ title: "Client created.", lines: [["Admin", d.adminEmail], ["One-time password", d.tempPassword], ["Inbound webhook key", d.inboundKey]] }); })}>Create client</Button>}>
      <Field label="Company name"><Input value={form.name} onChange={(e) => set("name", e.target.value)} autoFocus /></Field>
      <Field label="Slug" hint="Lowercase letters, digits, dashes."><Input value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value); }} /></Field>
      <Field label="Admin name"><Input value={form.adminName} onChange={(e) => set("adminName", e.target.value)} /></Field>
      <Field label="Admin email"><Input type="email" value={form.adminEmail} onChange={(e) => set("adminEmail", e.target.value)} /></Field>
      <Field label="Custom domain" optional hint="e.g. crm.clientbrokerage.com. Point its DNS at this app."><Input value={form.domain} onChange={(e) => set("domain", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Primary color" optional><Input placeholder="#0b5fff" value={form.primary} onChange={(e) => set("primary", e.target.value)} /></Field>
        <Field label="Accent color" optional><Input placeholder="#ff7a00" value={form.accent} onChange={(e) => set("accent", e.target.value)} /></Field>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </Drawer>

    <Drawer open={!!editing} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? ""}`} footer={<Button className="w-full justify-center" disabled={pending}
      onClick={() => editing && run(() => updateTenant(editing.id, edit), () => setEditing(null))}>Save</Button>}>
      <Field label="Company name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
      <Field label="Custom domain" optional><Input value={edit.domain} onChange={(e) => setEdit({ ...edit, domain: e.target.value })} /></Field>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </Drawer>
  </>);
}
