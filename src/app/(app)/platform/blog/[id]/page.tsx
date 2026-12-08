import { PageBody } from "@/components/app/page-header";
import { PostEditor } from "@/components/platform/post-editor";
import { requirePlatformAdmin } from "@/lib/auth";
import { getPostForEdit, postCategoriesAll } from "@/lib/queries";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export const metadata = { title: "Edit post" };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformAdmin();
  const { id } = await params;
  const categories = await postCategoriesAll();
  if (id === "new") return <PostEditor post={null} categories={categories} />;
  const post = await getPostForEdit(id);
  if (!post) notFound();
  return <PostEditor key={post.id} post={post} categories={categories} />;
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PageBody className="max-w-4xl"><Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}><Editor params={params} /></Suspense></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
