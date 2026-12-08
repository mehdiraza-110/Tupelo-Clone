"use client";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { submitSalesLead } from "@/lib/actions/public-site";
import { useActionState } from "react";

export function SalesForm() {
  const [state, action, pending] = useActionState(submitSalesLead, undefined);
  if (state?.done) return <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center"><h2 className="text-lg font-semibold text-emerald-900">Thanks, we got it.</h2><p className="mt-1 text-sm text-emerald-800">Someone from our team will reach out shortly.</p></div>;
  return (
    <form action={action} className="relative space-y-4 rounded-2xl border border-[#dce0ff] bg-white p-6 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input name="name" required autoComplete="name" /></Field>
        <Field label="Work email"><Input type="email" name="email" required autoComplete="email" /></Field>
        <Field label="Company" optional><Input name="company" autoComplete="organization" /></Field>
        <Field label="Phone" optional><Input type="tel" name="phone" autoComplete="tel" /></Field>
      </div>
      <Field label="How can we help?" optional><Textarea name="message" rows={4} maxLength={3000} /></Field>
      {/* Honeypot: invisible to people and assistive tech; bots fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full justify-center bg-accent hover:bg-[#3a1bb0]">{pending ? "Sending..." : "Talk to Sales"}</Button>
    </form>
  );
}
