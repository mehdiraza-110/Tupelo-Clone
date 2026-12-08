"use client";
import { useAppData } from "@/components/app/app-data";
import { useBrand } from "@/components/app/brand-scope";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, RadioGroup, Select, Switch, Textarea } from "@/components/ui/form";
import { saveListing } from "@/lib/actions/crm";
import type { ListingOptions } from "@/lib/queries";
import { CheckCircle2, ChevronRight, ExternalLink, Folder, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyData } from "./company-detail";

const MARKETPLACES = ["BizBen", "BizBuySell", "BusinessBroker.net", "DealStream"];
const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <Card className="p-6"><h3 className="text-base font-semibold">{title}</h3>{hint && <p className="mb-4 mt-0.5 text-sm text-muted-foreground">{hint}</p>}<div className={hint ? "" : "mt-4"}>{children}</div></Card>
);

export function ListingTab({ data, options, onSubmitted }: { data: CompanyData; options: ListingOptions; onSubmitted: () => void }) {
  const router = useRouter();
  const { stages } = useAppData();
  const brand = useBrand();
  const [pending, start] = useTransition();
  const { company, listing, items } = data;
  const folders = items.filter((i) => i.kind === "folder" && !i.parentId);
  const byType = (t: string) => options.campaigns.filter((c) => c.type === t);

  const [stage, setStage] = useState(company.listingStage ?? stages.listings[0] ?? "Listed");
  const [headline, setHeadline] = useState(listing.headline ?? "");
  const [description, setDescription] = useState(listing.description ?? "");
  const [tags, setTags] = useState<string[]>(listing.tags ?? []);
  const [mk, setMk] = useState<Record<string, { posted: boolean; url?: string; adNumber?: string }>>(listing.marketplaces ?? {});
  const [templateId, setTemplateId] = useState(listing.ndaTemplateId ?? "");
  const [formId, setFormId] = useState(listing.buyerProfileFormId ?? "");
  const [ndaCamp, setNdaCamp] = useState(listing.ndaCampaignId ?? "");
  const [noNdaCamp, setNoNdaCamp] = useState(listing.noNdaCampaignId ?? "");
  const [cimCamp, setCimCamp] = useState(listing.cimCampaignId ?? "");
  const [folderIds, setFolderIds] = useState<string[]>(listing.cimFolderIds ?? []);
  const [release, setRelease] = useState<"auto" | "manual">(listing.releaseMode ?? "manual");
  const [published, setPublished] = useState(listing.published ?? false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(false);

  const submit = () => start(async () => {
    const r = await saveListing(company.id, {
      stage, headline, description, tags, marketplaces: mk, ndaTemplateId: templateId || null, buyerProfileFormId: formId || null,
      ndaCampaignId: ndaCamp || null, noNdaCampaignId: noNdaCamp || null, cimCampaignId: cimCamp || null, cimFolderIds: folderIds, releaseMode: release, published,
    });
    if (!r.ok) { setError(r.error); window.scrollTo({ top: 0 }); return; }
    setError(""); setToast(true); router.refresh();
    setTimeout(() => { setToast(false); onSubmitted(); }, 900);
  });
  const setM = (name: string, patch: Partial<{ posted: boolean; url: string; adNumber: string }>) => setMk({ ...mk, [name]: { ...mk[name], posted: mk[name]?.posted ?? false, ...patch } });
  const sel = (v: string, set: (x: string) => void, list: { id: string; name: string }[], none = "None") => (
    <Select value={v} onChange={(e) => set(e.target.value)}><option value="">{none}</option>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-end justify-between">
        <div><h2 className="text-lg font-semibold">Listing Details</h2><p className="text-sm text-muted-foreground">Submitting saves these settings and activates the automations below.</p></div>
        <Button onClick={submit} disabled={pending}>{pending ? "Saving..." : "Submit Listing"}</Button>
      </div>
      {toast && <div role="status" className="fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm shadow-lg"><CheckCircle2 className="h-4 w-4 text-emerald-600" />Listing updated successfully</div>}
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</div>}

      <Section title="Listing basics" hint="This is what buyers see in marketplaces and emails. The headline fills {{listingHeadline}} in your campaigns.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Listing headline" className="sm:col-span-2"><Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Profitable HVAC business with recurring revenue" /></Field>
          <Field label="Stage"><Select value={stage} onChange={(e) => setStage(e.target.value)}>{stages.listings.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <div className="flex flex-wrap gap-x-5 gap-y-2 sm:col-span-2">
            {["Absentee owner", "Relocatable", "Home-based", "Established franchise"].map((t) => (
              <label key={t} className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={tags.includes(t)} onChange={(v) => setTags(v ? [...tags, t] : tags.filter((x) => x !== t))} label={t} />{t}</label>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Public marketplace" hint="Show this listing on your public marketplace page. Buyers see the headline, description, industry, location and financials, never the company name.">
        <label className="flex cursor-pointer items-start gap-3">
          <Switch checked={published} onChange={setPublished} label="Publish to the public marketplace" />
          <span className="text-sm"><b>{published ? "Published" : "Not published"}</b><br /><span className="text-muted-foreground">{published ? "Buyers can request details; they get the NDA flow set up below." : "Only you and your team can see this listing."}</span></span>
        </label>
      </Section>

      <Section title="Marketplaces" hint={`Tell ${brand.name} where your ad is posted so inquiry emails and leads are matched to this listing.`}>
        <div className="space-y-6">
          {MARKETPLACES.map((m) => (
            <div key={m} className="space-y-3">
              <div className="flex items-center gap-2.5 font-semibold"><span className="flex h-5 w-5 items-center justify-center rounded bg-neutral-100 text-[10px]">{m[0]}</span>{m}</div>
              <Field label={`Is this listing posted to ${m}?`}>
                <RadioGroup name={`mk-${m}`} value={mk[m]?.posted ? "yes" : "no"} onChange={(v) => setM(m, { posted: v === "yes" })} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
              </Field>
              {mk[m]?.posted && (
                <div className="space-y-3 border-l-2 pl-4">
                  <Field label={`${m} Listing URL`}><Input value={mk[m]?.url ?? ""} onChange={(e) => setM(m, { url: e.target.value })} placeholder="https://" /></Field>
                  <Field label={`${m} Ad #`} hint={`Required to link ${m} inquiry emails to this listing. Must match the ${m} Ad #, not your internal reference ID.`}>
                    <Input value={mk[m]?.adNumber ?? ""} onChange={(e) => setM(m, { adNumber: e.target.value.replace(/\D/g, "") })} placeholder="1234567 (should be 7 digits)" inputMode="numeric" />
                  </Field>
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Automations" hint="What happens when a buyer inquires on this listing.">
        <div className="space-y-6">
          <div className="space-y-3 rounded-lg border p-4">
            <div className="text-xs font-medium text-muted-foreground">NDA</div>
            <Field label="NDA template" hint="If empty, no NDA is requested and files can't be released automatically.">{sel(templateId, setTemplateId, options.templates)}</Field>
            <Field label="Buyer Profile" optional hint="Sent with the NDA. Sending a Buyer Profile is optional.">{sel(formId, setFormId, options.forms.filter((f) => f.type === "Buyer Profile"))}</Field>
            <Field label="Email campaign" hint="Sends the NDA link and reminds buyers who haven't signed yet.">{sel(ndaCamp, setNdaCamp, byType("Sign NDA"))}</Field>
            <Link href="/email-campaigns/automated" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">Edit campaigns<ExternalLink className="h-3 w-3" /></Link>
          </div>
          <div className="space-y-3 rounded-lg border p-4">
            <div className="text-xs font-medium text-muted-foreground">Optional</div>
            <h4 className="font-semibold">Inquiry Only (no NDA)</h4>
            <p className="text-sm text-neutral-600">Once the listing reaches <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs font-medium text-orange-700">LOI</span>, <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs font-medium text-orange-700">Escrow</span> or <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs font-medium text-orange-700">Purchase Agreement</span>, new buyers get this message instead of the NDA sequence.</p>
            <Field label="Email campaign" optional>{sel(noNdaCamp, setNoNdaCamp, byType("Inquiry No NDA"))}</Field>
          </div>
          <div className="space-y-4 rounded-lg border p-4">
            <div><h4 className="font-semibold">CIM / Unlock Files</h4><p className="text-sm text-neutral-600">Select files to share with buyers after they sign the NDA{formId ? " and complete the Buyer Profile" : ""}.</p></div>
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-sm font-medium">Data Room folders <Lock className="h-3 w-3" /></div>
              <div className="rounded-lg border">
                {folders.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">No folders yet. Create one in the Data Room tab.</p>}
                {folders.map((f) => (
                  <label key={f.id} className="flex cursor-pointer items-center gap-2.5 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-neutral-50">
                    <Checkbox checked={folderIds.includes(f.id)} onChange={(v) => setFolderIds(v ? [...folderIds, f.id] : folderIds.filter((x) => x !== f.id))} label={f.name} />
                    <ChevronRight className="h-3.5 w-3.5 text-neutral-400" /><Folder className="h-4 w-4 text-neutral-500" />{f.name}
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">Sharing a folder includes all current and future contents. Access expires after 14 days.</p>
            </div>
            <Field label="How would you like to release these files to the buyer?">
              <RadioGroup value={release} onChange={setRelease} options={[
                { value: "auto", label: "Automatically", hint: "Released as soon as the NDA (and Buyer Profile, if used) are done." },
                { value: "manual", label: "Manually", hint: "You approve each request from Unlock Requests." },
              ]} />
            </Field>
            <Field label="Email campaign" hint="Includes the Data Room link and follow-ups after files are released.">{sel(cimCamp, setCimCamp, byType("Unlock Files"))}</Field>
          </div>
        </div>
      </Section>
      <div className="flex justify-end pb-6"><Button onClick={submit} disabled={pending}>{pending ? "Saving..." : "Submit Listing"}</Button></div>
    </div>
  );
}
