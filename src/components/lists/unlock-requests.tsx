"use client";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { resolveUnlock } from "@/lib/actions/flow";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Row = { id: string; contact: string; email: string; company: string; files: string; requested: string };

export function UnlockRequests({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const resolve = (r: Row, approve: boolean) => start(async () => {
    const res = await resolveUnlock(r.id, approve);
    setMsg(res.ok ? { ok: true, text: approve ? `Released files to ${r.contact}. Their CIM follow-up sequence has started.` : `Denied ${r.contact}'s request.` } : { ok: false, text: res.error });
    router.refresh();
  });
  return (
    <>
      <PageHeader title="Unlock Requests" description="Buyers who signed the NDA and are waiting for manually released files." />
      {msg && <div role="status" className={`mb-4 rounded-lg border px-4 py-2.5 text-sm ${msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`}>{msg.text}</div>}
      <TableShell>
        <thead><tr><Th>Buyer</Th><Th>Email</Th><Th>Listing</Th><Th>Files</Th><Th>Requested</Th><Th className="w-48" /></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={6} className="py-12 text-center text-muted-foreground">Nothing waiting on you.</Td></tr>}
          {rows.map((r) => (
            <Tr key={r.id}>
              <Td className="font-medium">{r.contact}</Td><Td className="text-neutral-600">{r.email}</Td><Td>{r.company}</Td><Td className="text-neutral-600">{r.files}</Td><Td className="text-neutral-600">{r.requested}</Td>
              <Td><div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" disabled={pending} onClick={() => resolve(r, false)}><X className="h-3.5 w-3.5" />Deny</Button>
                <Button size="sm" disabled={pending} onClick={() => resolve(r, true)}><Check className="h-3.5 w-3.5" />Approve</Button>
              </div></Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
    </>
  );
}
