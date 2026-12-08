"use client";
import { Input, Textarea } from "@/components/ui/form";
import { mergeFields } from "@/lib/mock-data";
import { useRef, useState } from "react";

/** Typing `{{` opens a picker. Fields must be picked from the menu (pasting raw text won't work, same as the real product). */
export function MergeInput({ value, onChange, multiline, placeholder, label }: { value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  const handle = (v: string) => {
    onChange(v);
    const m = v.match(/\{\{([^}]*)$/);
    setOpen(!!m);
    setFilter(m?.[1] ?? "");
  };
  const pick = (key: string) => {
    onChange(value.replace(/\{\{[^}]*$/, `{{${key}}}`));
    setOpen(false);
    ref.current?.focus();
  };
  const options = mergeFields.filter((f) => f.label.toLowerCase().includes(filter.toLowerCase()));
  const common = { ref, value, placeholder, "aria-label": label, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => handle(e.target.value), onKeyDown: (e: React.KeyboardEvent) => e.key === "Escape" && setOpen(false) };
  return (
    <div className="relative">
      {multiline ? <Textarea {...common} className="min-h-[140px]" /> : <Input {...common} />}
      {open && (
        <div role="listbox" className="anim-pop absolute left-0 top-full z-30 mt-1 w-64 rounded-lg border bg-white p-1 shadow-lg">
          <div className="border-b px-2 py-1.5 text-xs text-muted-foreground">Insert merge field</div>
          {options.length === 0 && <div className="px-2 py-2 text-xs text-muted-foreground">No matching fields</div>}
          {options.map((f) => (
            <button key={f.key} role="option" aria-selected={false} onMouseDown={(e) => { e.preventDefault(); pick(f.key); }} className="block w-full rounded px-2 py-1.5 text-left hover:bg-muted">
              <span className="block text-sm font-medium">{f.label}</span><span className="block text-[11px] text-muted-foreground">{`{{${f.key}}}`}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
