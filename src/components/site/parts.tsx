import { brand } from "@/config/brand";
import { customerLogos, SHOW_CUSTOMER_PROOF } from "@/site/proof-config";
import { testimonials } from "@/site/testimonials";
import type { Block, Item } from "@/site/content";
import { cn } from "@/lib/utils";
import { Bell, Database, FileSignature, FormInput, Mail, PenLine, Quote, Scale, Workflow, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** Replaces {brand} in copy with the active brand name. */
export const bt = (t: string) => t.replaceAll("{brand}", brand.name);

export const Container = ({ className, children }: { className?: string; children: React.ReactNode }) => <div className={cn("mx-auto w-full max-w-6xl px-5", className)}>{children}</div>;

export const Eyebrow = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-sm font-semibold text-accent">{children}</p>;

export function CtaButton({ href, children, variant = "primary", className }: { href: string; children: React.ReactNode; variant?: "primary" | "outline"; className?: string }) {
  return <Link href={href} className={cn("inline-flex items-center justify-center rounded-md px-5 py-2.5 text-sm font-semibold transition-colors", variant === "primary" ? "bg-accent text-white hover:bg-[#3a1bb0]" : "border border-accent text-accent hover:bg-[#eceeff]", className)}>{children}</Link>;
}

/** Lavender gradient band used behind hero and highlight sections. */
export function Band({ children, className, tone = "soft" }: { children: React.ReactNode; className?: string; tone?: "soft" | "deep" | "white" }) {
  return <section className={cn("relative overflow-hidden", tone === "soft" && "bg-gradient-to-b from-[#f4f5ff] to-[#eceeff]", tone === "deep" && "bg-gradient-to-b from-[#eceeff] to-[#c0c5ff]", tone === "white" && "bg-white", className)}>{children}</section>;
}

export const ICONS: Record<string, LucideIcon> = { automations: Workflow, "data-room": Database, email: Mail, forms: FormInput, valuation: Scale, esign: FileSignature, notify: Bell, sign: PenLine };

export function FeatureCard({ icon, title, text, href, cta }: { icon?: string; title: string; text: string; href?: string; cta?: string }) {
  const Icon = icon ? ICONS[icon] : null;
  const body = (
    <div className="flex h-full flex-col rounded-2xl border border-[#dce0ff] bg-white p-6 shadow-[0_8px_30px_-12px_rgba(73,34,216,.25)] transition-shadow hover:shadow-[0_12px_36px_-10px_rgba(73,34,216,.35)]">
      {Icon && <span className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#eceeff] text-accent"><Icon className="h-5 w-5" /></span>}
      <h3 className="text-base font-semibold">{bt(title)}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-neutral-600">{bt(text)}</p>
      {href && <span className="mt-4 text-sm font-semibold text-accent">{cta ?? "Learn more"} →</span>}
    </div>
  );
  return href ? <Link href={href} className="block h-full focus-visible:outline-accent">{body}</Link> : body;
}

export function Grid({ items, cols = 3, icon }: { items: Item[]; cols?: 2 | 3; icon?: string }) {
  return <div className={cn("grid gap-5", cols === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>{items.map((i) => <FeatureCard key={i.title} icon={icon} title={i.title} text={i.text} />)}</div>;
}

export function BlockSection({ block, tone = "white", icon }: { block: Block; tone?: "white" | "soft"; icon?: string }) {
  return (
    <Band tone={tone} className="py-16">
      <Container>
        <h2 className="max-w-2xl text-2xl font-semibold tracking-tight md:text-3xl">{bt(block.title)}</h2>
        {block.intro && <p className="mt-3 max-w-2xl text-neutral-600">{bt(block.intro)}</p>}
        <div className="mt-8"><Grid items={block.items} cols={block.cols ?? 3} icon={icon} /></div>
      </Container>
    </Band>
  );
}

export function PageHero({ title, text, children, image }: { title: string; text: string; children?: React.ReactNode; image?: { src: string; alt: string; w: number; h: number } }) {
  return (
    <Band className="pb-16 pt-14 md:pt-20">
      <Container className={cn("grid items-center gap-10", image && "md:grid-cols-[1.05fr_1fr]")}>
        <div>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">{bt(title)}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-neutral-700">{bt(text)}</p>
          {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
        </div>
        {image && <Image src={image.src} alt={image.alt} width={image.w} height={image.h} priority sizes="(min-width:768px) 540px, 100vw" className="h-auto w-full rounded-2xl" />}
      </Container>
    </Band>
  );
}

export function ProofBand({ title, text, cta, href = "/sales" }: { title: string; text: string; cta: string; href?: string }) {
  return (
    <Band tone="deep" className="py-16">
      <Container>
        <div className="mx-auto max-w-3xl rounded-2xl bg-white/70 p-10 text-center shadow-sm backdrop-blur">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{bt(title)}</h2>
          <p className="mx-auto mt-3 max-w-xl text-neutral-700">{bt(text)}</p>
          <CtaButton href={href} className="mt-6">{cta}</CtaButton>
        </div>
      </Container>
    </Band>
  );
}

/** Rendered only when SHOW_CUSTOMER_PROOF is true (see src/site/proof-config.ts). */
export function LogoStrip() {
  if (!SHOW_CUSTOMER_PROOF) return null;
  return (
    <section aria-label="Trusted by" className="border-y bg-white py-8">
      <Container>
        <p className="mb-5 text-center text-xs font-medium uppercase tracking-wider text-neutral-400">Trusted by</p>
        <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
          {customerLogos.map((l) => <li key={l.name}><Image src={l.src} alt={l.name} width={l.w} height={l.h} className="h-9 w-auto object-contain opacity-80 grayscale" /></li>)}
        </ul>
      </Container>
    </section>
  );
}

export function Testimonials({ title = "Why Our Customers Love {brand}" }: { title?: string }) {
  return (
    <section className="bg-white py-16" aria-labelledby="testimonials-h">
      <Container>
        <h2 id="testimonials-h" className="text-center text-2xl font-semibold tracking-tight md:text-3xl">{bt(title)}</h2>
        {!SHOW_CUSTOMER_PROOF && <p className="mx-auto mt-3 max-w-xl text-center text-xs text-amber-700">Sample testimonials. Replace them in src/site/testimonials.ts and enable customer proof in src/site/proof-config.ts before launch.</p>}
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <figure key={i} className="flex flex-col rounded-2xl border border-[#dce0ff] bg-white p-6 shadow-[0_8px_30px_-12px_rgba(73,34,216,.2)]">
              <Quote className="h-6 w-6 text-accent" aria-hidden />
              <blockquote className="mt-3 flex-1"><p className="font-semibold">{t.headline}</p><p className="mt-2 text-sm leading-relaxed text-neutral-600">{t.text}</p></blockquote>
              <figcaption className="mt-4 text-sm"><b>{t.name}</b><br /><span className="text-neutral-500">{t.org}</span></figcaption>
            </figure>
          ))}
        </div>
      </Container>
    </section>
  );
}
