import { PublicShell } from "@/components/app/public-shell";
import { getDataRoom } from "@/lib/engine";
import { getBrandForToken } from "@/lib/queries";
import { File, Folder, Lock } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata = { title: "Data room", robots: { index: false } };

async function Body({ token }: { token: string }) {
  const dr = await getDataRoom(token);
  if (dr.state === "invalid") return <p className="text-sm text-muted-foreground">This link isn&apos;t valid.</p>;
  if (dr.state === "expired") return <p className="text-sm text-muted-foreground">Your access to these files has expired. Reply to your broker to request it again.</p>;
  if (dr.state === "locked") {
    return (
      <div className="text-center">
        <Lock className="mx-auto mb-2 h-6 w-6 text-neutral-400" />
        <h1 className="text-lg font-semibold">Files aren&apos;t available yet</h1>
        <p className="mt-1 text-sm text-muted-foreground">Complete the NDA and buyer profile for {dr.headline}, then your broker will release the files.</p>
      </div>
    );
  }
  return (
    <>
      <h1 className="text-xl font-semibold">{dr.headline}</h1>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">Confidential. Access expires {dr.expires.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.</p>
      {dr.folders.map((f) => (
        <section key={f.id} className="mb-4 rounded-lg border">
          <h2 className="flex items-center gap-2 border-b bg-neutral-50 px-4 py-2 text-sm font-semibold"><Folder className="h-4 w-4" />{f.name}</h2>
          <ul>{f.files.map((x) => <li key={x.id} className="flex items-center justify-between px-4 py-2 text-sm"><a href={`/dr/${token}/files/${x.id}`} className="flex items-center gap-2 text-blue-600 hover:underline"><File className="h-4 w-4 text-neutral-400" />{x.name}</a><span className="text-xs text-muted-foreground">{(x.size / 1e6).toFixed(1)} MB</span></li>)}
            {f.files.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">This folder is empty.</li>}</ul>
        </section>
      ))}
    </>
  );
}

async function Content({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const brand = await getBrandForToken(token);
  return <PublicShell brand={brand}><Body token={token} /></PublicShell>;
}

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-neutral-50" />}><Content params={params} /></Suspense>;
}
