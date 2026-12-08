import { PublicShell } from "@/components/app/public-shell";
import { getSignPage } from "@/lib/engine";
import { getBrandForToken } from "@/lib/queries";
import { connection } from "next/server";
import { Suspense } from "react";
import { SignForm } from "./sign-form";

export const metadata = { title: "Sign NDA", robots: { index: false } };

async function Content({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const [page, brand] = await Promise.all([getSignPage(token), getBrandForToken(token)]);
  return (
    <PublicShell brand={brand}>
      {!page ? <p className="text-center text-sm text-muted-foreground">This link isn&apos;t valid or has expired. Reply to the email you received and we&apos;ll send a new one.</p> : (
        <>
          <h1 className="text-xl font-semibold">Confidential information request</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">Listing: {page.headline}</p>
          <SignForm token={token} {...page} questions={page.questions} />
        </>
      )}
    </PublicShell>
  );
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-neutral-50" />}><Content params={params} /></Suspense>;
}
