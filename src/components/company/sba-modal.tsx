"use client";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { DollarSign } from "lucide-react";

const steps = [
  ["Submit Financial Documents", "You provide financials - we handle the complex underwriting."],
  ["SBA Underwriting", "Our team analyzes the business using SBA lending criteria."],
  ["Lender Matching", "We find the perfect lender from our network for this listing."],
  ["Get Terms & SBA Badge", 'Receive potential deal terms and an "SBA Eligible" badge for your listing.'],
  ["Introduce Your Buyer", "When you find a buyer, simply connect them to us."],
  ["Get Your 1% Commission", "When the deal closes with one of our financing partners, you receive 1% of the loan amount."],
];

export function SbaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Do you want to prescreen for SBA financing?" description="Learn how to earn 1% commission through our SBA financing program." className="max-w-xl"
      footer={<><Button variant="ghost" onClick={onClose}>Do not ask again for this listing</Button><Button onClick={onClose}>Continue</Button></>}>
      <div className="mb-4 flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
        <DollarSign className="mt-0.5 h-4 w-4 text-emerald-700" />
        <div><div className="text-sm font-semibold text-emerald-800">1% Referral Fee</div><div className="text-sm text-emerald-700">Get paid 1% of the SBA loan amount when your buyer closes with one of our financing partners.</div></div>
      </div>
      <h3 className="mb-2 text-sm font-semibold">How it works:</h3>
      <ol className="space-y-2.5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-medium">{i + 1}</span><p className="text-sm"><b>{t}</b><br /><span className="text-neutral-600">{d}</span></p></li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted-foreground">Pre-qualification increases buyer interest and helps transactions close faster.</p>
    </Modal>
  );
}
