import { PublicShell } from "@/components/app/public-shell";
import { getBrandForForm } from "@/lib/queries";
import { getPublicForm } from "@/lib/public-forms";
import { connection } from "next/server";
import { Suspense } from "react";
import { PublicForm } from "./public-form";

export const metadata = { title: "Form", robots: { index: false } };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [form, brand] = await Promise.all([getPublicForm(id), getBrandForForm(id)]);
  return (
    <PublicShell brand={form ? brand : null}>
      {!form ? <p className="text-sm text-muted-foreground">This form isn&apos;t available.</p> : (<><h1 className="mb-6 text-xl font-semibold">{form.name}</h1><PublicForm id={form.id} questions={form.questions} /></>)}
    </PublicShell>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-neutral-50" />}><Content params={params} /></Suspense>;
}
