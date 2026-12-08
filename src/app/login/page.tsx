import { PublicShell } from "@/components/app/public-shell";
import { getBrandForHost } from "@/lib/queries";
import { headers } from "next/headers";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

async function Card() {
  await connection();
  const brand = await getBrandForHost((await headers()).get("host"));
  return (
    <PublicShell brand={brand} width="max-w-sm">
      <h1 className="text-center text-lg font-semibold">Sign in{brand ? ` to ${brand.name}` : ""}</h1>
      <LoginForm />
      <p className="mt-4 text-center text-xs text-muted-foreground"><Link href="#" className="hover:underline">Forgot password?</Link></p>
    </PublicShell>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<main className="min-h-screen bg-neutral-50" />}><Card /></Suspense>;
}
