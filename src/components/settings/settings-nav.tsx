"use client";
import { useBrand } from "@/components/app/brand-scope";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Node = { label: string; href?: string; children?: Node[] };
const tree: { heading: string; items: Node[] }[] = [
  { heading: "Organization", items: [
    { label: "General", href: "/settings/general" }, { label: "Branding", href: "/settings/branding" }, { label: "Billing", href: "/settings/billing" }, { label: "Members", href: "/settings/members" },
    { label: "Emails", href: "/settings/emails" }, { label: "Pipelines", href: "/settings/pipelines" }, { label: "Your Website", href: "/settings/your-website" },
    { label: "Companies", children: [{ label: "Custom Fields", href: "/settings/companies/custom-fields" }, { label: "Lead Sources", href: "/settings/companies/lead-sources" }, { label: "Data Room", href: "/settings/companies/data-room" }] },
    { label: "Contacts", children: [{ label: "Custom Fields", href: "/settings/contacts/custom-fields" }, { label: "Custom Contact Types", href: "/settings/contacts/custom-contact-types" }] },
    { label: "User", children: [{ label: "Email", href: "/settings/user/email" }, { label: "Notifications", href: "/settings/user/notifications" }] },
  ] },
  { heading: "", items: [{ label: "Imports", href: "/settings/imports" }, { label: "Downloads", href: "/settings/downloads" }] },
];

function Group({ n, path }: { n: Node; path: string }) {
  const active = n.children?.some((c) => c.href === path);
  const [open, setOpen] = useState(!!active || n.label === "Companies");
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100">{n.label}<ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} /></button>
      {open && <div className="ml-3 border-l pl-2">{n.children!.map((c) => <Item key={c.href} n={c} path={path} />)}</div>}
    </div>
  );
}
function Item({ n, path }: { n: Node; path: string }) {
  return <Link href={n.href!} aria-current={path === n.href ? "page" : undefined} className={cn("block rounded-md px-2.5 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100", path === n.href && "bg-neutral-100 font-medium text-foreground")}>{n.label}</Link>;
}

export function SettingsNav() {
  const path = usePathname();
  const brand = useBrand();
  return (
    <nav aria-label="Settings" className="space-y-5">
      {tree.map((s) => (
        <div key={s.heading}>
          <div className="px-2.5 pb-1 text-xs text-muted-foreground">{s.heading || brand.name}</div>
          <div className="space-y-0.5">{s.items.map((n) => (n.children ? <Group key={n.label} n={n} path={path} /> : <Item key={n.href} n={n} path={path} />))}</div>
        </div>
      ))}
    </nav>
  );
}
