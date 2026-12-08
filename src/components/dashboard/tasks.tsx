"use client";
import { useAppData } from "@/components/app/app-data";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { Pagination, TableShell, Td, Th, Tr } from "@/components/ui/table";
import { completeTask, createTask, deleteTask } from "@/lib/actions/crm";
import { Calendar, Check, CircleHelp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type TaskRow = { id: string; title: string; due: string; bucket: "none" | "overdue" | "today" | "upcoming"; overdue: boolean; assignee: string; contact: string; contactId: string | null; company: string; companyId: string | null };
type Option = { id: string; name: string };

export function TasksSection({ tasks, contacts, companies }: { tasks: TaskRow[]; contacts: Option[]; companies: Option[] }) {
  const router = useRouter();
  const { user, team } = useAppData();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [assignee, setAssignee] = useState("All assignees");
  const blank = { title: "", description: "", due: "", assigneeId: user.id, contactId: "", companyId: "" };
  const [f, setF] = useState(blank);

  const save = () => start(async () => {
    const r = await createTask({ ...f, due: f.due || null });
    if (!r.ok) return setError(r.error);
    setF(blank); setError(""); setOpen(false); router.refresh();
  });
  const act = (fn: () => Promise<unknown>) => start(async () => { await fn(); router.refresh(); });

  const want = { Overdue: "overdue", "Due today": "today", Upcoming: "upcoming" } as const;
  const shown = tasks
    .filter((t) => assignee === "All assignees" || t.assignee === assignee)
    .filter((t) => filter === "All" || t.bucket === want[filter as keyof typeof want]);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Tasks</h2>
        <div className="flex items-center gap-2">
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-36 text-xs" aria-label="Due filter">{["All", "Due today", "Overdue", "Upcoming"].map((o) => <option key={o}>{o}</option>)}</Select>
          {user.role === "admin" && <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} className="w-40 text-xs" aria-label="Assignee filter">{["All assignees", ...team.map((t) => t.name)].map((o) => <option key={o}>{o}</option>)}</Select>}
          <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add task</Button>
        </div>
      </div>
      <TableShell>
        <thead><tr><Th>Task</Th><Th>Due date</Th><Th>Assignee</Th><Th>Contact</Th><Th>Company</Th><Th className="w-20" /></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><Td colSpan={6} className="py-10 text-center text-muted-foreground">No tasks here. Nice work.</Td></tr>}
          {shown.map((r) => (
            <Tr key={r.id}>
              <Td className="font-medium">{r.title}</Td>
              <Td className={r.overdue ? "font-medium text-danger" : "text-neutral-600"}>{r.due || "-"}</Td>
              <Td className="text-neutral-600">{r.assignee}</Td>
              <Td>{r.contact ? <Link href="/contacts" className="font-medium text-blue-600 hover:underline">{r.contact}</Link> : "-"}</Td>
              <Td>{r.company && r.companyId ? <Link href={`/companies/${r.companyId}`} className="text-neutral-700 hover:underline">{r.company}</Link> : "-"}</Td>
              <Td>
                <div className="flex justify-end gap-1">
                  <button aria-label={`Mark ${r.title} done`} disabled={pending} onClick={() => act(() => completeTask(r.id))} className="rounded p-1.5 hover:bg-muted"><Check className="h-4 w-4" /></button>
                  <button aria-label={`Delete ${r.title}`} disabled={pending} onClick={() => act(() => deleteTask(r.id))} className="rounded p-1.5 text-neutral-500 hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
                </div>
              </Td>
            </Tr>
          ))}
        </tbody>
      </TableShell>
      <Pagination total={shown.length} />

      <Drawer open={open} onClose={() => setOpen(false)} title="Add task" footer={<Button className="w-full justify-center" onClick={save} disabled={pending}>{pending ? "Saving..." : "Save"}</Button>}>
        <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Call John" autoFocus /></Field>
        <Field label="Description" optional><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Enter task description" /></Field>
        <Field label="Due at">
          <div className="relative"><Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" /><Input type="datetime-local" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} className="pl-9" /></div>
          <p className="flex items-start gap-1.5 pt-1 text-xs text-muted-foreground"><CircleHelp className="mt-0.5 h-3 w-3 shrink-0" />Assignee gets an email at 8:00 AM ET on the due date, and again at the time set.</p>
        </Field>
        <Field label="Assigned User"><Select value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Contact" optional><Select value={f.contactId} onChange={(e) => setF({ ...f, contactId: e.target.value })}><option value="">Add contact</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Company" optional><Select value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}><option value="">Add company</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </Drawer>
    </section>
  );
}
