import { FormBuilder } from "@/components/forms/form-builder";
import { requireUser } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { getForm } from "@/lib/queries";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Form builder" };

async function Builder({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const data = await getForm(user, id);
  if (!data) notFound();
  return <FormBuilder key={data.form.id} form={data.form} responses={data.responses} customFields={data.customFields} shareUrl={`${appUrl()}/f/${data.form.id}`} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div className="m-8 h-96 animate-pulse rounded-xl bg-muted" />}><Builder params={params} /></Suspense>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
