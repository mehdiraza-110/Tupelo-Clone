"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { submitForm } from "./actions";

type Q = { id: string; label: string; type: string; required: boolean };
const BUYER_TYPES = ["Individual", "Private Equity Group", "Family Office", "Strategic"];

export function PublicForm({ id, questions }: { id: string; questions: Q[] }) {
  const [state, action, pending] = useActionState(submitForm.bind(null, id), undefined);
  if (state?.done) return <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center text-emerald-900">Thank you. Your response was submitted.</p>;
  return (
    <form action={action} className="space-y-4">
      {questions.map((q) => {
        const name = `q:${q.label}`;
        return (
          <Field key={q.id} label={q.label + (q.required ? " *" : "")}>
            {q.type === "Buyer Type" ? <Select name={name} required={q.required} defaultValue=""><option value="">Select</option>{BUYER_TYPES.map((t) => <option key={t}>{t}</option>)}</Select>
              : q.type === "Yes/No" ? <Select name={name} required={q.required} defaultValue=""><option value="" disabled>Select</option><option>Yes</option><option>No</option></Select>
              : <Input name={name} required={q.required} type={q.type === "Email" ? "email" : q.type === "Phone Number" ? "tel" : "text"} />}
          </Field>
        );
      })}
      {/* Honeypot: hidden from people and assistive tech, bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full justify-center">{pending ? "Submitting..." : "Submit"}</Button>
    </form>
  );
}
