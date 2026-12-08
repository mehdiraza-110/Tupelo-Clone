"use client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { submitMarketplaceInquiry } from "@/lib/actions/public-site";
import { useActionState } from "react";

export function InquiryForm({ listingId }: { listingId: string }) {
  const [state, action, pending] = useActionState(submitMarketplaceInquiry.bind(null, listingId), undefined);
  if (state?.done) return <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><b>Check your email.</b> If this is a new request, we&apos;ve sent you an NDA to sign. It can take a minute to arrive.</div>;
  return (
    <form action={action} className="relative space-y-3">
      <div className="grid grid-cols-2 gap-3"><Field label="First name"><Input name="firstName" required autoComplete="given-name" /></Field><Field label="Last name" optional><Input name="lastName" autoComplete="family-name" /></Field></div>
      <Field label="Email"><Input type="email" name="email" required autoComplete="email" /></Field>
      <Field label="Phone" optional><Input type="tel" name="phone" autoComplete="tel" /></Field>
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full justify-center bg-accent hover:bg-[#3a1bb0]">{pending ? "Sending..." : "Request details"}</Button>
    </form>
  );
}
