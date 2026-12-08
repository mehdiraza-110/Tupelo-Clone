"use client";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Row = { id: string; slug: string; title: string; category: string; draft: boolean; date: string; scheduled: boolean };

export function PostsTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Blog posts" description="Posts shown on the public blog." actions={<Link href="/platform/blog/new"><Button><Plus className="h-4 w-4" />New post</Button></Link>} />
      <TableShell>
        <thead><tr><Th>Title</Th><Th>Category</Th><Th>Status</Th><Th sortable>Date</Th><Th className="w-16" /></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><Td colSpan={5} className="py-12 text-center text-muted-foreground">No posts yet.</Td></tr>}
          {rows.map((r) => (
            <Tr key={r.id} onClick={() => router.push(`/platform/blog/${r.id}`)}>
              <Td className="font-medium">{r.title}</Td><Td className="text-neutral-600">{r.category}</Td>
              <Td><Badge tone={r.draft ? "gray" : r.scheduled ? "yellow" : "green"}>{r.draft ? "Draft" : r.scheduled ? "Scheduled" : "Published"}</Badge></Td>
              <Td className="whitespace-nowrap text-neutral-600">{r.date}</Td>
              <Td>{!r.draft && !r.scheduled && <a href={`/blog/${r.slug}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-xs text-blue-600 hover:underline">View</a>}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
    </>
  );
}
