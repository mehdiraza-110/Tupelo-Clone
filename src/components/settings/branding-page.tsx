"use client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { removeLogo, saveBrand } from "@/lib/actions/settings";
import { brandStyle, readableOn, HEX, type ResolvedBrand } from "@/lib/brand";
import type { OrgBrand } from "@/db/schema";
import { ImageUp, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { PageTitle, SettingsCard } from "./primitives";

export function BrandingPage({ brand, resolved, isAdmin }: { brand: OrgBrand; resolved: ResolvedBrand; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({ name: resolved.name, tagline: resolved.tagline, primary: resolved.primary, accent: resolved.accent, markLetter: brand.markLetter ?? "", supportEmail: brand.supportEmail ?? "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  const logo = resolved.logoUrl ? <img src={resolved.logoUrl} alt="" className="mb-3 h-7 w-auto max-w-[180px] object-contain" /> : null;
  const valid = HEX.test(f.primary) && HEX.test(f.accent);
  const preview: ResolvedBrand = { ...resolved, name: f.name || resolved.name, primary: HEX.test(f.primary) ? f.primary : resolved.primary, primaryForeground: readableOn(HEX.test(f.primary) ? f.primary : resolved.primary), accent: HEX.test(f.accent) ? f.accent : resolved.accent, markLetter: (f.markLetter || f.name || "?").slice(0, 1).toLowerCase() };

  const save = () => start(async () => {
    const r = await saveBrand(f);
    setMsg(r.ok ? { ok: true, text: "Branding saved." } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  });
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true); setMsg(null);
    const fd = new FormData(); fd.set("kind", "logo"); fd.set("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    setUploading(false); if (input.current) input.current.value = "";
    setMsg(res.ok ? { ok: true, text: "Logo updated." } : { ok: false, text: (await res.json().catch(() => ({}))).error ?? "Upload failed" });
    if (res.ok) router.refresh();
  };
  const color = (k: "primary" | "accent", label: string) => (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={HEX.test(f[k]) ? f[k] : "#000000"} onChange={(e) => setF({ ...f, [k]: e.target.value })} disabled={!isAdmin} className="h-9 w-12 cursor-pointer rounded border bg-white p-1" />
        <Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} disabled={!isAdmin} className="font-mono" aria-label={`${label} hex`} />
      </div>
    </Field>
  );

  return (
    <>
      <PageTitle title="Branding" description="Your company name, logo and colors appear in the app, on buyer pages and in emails." />
      {!isAdmin && <p className="mb-4 rounded-lg border bg-neutral-50 px-4 py-3 text-sm text-muted-foreground">Only admins can change this.</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          <SettingsCard title="Identity">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} disabled={!isAdmin} /></Field>
              <Field label="Mark letter" hint="One character shown in the sidebar badge."><Input value={f.markLetter} maxLength={1} onChange={(e) => setF({ ...f, markLetter: e.target.value })} disabled={!isAdmin} placeholder={f.name.slice(0, 1)} /></Field>
              <Field label="Tagline" className="sm:col-span-2"><Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} disabled={!isAdmin} /></Field>
              <Field label="Support email" className="sm:col-span-2" optional><Input type="email" value={f.supportEmail} onChange={(e) => setF({ ...f, supportEmail: e.target.value })} disabled={!isAdmin} /></Field>
            </div>
          </SettingsCard>
          <SettingsCard title="Colors" description="Buttons, the sidebar badge and focus rings use the primary color. Text color is chosen automatically for contrast.">
            <div className="grid gap-4 sm:grid-cols-2">{color("primary", "Primary color")}{color("accent", "Accent color")}</div>
          </SettingsCard>
          <SettingsCard title="Logo" description="PNG, JPG or WebP, up to 1 MB. Shown on the login page, buyer pages and in emails. Without a logo, your company name is used.">
            <div className="flex items-center gap-3">
              <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Choose logo file" onChange={(e) => upload(e.target.files?.[0])} />
              <Button variant="outline" disabled={!isAdmin || uploading} onClick={() => input.current?.click()}><ImageUp className="h-4 w-4" />{uploading ? "Uploading..." : "Upload logo"}</Button>
              {brand.logoKey && <Button variant="ghost" disabled={!isAdmin || pending} onClick={() => start(async () => { await removeLogo(); router.refresh(); setMsg({ ok: true, text: "Logo removed." }); })}><Trash2 className="h-4 w-4" />Remove</Button>}
            </div>
          </SettingsCard>
          {isAdmin && (
            <div className="flex items-center justify-end gap-3">
              {msg && <span role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700" : "text-danger"}`}>{msg.text}</span>}
              <Button onClick={save} disabled={pending || !valid}>{pending ? "Saving..." : "Save branding"}</Button>
            </div>
          )}
        </div>
        <aside aria-label="Preview" className="self-start rounded-xl border bg-white p-4 lg:sticky lg:top-6">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">Preview</div>
          <div style={brandStyle(preview)} className="space-y-4">
            <div className="flex items-center gap-2"><span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-primary text-sm font-extrabold text-primary-foreground">{preview.markLetter}</span><span className="text-sm font-semibold">{preview.name}</span></div>
            <div className="rounded-lg border p-3">
              {logo ?? <div className="mb-3 text-lg font-extrabold">{preview.name}</div>}
              <button type="button" className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Sign NDA</button>
              <a className="ml-3 text-sm font-medium text-accent">Learn more</a>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
