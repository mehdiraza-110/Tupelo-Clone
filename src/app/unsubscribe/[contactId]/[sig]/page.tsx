import { PublicShell } from "@/components/app/public-shell";
import { Button } from "@/components/ui/button";
import { getBrandForContact } from "@/lib/queries";
import { verifyUnsub } from "@/lib/token";
import { connection } from "next/server";
import { Suspense } from "react";
import { confirmUnsubscribe } from "./actions";

export const metadata = { title: "Unsubscribe", robots: { index: false } };

async function Content({ params, searchParams }: { params: Promise<{ contactId: string; sig: string }>; searchParams: Promise<{ done?: string }> }) {
  await connection();
  const [{ contactId, sig }, { done }] = await Promise.all([params, searchParams]);
  const valid = verifyUnsub(contactId, sig);
  const brand = valid ? await getBrandForContact(contactId) : null;
  return (
    <PublicShell brand={brand} width="max-w-md">
      {!valid ? <p className="text-sm text-muted-foreground">This unsubscribe link isn&apos;t valid.</p>
        : done ? <p role="status" className="text-sm">You&apos;ve been unsubscribed and won&apos;t receive further emails from this sender.</p>
        : (
          // A button (POST) rather than acting on GET, so email link scanners can't unsubscribe people by prefetching.
          <form action={confirmUnsubscribe.bind(null, contactId, sig)} className="space-y-4">
            <p className="text-sm">Stop receiving emails from this sender?</p>
            <Button type="submit">Confirm unsubscribe</Button>
          </form>
        )}
    </PublicShell>
  );
}

export default function Page(props: { params: Promise<{ contactId: string; sig: string }>; searchParams: Promise<{ done?: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-neutral-50" />}><Content {...props} /></Suspense>;
}
