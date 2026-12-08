"use client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { TableShell, Td, Th, Tr } from "@/components/ui/table";
import { createFolder } from "@/lib/actions/crm";
import { ArrowLeft, ChevronRight, File, Folder, FolderPlus, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

type Item = { id: string; name: string; kind: "folder" | "file"; parentId: string | null; size: number; updated: string };

export function DataRoomTab({ companyId, items }: { companyId: string; items: Item[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [folder, setFolder] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [upMsg, setUpMsg] = useState("");
  const current = items.find((i) => i.id === folder);
  const shown = items.filter((i) => (folder ? i.parentId === folder : i.parentId === null));
  const count = (id: string) => items.filter((i) => i.parentId === id).length;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true); setUpMsg("");
    const failures: string[] = [];
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.set("kind", "dataroom"); fd.set("companyId", companyId); fd.set("file", file);
      if (folder) fd.set("parentId", folder);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) failures.push(`${file.name}: ${(await res.json().catch(() => ({}))).error ?? "upload failed"}`);
    }
    setUploading(false); if (input.current) input.current.value = "";
    setUpMsg(failures.length ? failures.join(" | ") : "");
    router.refresh();
  };

  const create = () => start(async () => {
    const r = await createFolder(companyId, name);
    if (!r.ok) return setError(r.error);
    setName(""); setError(""); setOpen(false); router.refresh();
  });

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">{current && <button onClick={() => setFolder(null)} aria-label="Back to all folders" className="rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></button>}{current ? current.name : "Data Room"}</h2>
          <p className="text-sm text-muted-foreground">Confidential, organized document storage for this company.</p>
        </div>
        <div className="flex gap-2">
          <input ref={input} type="file" multiple className="sr-only" aria-label="Choose files to upload" onChange={(e) => upload(e.target.files)} />
          <Button variant="outline" disabled={uploading} onClick={() => input.current?.click()}><Upload className="h-4 w-4" />{uploading ? "Uploading..." : folder ? "Upload to folder" : "Upload files"}</Button>
          {!folder && <Button onClick={() => { setError(""); setOpen(true); }}><FolderPlus className="h-4 w-4" />New folder</Button>}
        </div>
      </div>
      {upMsg && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{upMsg}</p>}
      <TableShell>
        <thead><tr><Th sortable>Name</Th><Th>{folder ? "Size" : "Items"}</Th><Th sortable>Added</Th><Th className="w-10" /></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><Td colSpan={4} className="py-10 text-center text-muted-foreground">{folder ? "This folder is empty." : "No folders yet. Create one to get started."}</Td></tr>}
          {shown.map((f) => (
            <Tr key={f.id} onClick={f.kind === "folder" ? () => setFolder(f.id) : undefined}>
              <Td><span className="flex items-center gap-2.5 font-medium">{f.kind === "folder" ? <Folder className="h-4 w-4 text-neutral-500" /> : <File className="h-4 w-4 text-neutral-500" />}{f.kind === "file" ? <a href={`/api/files/${f.id}`} className="text-blue-600 hover:underline">{f.name}</a> : f.name}</span></Td>
              <Td className="text-neutral-600">{f.kind === "folder" ? `${count(f.id)} ${count(f.id) === 1 ? "item" : "items"}` : `${(f.size / 1e6).toFixed(1)} MB`}</Td>
              <Td className="text-neutral-600">{f.updated}</Td>
              <Td>{f.kind === "folder" && <ChevronRight className="h-4 w-4 text-neutral-400" />}</Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Modal open={open} onClose={() => setOpen(false)} title="New folder" footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={create} disabled={pending}>Create</Button></>}>
        <Field label="Folder name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="CIM Folder" autoFocus /></Field>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </Modal>
    </>
  );
}
