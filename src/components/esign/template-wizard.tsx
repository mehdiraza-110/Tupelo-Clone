"use client";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { ArrowLeft, FileUp, PenLine, Plus, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createTemplate } from "@/lib/actions/esign";
import { useRef, useState, useTransition } from "react";

type Box = { id: number; x: number; y: number; signer: string };
const signerColors = ["border-blue-500 bg-blue-50 text-blue-700", "border-emerald-500 bg-emerald-50 text-emerald-700", "border-orange-500 bg-orange-50 text-orange-700"];

export function TemplateWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [type, setType] = useState("Listing NDA");
  const [file, setFile] = useState<string>("");
  const [stored, setStored] = useState<{ key: string; fileName: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [signers, setSigners] = useState<string[]>(["Buyer"]);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [active, setActive] = useState("Buyer");
  const page = useRef<HTMLDivElement>(null);

  const drop = (e: React.MouseEvent) => {
    const r = page.current!.getBoundingClientRect();
    setBoxes([...boxes, { id: Date.now(), x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, signer: active }]);
  };
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true); setError(""); setStored(null); setFile(f.name);
    const fd = new FormData(); fd.set("kind", "template"); fd.set("file", f);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const j = await res.json().catch(() => ({}));
    setUploading(false);
    if (!res.ok) { setFile(""); return setError(j.error ?? "Upload failed"); }
    setStored(j);
  };
  const done = () => start(async () => {
    if (!stored) return;
    const r = await createTemplate({ name, type: type as "Listing NDA", signers, boxes: boxes.map((b) => ({ signer: b.signer, page: 1, x: b.x, y: b.y })), storageKey: stored.key, fileName: stored.fileName });
    if (!r.ok) return setError(r.error);
    router.push("/e-signatures");
  });

  return (
    <div className="min-h-full">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-3"><Link href="/e-signatures" aria-label="Back" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-base font-semibold">Add Template</h1></div>
        <ol className="flex items-center gap-2 text-xs text-muted-foreground">{["Setup", "Signers", "Place signatures"].map((s, i) => <li key={s} className={cn("flex items-center gap-1.5", step === i + 1 && "font-semibold text-foreground")}><span className={cn("flex h-5 w-5 items-center justify-center rounded-full border text-[10px]", step >= i + 1 && "border-neutral-900 bg-neutral-900 text-white")}>{i + 1}</span>{s}{i < 2 && <span className="mx-1 text-neutral-300">/</span>}</li>)}</ol>
        <div className="w-24" />
      </header>

      <div className="mx-auto max-w-2xl px-6 py-8">
        {step === 1 && (
          <div className="space-y-5">
            <Field label="Template name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Standard NDA" autoFocus /></Field>
            <Field label="Template type"><Select value={type} onChange={(e) => setType(e.target.value)}><option>Listing NDA</option><option>Listing Agreement</option><option>Other</option></Select></Field>
            <Field label="PDF document">
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center hover:bg-neutral-50">
                <FileUp className="h-6 w-6 text-neutral-400" />
                <span className="text-sm font-medium">{uploading ? "Uploading..." : file || "Select PDF Document"}</span><span className="text-xs text-muted-foreground">PDF up to 25 MB</span>
                <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
            </Field>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end"><Button disabled={!name.trim() || !stored || uploading} onClick={() => setStep(2)}>Next</Button></div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-5">
            <div><h2 className="text-lg font-semibold">Add signers</h2><p className="text-sm text-muted-foreground">Name the signer &quot;Buyer&quot;. If you also need to sign, add the Broker.</p></div>
            <div className="space-y-2">
              {signers.map((s, i) => (
                <div key={i} className="flex items-center gap-2"><User className="h-4 w-4 text-neutral-400" />
                  <Input value={s} onChange={(e) => setSigners(signers.map((x, k) => (k === i ? e.target.value : x)))} aria-label={`Signer ${i + 1}`} />
                  {signers.length > 1 && <button aria-label="Remove signer" onClick={() => { setSigners(signers.filter((_, k) => k !== i)); setActive(signers[0]); }} className="rounded p-2 text-neutral-500 hover:bg-muted"><Trash2 className="h-4 w-4" /></button>}
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => setSigners([...signers, signers.includes("Broker") ? `Signer ${signers.length + 1}` : "Broker"])}><Plus className="h-3.5 w-3.5" />Add Signer</Button>
            <div className="flex justify-between"><Button variant="outline" onClick={() => setStep(1)}>Back</Button><Button disabled={signers.some((s) => !s.trim())} onClick={() => { setActive(signers[0]); setStep(3); }}>Next</Button></div>
          </div>
        )}
      </div>

      {step === 3 && (
        <div className="grid gap-6 px-6 pb-10 lg:grid-cols-[220px_1fr]">
          <aside className="space-y-3 self-start rounded-xl border p-4">
            <h2 className="text-sm font-semibold">Signature boxes</h2>
            <p className="text-xs text-muted-foreground">Pick a signer, then click the document where they should sign.</p>
            {signers.map((s, i) => (
              <button key={s} onClick={() => setActive(s)} aria-pressed={active === s} className={cn("flex w-full items-center gap-2 rounded-md border px-3 py-2 text-sm", active === s ? signerColors[i % 3] : "hover:bg-muted")}><PenLine className="h-3.5 w-3.5" />{s}</button>
            ))}
            <div className="text-xs text-muted-foreground">{boxes.length} placed</div>
            {error && <p role="alert" className="text-xs text-danger">{error}</p>}
            <Button className="w-full justify-center" disabled={boxes.length === 0 || pending} onClick={done}>{pending ? "Saving..." : "Finish & Save"}</Button>
            <Button variant="outline" className="w-full justify-center" onClick={() => setStep(2)}>Back</Button>
          </aside>
          <div className="overflow-auto rounded-xl bg-neutral-100 p-6 scroll-thin">
            <div ref={page} onClick={drop} className="relative mx-auto aspect-[8.5/11] w-full max-w-[640px] cursor-crosshair rounded bg-white p-10 shadow">
              <div className="mb-6 text-center text-sm font-bold uppercase tracking-wide">{name || "Non-Disclosure Agreement"}</div>
              {Array.from({ length: 14 }, (_, i) => <div key={i} className="mb-3 h-2 rounded bg-neutral-200" style={{ width: `${70 + ((i * 17) % 30)}%` }} />)}
              {boxes.map((b) => {
                const idx = Math.max(0, signers.indexOf(b.signer));
                return (
                  <div key={b.id} style={{ left: `${b.x}%`, top: `${b.y}%` }} onClick={(e) => { e.stopPropagation(); setBoxes(boxes.filter((x) => x.id !== b.id)); }}
                    title="Click to remove" className={cn("absolute flex h-9 w-36 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 rounded border-2 border-dashed text-xs font-medium", signerColors[idx % 3])}><PenLine className="h-3 w-3" />{b.signer}</div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
