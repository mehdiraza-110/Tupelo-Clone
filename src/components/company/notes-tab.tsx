"use client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form";
import { addNote } from "@/lib/actions/crm";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function NotesTab({ companyId, notes }: { companyId: string; notes: { id: string; text: string; by: string; at: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const add = () => start(async () => {
    const r = await addNote(companyId, text);
    if (!r.ok) return setError(r.error);
    setText(""); setError(""); router.refresh();
  });
  return (
    <div className="max-w-2xl space-y-4">
      <Card className="p-4">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note..." aria-label="New note" />
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-3 flex justify-end"><Button onClick={add} disabled={pending || !text.trim()}>Add note</Button></div>
      </Card>
      {notes.length === 0 && <p className="text-sm text-muted-foreground">No notes yet.</p>}
      {notes.map((n) => <Card key={n.id} className="p-4"><div className="text-xs text-muted-foreground">{n.by} · {n.at}</div><p className="mt-1.5 whitespace-pre-wrap text-sm">{n.text}</p></Card>)}
    </div>
  );
}
