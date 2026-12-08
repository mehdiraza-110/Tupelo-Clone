import { Container, CtaButton } from "@/components/site/parts";
import { PostBody } from "@/components/site/post-body";
import { brand } from "@/config/brand";
import { getPost } from "@/lib/site-queries";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await connection();
  const p = await getPost((await params).slug);
  return p ? { title: `${p.title} | ${brand.name}`, description: p.excerpt } : { title: `Blog | ${brand.name}` };
}

async function Article({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const p = await getPost((await params).slug);
  if (!p) notFound();
  return (
    <Container className="max-w-2xl py-12">
      <Link href="/blog" className="mb-6 inline-flex items-center gap-1.5 text-sm text-neutral-600 hover:text-accent"><ArrowLeft className="h-4 w-4" />All posts</Link>
      <p className="text-sm font-semibold text-accent">{p.category}</p>
      <h1 className="mt-1 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{p.title}</h1>
      <time dateTime={p.publishedAt.toISOString()} className="mt-2 block text-sm text-neutral-500">{p.publishedAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</time>
      <div className="mt-6"><PostBody text={p.body} /></div>
      <div className="mt-12 rounded-2xl bg-[#eceeff] p-6 text-center"><p className="font-semibold">Want this workflow in your brokerage?</p><CtaButton href="/sales" className="mt-3">Talk to Sales</CtaButton></div>
    </Container>
  );
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<div className="mx-auto my-12 h-96 max-w-2xl animate-pulse rounded-2xl bg-neutral-100" />}><Article params={params} /></Suspense>;
}
