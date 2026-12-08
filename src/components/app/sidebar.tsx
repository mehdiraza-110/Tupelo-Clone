"use client";
import { cn } from "@/lib/utils";
import { Building2, ChevronDown, ChevronsUpDown, CircleHelp, ClipboardList, Contact, FileSignature, LayoutDashboard, List, Lock, LogOut, Mail, Megaphone, Menu, Building, Newspaper, Settings, X, Inbox } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "./logo";
import { logout } from "@/app/login/actions";
import { useAppData } from "./app-data";
import { useBrand } from "./brand-scope";

type Item = { href: string; label: string; icon: React.ElementType; badge?: number };

const main: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/listings", label: "Listings", icon: List },
  { href: "/contacts", label: "Contacts", icon: Contact },
  { href: "/inquiries", label: "Inquiries", icon: Inbox },
  { href: "/unlock-requests", label: "Unlock Requests", icon: Lock },
];
const campaigns = [
  { href: "/email-campaigns/marketing", label: "Marketing" },
  { href: "/email-campaigns/automated", label: "Automated" },
  { href: "/email-campaigns/sent", label: "Sent Emails" },
];
const after: Item[] = [
  { href: "/forms", label: "Forms", icon: ClipboardList },
  { href: "/e-signatures", label: "E-Signatures", icon: FileSignature },
];

const row = "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium text-neutral-700 hover:bg-neutral-200/60";

function NavLink({ item, active, badge }: { item: Item; active: boolean; badge?: number }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(row, active && "bg-neutral-200/70 text-foreground")}>
      <Icon className="h-4 w-4" />
      <span className="flex-1">{item.label}</span>
      {badge ? <span className="text-xs font-semibold text-neutral-600">{badge}</span> : null}
    </Link>
  );
}

function Nav() {
  const path = usePathname();
  const { user, badges } = useAppData();
  const brand = useBrand();
  const badgeFor = (href: string) => (href === "/dashboard" ? badges.tasks : href === "/unlock-requests" ? badges.unlocks : 0);
  const inCampaigns = path.startsWith("/email-campaigns");
  const [open, setOpen] = useState(true);
  const is = (h: string) => path === h || path.startsWith(h + "/");
  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <button className="flex w-full items-center gap-2 rounded-md p-1.5 text-left hover:bg-neutral-200/60">
          <BrandMark />
          <span className="flex-1 text-sm font-semibold">{brand.name}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 text-neutral-500" />
        </button>
      </div>
      <nav className="scroll-thin flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {main.map((i) => <NavLink key={i.href} item={i} active={is(i.href)} badge={badgeFor(i.href)} />)}
        <button onClick={() => setOpen(!open)} className={cn(row, "w-full", inCampaigns && "text-foreground")} aria-expanded={open}>
          <Mail className="h-4 w-4" />
          <span className="flex-1 text-left">Email Campaigns</span>
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} />
        </button>
        {open && (
          <div className="ml-[18px] space-y-0.5 border-l pl-3">
            {campaigns.map((c) => (
              <Link key={c.href} href={c.href} className={cn(row, "py-1.5 text-neutral-600", is(c.href) && "bg-neutral-200/70 text-foreground")}>{c.label}</Link>
            ))}
          </div>
        )}
        {after.map((i) => <NavLink key={i.href} item={i} active={is(i.href)} />)}
        {user.platformAdmin && (
          <div className="pt-3">
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Platform</div>
            <NavLink item={{ href: "/platform/leads", label: "Sales leads", icon: Megaphone }} active={is("/platform/leads")} />
            <NavLink item={{ href: "/platform/tenants", label: "Clients", icon: Building }} active={is("/platform/tenants")} />
            <NavLink item={{ href: "/platform/blog", label: "Blog posts", icon: Newspaper }} active={is("/platform/blog")} />
          </div>
        )}
      </nav>
      <div className="space-y-0.5 px-3 pb-2">
        <a href="#" className={row}><CircleHelp className="h-4 w-4" />Help</a>
        <NavLink item={{ href: "/settings/general", label: "Settings", icon: Settings }} active={is("/settings")} />
      </div>
      <div className="flex items-center gap-2.5 border-t p-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-400 text-[10px] font-bold text-white">{user.initials}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold">{user.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{user.email}</span>
        </span>
        <form action={logout}><button type="submit" aria-label="Sign out" title="Sign out" className="rounded p-1.5 text-neutral-500 hover:bg-neutral-200/60"><LogOut className="h-4 w-4" /></button></form>
      </div>
    </div>
  );
}

export function AppSidebar() {
  const brand = useBrand();
  const [mobile, setMobile] = useState(false);
  return (
    <>
      <aside className="hidden w-[232px] shrink-0 border-r bg-sidebar lg:block"><Nav /></aside>
      <div className="fixed left-0 right-0 top-0 z-30 flex items-center gap-2 border-b bg-white px-4 py-2 lg:hidden">
        <button onClick={() => setMobile(true)} aria-label="Open menu" className="rounded p-1.5 hover:bg-muted"><Menu className="h-5 w-5" /></button>
        <BrandMark /><span className="text-sm font-semibold">{brand.name}</span>
      </div>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMobile(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <aside className="relative h-full w-[260px] bg-sidebar" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setMobile(false)} aria-label="Close menu" className="absolute right-2 top-3 rounded p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
            <Nav />
          </aside>
        </div>
      )}
    </>
  );
}
