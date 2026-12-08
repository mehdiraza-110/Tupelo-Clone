import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { Suspense } from "react";

/** Everything under /platform is for the platform operator only. Anyone else gets a plain 404 (it doesn't even confirm the area exists). */
async function Gate({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (!user.platformAdmin) notFound();
  return <>{children}</>;
}

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="m-8 h-64 animate-pulse rounded-xl bg-muted" />}><Gate>{children}</Gate></Suspense>;
}
