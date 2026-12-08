import { PageBody } from "@/components/app/page-header";
import { PostsTable } from "@/components/platform/posts-table";
import { requirePlatformAdmin } from "@/lib/auth";
import { listAllPosts } from "@/lib/queries";

export const metadata = { title: "Blog posts" };
export default async function Page() {
  await requirePlatformAdmin();
  return <PageBody><PostsTable rows={await listAllPosts()} /></PageBody>;
}

// Per-user live data: opt out of prerender validation (navigation streams behind loading.tsx).
export const instant = false;
