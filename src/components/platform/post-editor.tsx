"use client";
import { PostBody } from "@/components/site/post-body";
import { Button } from "@/components/ui/button";
import { Field, Input, Switch, Textarea } from "@/components/ui/form";
import { Tabs } from "@/components/ui/tabs";
import { deletePost, savePost } from "@/lib/actions/platform";
import { slugify } from "@/lib/slug";
import { ArrowLeft, ImagePlus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

type Post = { id: string; slug: string; title: string; category: string; excerpt: string; body: string; draft: boolean; publishedAt: string };
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function PostEditor({ post, categories }: { post: Post | null; categories: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState(() => post ?? { id: "", slug: "", title: "", category: categories[0] ?? "", excerpt: "", body: "", draft: true, publishedAt: nowLocal() });
  // For a new post the slug follows the title until the author edits it by hand.
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true); setMsg(null);
    const fd = new FormData(); fd.set("file", file); fd.set("kind", "blog-image");
    const res = await fetch("/api/upload", { method: "POST", body: fd }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { url?: string; error?: string } | null;
    setUploading(false);
    if (!res?.ok || !j?.url) { setMsg({ ok: false, text: j?.error ?? "Image upload failed." }); return; }
    const alt = file.name.replace(/\.[^.]+$/, "").replace(/[\[\]\n]/g, " ").slice(0, 80);
    const at = bodyRef.current?.selectionStart ?? f.body.length;
    const before = f.body.slice(0, at).replace(/\n*$/, ""), after = f.body.slice(at).replace(/^\n*/, "");
    setF({ ...f, body: `${before}${before ? "\n\n" : ""}![${alt}](${j.url})${after ? "\n\n" : "\n\n"}${after}` });
  };
  const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setMsg(null); };

  const save = () => start(async () => {
    const r = await savePost(post?.id ?? null, { title: f.title, slug: f.slug, category: f.category, excerpt: f.excerpt, body: f.body, draft: f.draft, publishedAt: f.publishedAt });
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setMsg({ ok: true, text: f.draft ? "Draft saved." : "Saved and live." });
    if (!post) router.replace(`/platform/blog/${(r.data as { id: string }).id}`); else router.refresh();
  });
  const remove = () => { if (post && confirm(`Delete "${post.title}"? This can't be undone.`)) start(async () => { await deletePost(post.id); router.push("/platform/blog"); router.refresh(); }); };

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Link href="/platform/blog" aria-label="Back to posts" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-xl font-semibold tracking-tight">{post ? "Edit post" : "New post"}</h1></div>
        <div className="flex items-center gap-3">
          {msg && <span role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700" : "text-danger"}`}>{msg.text}</span>}
          {post && <Button variant="ghost" onClick={remove} disabled={pending}><Trash2 className="h-4 w-4" />Delete</Button>}
          <Button onClick={save} disabled={pending || !f.title.trim()}>{pending ? "Saving..." : f.draft ? "Save draft" : "Publish"}</Button>
        </div>
      </div>

      <div className="space-y-4 rounded-xl border bg-white p-5">
        <Field label="Title"><Input value={f.title} onChange={(e) => set({ title: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })} autoFocus={!post} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="URL slug" hint={`/blog/${f.slug || "..."}`}><Input value={f.slug} onChange={(e) => { setSlugTouched(true); set({ slug: e.target.value }); }} className="font-mono text-xs" /></Field>
          <Field label="Category" hint="Pick an existing one or type a new one.">
            <Input list="post-cats" value={f.category} onChange={(e) => set({ category: e.target.value })} /><datalist id="post-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
        </div>
        <Field label="Excerpt" hint={`${f.excerpt.length}/400. Shown on the blog index and in search results.`}><Textarea value={f.excerpt} maxLength={400} onChange={(e) => set({ excerpt: e.target.value })} className="min-h-20" /></Field>

        <div>
          <Tabs tabs={[{ id: "write", label: "Write" }, { id: "preview", label: "Preview" }]} value={tab} onChange={setTab} className="mb-3" />
          {tab === "write" ? (
            <>
              <div className="mb-2"><label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted"><ImagePlus className="h-3.5 w-3.5" />{uploading ? "Uploading..." : "Insert image"}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Insert image" disabled={uploading} onChange={(e) => { void uploadImage(e.target.files?.[0]); e.target.value = ""; }} /></label></div>
              <Textarea ref={bodyRef} value={f.body} onChange={(e) => set({ body: e.target.value })} aria-label="Post body" className="min-h-[360px] font-mono text-xs leading-relaxed" placeholder={"## A heading\n\nA paragraph. Leave a blank line between paragraphs."} />
              <p className="mt-1.5 text-xs text-muted-foreground">Separate paragraphs with a blank line. Start a line with <code>## </code> for a heading. HTML isn&apos;t supported; anything you type is shown as plain text.</p>
            </>
          ) : (
            <article className="min-h-[360px] rounded-lg border bg-white p-6">
              <p className="text-sm font-semibold text-accent">{f.category || "Category"}</p>
              <h2 className="mt-1 text-3xl font-semibold tracking-tight">{f.title || "Untitled"}</h2>
              <div className="mt-4">{f.body.trim() ? <PostBody text={f.body} /> : <p className="text-sm text-muted-foreground">Nothing to preview yet.</p>}</div>
            </article>
          )}
        </div>

        <div className="grid items-end gap-4 border-t pt-4 sm:grid-cols-2">
          <Field label="Publish date" hint="A future date schedules the post."><Input type="datetime-local" value={f.publishedAt} onChange={(e) => set({ publishedAt: e.target.value })} /></Field>
          <label className="flex cursor-pointer items-center gap-3 pb-2"><Switch checked={!f.draft} onChange={(v) => set({ draft: !v })} label="Published" /><span className="text-sm"><b>{f.draft ? "Draft" : "Published"}</b><br /><span className="text-muted-foreground">{f.draft ? "Only visible here." : "Visible on the public blog."}</span></span></label>
        </div>
      </div>
    </>
  );
}
