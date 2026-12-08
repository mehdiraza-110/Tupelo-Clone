"use client";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { submitSigning } from "./actions";

type Q = { id: string; label: string; type: string; required: boolean; visibleTo: "all" | "individual" | "institutional" };
type Props = { token: string; hasNdaPdf: boolean; ndaBody: string; ndaName: string; needsNda: boolean; ndaSigned: boolean; questions: Q[]; profileDone: boolean; buyerName: string };

const BUYER_TYPES = ["Individual", "Private Equity Group", "Family Office", "Strategic"];

export function SignForm(p: Props) {
  const [state, action, pending] = useActionState(submitSigning.bind(null, p.token), undefined);
  const [buyerType, setBuyerType] = useState("");
  const individual = buyerType === "Individual";
  const visible = (q: Q) => q.visibleTo === "all" || !buyerType || (q.visibleTo === "individual") === individual;

  if (state?.done) {
    return (
      <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <h2 className="text-lg font-semibold text-emerald-900">All set. Thank you.</h2>
        <p className="mt-1 text-sm text-emerald-800">Your broker has been notified. You&apos;ll get an email when the confidential files are ready.</p>
      </div>
    );
  }
  const inputFor = (q: Q) => {
    const name = `q:${q.label}`;
    if (q.type === "Buyer Type") return <Select name={name} required={q.required} value={buyerType} onChange={(e) => setBuyerType(e.target.value)}><option value="">Select</option>{BUYER_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>;
    if (q.type === "Yes/No") return <Select name={name} required={q.required} defaultValue=""><option value="" disabled>Select</option><option>Yes</option><option>No</option></Select>;
    return <Input name={name} required={q.required} type={q.type === "Email" ? "email" : q.type === "Phone Number" ? "tel" : "text"} defaultValue={q.type === "Email" ? undefined : undefined} />;
  };

  return (
    <form action={action} className="space-y-8">
      {p.needsNda && !p.ndaSigned && (
        <section aria-labelledby="nda-h" className="space-y-4">
          <h2 id="nda-h" className="text-lg font-semibold">{p.ndaName || "Non-Disclosure Agreement"}</h2>
          {p.hasNdaPdf
            ? <iframe title="NDA document" src={`/sign/${p.token}/nda`} className="h-96 w-full rounded-lg border" />
            : <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border bg-neutral-50 p-4 font-serif text-sm leading-relaxed">{p.ndaBody}</div>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="agree" className="mt-1 h-4 w-4 accent-neutral-900" required />I have read and agree to this agreement.</label>
          <Field label="Type your full legal name to sign"><Input name="signature" required minLength={2} autoComplete="name" placeholder={p.buyerName} /></Field>
        </section>
      )}
      {p.needsNda && p.ndaSigned && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">NDA already signed.</p>}
      {!p.profileDone && p.questions.length > 0 && (
        <section aria-labelledby="bp-h" className="space-y-4">
          <h2 id="bp-h" className="text-lg font-semibold">Buyer profile</h2>
          {p.questions.filter(visible).map((q) => <Field key={q.id} label={q.label + (q.required ? " *" : "")}>{inputFor(q)}</Field>)}
        </section>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full justify-center">{pending ? "Submitting..." : "Submit"}</Button>
    </form>
  );
}
