"use client";
import { Button } from "@/components/ui/button";
import { Tabs } from "@/components/ui/tabs";
import type { getCompany, ListingOptions } from "@/lib/queries";
import { ArrowLeft, CircleHelp, Landmark } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CompanyTab } from "./company-tab";
import { DataRoomTab } from "./data-room-tab";
import { FinancialsTab } from "./financials-tab";
import { ListingTab } from "./listing-tab";
import { NotesTab } from "./notes-tab";
import { SbaModal } from "./sba-modal";

export type CompanyData = NonNullable<Awaited<ReturnType<typeof getCompany>>>;
export type ContactOption = { id: string; name: string; email: string };

const tabs = [
  { id: "company", label: "Company" }, { id: "financials", label: "Financials" }, { id: "data-room", label: "Data Room" },
  { id: "listing", label: "Listing" }, { id: "notes", label: "Notes" },
] as const;
type Tab = (typeof tabs)[number]["id"];

export function CompanyDetail({ data, options, contacts }: { data: CompanyData; options: ListingOptions; contacts: ContactOption[] }) {
  const [tab, setTab] = useState<Tab>("company");
  const [sba, setSba] = useState(false);
  const { company } = data;
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/companies" aria-label="Back to companies" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link>
          <h1 className="text-xl font-semibold tracking-tight">{company.name}</h1>
          <span title="Company names are never shown publicly. Use the real business name here."><CircleHelp className="h-4 w-4 text-neutral-400" /></span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setSba(true)}><Landmark className="h-4 w-4" />Prequalify for SBA Financing</Button>
      </div>
      <Tabs tabs={[...tabs]} value={tab} onChange={setTab} className="mb-6" />
      {tab === "company" && <CompanyTab data={data} contacts={contacts} />}
      {tab === "financials" && <FinancialsTab company={company} />}
      {tab === "data-room" && <DataRoomTab companyId={company.id} items={data.items} />}
      {tab === "listing" && <ListingTab data={data} options={options} onSubmitted={() => setSba(true)} />}
      {tab === "notes" && <NotesTab companyId={company.id} notes={data.notes} />}
      <SbaModal open={sba} onClose={() => setSba(false)} />
    </>
  );
}
