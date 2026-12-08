"use client";
import { cn } from "@/lib/utils";
import { ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

export function TableShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto rounded-lg border bg-white scroll-thin", className)}><table className="w-full text-sm">{children}</table></div>;
}
export const Th = ({ children, sortable, className }: { children?: React.ReactNode; sortable?: boolean; className?: string }) => (
  <th className={cn("whitespace-nowrap border-b bg-neutral-50/60 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-neutral-500", className)}>
    <span className="inline-flex items-center gap-1">{children}{sortable && <ArrowUpDown className="h-3 w-3 text-neutral-400" />}</span>
  </th>
);
export const Td = ({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) => (
  <td colSpan={colSpan} className={cn("border-b px-4 py-3 align-middle", className)}>{children}</td>
);
export const Tr = ({ children, onClick, className }: { children: React.ReactNode; onClick?: () => void; className?: string }) => (
  <tr onClick={onClick} className={cn("last:[&>td]:border-b-0", onClick && "cursor-pointer hover:bg-neutral-50", className)}>{children}</tr>
);

export function Pagination({ page = 1, pages = 1, total }: { page?: number; pages?: number; total: number }) {
  return (
    <div className="flex items-center justify-between px-1 pt-3 text-xs text-muted-foreground">
      <button className="flex items-center gap-1 disabled:opacity-40" disabled={page <= 1}><ChevronLeft className="h-3.5 w-3.5" />Previous</button>
      <div className="flex items-center gap-3">
        {Array.from({ length: pages }, (_, i) => (
          <span key={i} className={cn("rounded px-2 py-0.5", i + 1 === page && "bg-muted font-medium text-foreground")}>{i + 1}</span>
        ))}
        <span>({total} results)</span>
      </div>
      <button className="flex items-center gap-1 disabled:opacity-40" disabled={page >= pages}>Next<ChevronRight className="h-3.5 w-3.5" /></button>
    </div>
  );
}
