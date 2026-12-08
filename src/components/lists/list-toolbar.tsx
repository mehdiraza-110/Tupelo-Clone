"use client";
import { Button } from "@/components/ui/button";
import { Checkbox, SearchInput } from "@/components/ui/form";
import { Popover } from "@/components/ui/overlay";
import { Filter, X } from "lucide-react";
import { useState } from "react";

export function FilterMenu({ label = "Filter", groups, selected, onToggle }: { label?: string; groups: { name: string; options: string[] }[]; selected: string[]; onToggle: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)}><Filter className="h-3.5 w-3.5" />{label}{selected.length > 0 && <span className="rounded-full bg-neutral-900 px-1.5 text-[10px] text-white">{selected.length}</span>}</Button>
      <Popover open={open} onClose={() => setOpen(false)} className="left-0 max-h-80 w-60 overflow-y-auto scroll-thin">
        {groups.map((g) => (
          <div key={g.name} className="p-1.5">
            <div className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{g.name}</div>
            {g.options.map((o) => (
              <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted"><Checkbox checked={selected.includes(o)} onChange={() => onToggle(o)} label={o} />{o}</label>
            ))}
          </div>
        ))}
      </Popover>
    </div>
  );
}

export function ListToolbar({ search, onSearch, placeholder, filters, chips, onClear, right }: {
  search: string; onSearch: (v: string) => void; placeholder: string; filters?: React.ReactNode; chips?: string[]; onClear?: () => void; right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} className="w-72" aria-label={placeholder} />
        {filters}
        <div className="ml-auto flex items-center gap-2">{right}</div>
      </div>
      {chips && chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => <span key={c} className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs">{c}</span>)}
          <button onClick={onClear} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><X className="h-3 w-3" />Clear</button>
        </div>
      )}
    </div>
  );
}
