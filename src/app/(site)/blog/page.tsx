import { Container } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { listPosts } from "@/lib/site-queries";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata = { title: `Blog | ${brand.name}`, description: "Guides and playbooks for business brokers, buyers and sellers." };
const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const GRAD = ["from-[#c0c5ff] to-[#4922d8]", "from-[#cfe0ff] to-[#3b6df0]", "from-[#e3d9ff] to-[#7b3fe4]", "from-[#dce0ff] to-[#6d55e8]"];

async function Posts({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  await connection();
  const { category } = await searchParams;
  const { posts, categories } = await listPosts(category);
  const chip = (active: boolean) => cn("rounded-md px-3.5 py-1.5 text-sm font-medium", active ? "bg-accent text-white" : "text-neutral-800 hover:bg-[#eceeff]");
  return (
    <>
      <nav aria-label="Categories" className="flex flex-wrap gap-2">
        <Link href="/blog" className={chip(!category)} aria-current={!category ? "page" : undefined}>All</Link>
        {categories.map((c) => <Link key={c} href={`/blog?category=${encodeURIComponent(c)}`} className={chip(category === c)} aria-current={category === c ? "page" : undefined}>{c}</Link>)}
      </nav>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {posts.length === 0 && <p className="text-neutral-600">No posts yet.</p>}
        {posts.map((p, i) => (
          <article key={p.id} className="relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-shadow hover:shadow-md">
            <div aria-hidden className={`h-44 bg-gradient-to-br ${GRAD[i % GRAD.length]} p-5 text-sm font-semibold uppercase tracking-wider text-white/90`}>{p.category}</div>
            <div className="flex flex-1 flex-col p-5">
              <h2 className="text-lg font-semibold leading-snug"><Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0 hover:text-accent">{p.title}</Link></h2>
              <p className="mt-2 flex-1 text-sm text-neutral-600">{p.excerpt}</p>
              <div className="mt-4 flex items-center justify-between text-xs text-neutral-500"><time dateTime={p.publishedAt.toISOString()}>{fmt(p.publishedAt)}</time><span className="font-medium text-accent">Read</span></div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export default function BlogPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  return <Container className="max-w-4xl py-12"><h1 className="sr-only">Blog</h1><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-neutral-100" />}><Posts searchParams={searchParams} /></Suspense></Container>;
}
