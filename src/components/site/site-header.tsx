"use client";
import { brand } from "@/config/brand";
import { nav } from "@/site/content";
import { cn } from "@/lib/utils";
import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function SiteHeader() {
  const path = usePathname();
  // Remember WHICH page each menu was opened on: navigating elsewhere closes them with no effect or reset needed.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const open = openAt === path;
  const menu = menuAt === path;
  const setOpen = (v: boolean) => setOpenAt(v ? path : null);
  const setMenu = (v: boolean) => setMenuAt(v ? path : null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenuAt(null); };
    const key = (e: KeyboardEvent) => e.key === "Escape" && (setMenuAt(null), setOpenAt(null));
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, []);

  const link = (href: string) => cn("rounded-md px-3 py-2 text-sm font-medium text-neutral-800 hover:text-accent", (path === href || path.startsWith(href + "/")) && "text-accent");
  const inBrokers = path.startsWith("/brokers");

  return (
    <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label={`${brand.name} home`} className="flex items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.wordmark} alt={brand.name} className="h-7 w-auto" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          <div ref={ref} className="relative">
            <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-haspopup="menu" className={cn(link("/brokers"), "flex items-center gap-1", inBrokers && "text-accent")}>
              Brokers<ChevronDown className={cn("h-3.5 w-3.5 transition-transform", menu && "rotate-180")} />
            </button>
            {menu && (
              <div role="menu" className="anim-pop absolute left-0 top-full mt-1 w-56 rounded-xl border bg-white p-1.5 shadow-lg">
                {nav.brokers.map((i) => <Link key={i.href} role="menuitem" href={i.href} className="block rounded-lg px-3 py-2 text-sm text-neutral-800 hover:bg-[#eceeff] hover:text-accent">{i.label}</Link>)}
              </div>
            )}
          </div>
          {nav.main.map((i) => <Link key={i.href} href={i.href} className={link(i.href)}>{i.label}</Link>)}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/sales" className="hidden rounded-md border px-4 py-2 text-sm font-medium hover:bg-neutral-50 sm:block">Talk to Sales</Link>
          <Link href="/login" className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700">Sign in</Link>
          <button onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="rounded-md p-2 hover:bg-neutral-100 md:hidden">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>

      {open && (
        <nav aria-label="Mobile" className="border-t bg-white px-5 py-3 md:hidden">
          <div className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">Brokers</div>
          {nav.brokers.map((i) => <Link key={i.href} href={i.href} className="block rounded-md px-3 py-2 text-sm hover:bg-neutral-50">{i.label}</Link>)}
          <div className="my-2 border-t" />
          {[...nav.main, { href: "/sales", label: "Talk to Sales" }].map((i) => <Link key={i.href} href={i.href} className="block rounded-md px-3 py-2 text-sm hover:bg-neutral-50">{i.label}</Link>)}
        </nav>
      )}
    </header>
  );
}
