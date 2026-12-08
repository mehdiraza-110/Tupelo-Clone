import { Band, Container, CtaButton, Eyebrow, FeatureCard, LogoStrip, PageHero, ProofBand, Testimonials, bt } from "@/components/site/parts";
import { TenantRedirect } from "@/components/site/tenant-redirect";
import { brand } from "@/config/brand";
import { featurePages, home } from "@/site/content";
import { Bell, Clock, Mail } from "lucide-react";
import Image from "next/image";
import { Suspense } from "react";

export const metadata = { title: { absolute: `${brand.name} | Everything You Need to Sell or Buy a Business` }, description: home.hero.text };

const buyerIcons = [Clock, Bell, Mail];

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}><TenantRedirect /></Suspense>
      <PageHero title={home.hero.title} text={home.hero.text} image={{ src: "/marketing/landing-hero.png", alt: "Dashboard showing tasks, deal flow and pipelines", w: 2015, h: 1275 }}>
        <CtaButton href="/sales">{home.hero.cta}</CtaButton>
      </PageHero>
      <LogoStrip />

      <Band tone="white" className="py-20">
        <Container>
          <Eyebrow>{home.brokers.eyebrow}</Eyebrow>
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight md:text-4xl">{home.brokers.title}</h2>
          <p className="mt-3 max-w-xl text-neutral-600">{home.brokers.text}</p>
          <CtaButton href="/brokers" className="mt-5">{bt(home.brokers.cta)}</CtaButton>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {featurePages.map((f) => <FeatureCard key={f.slug} icon={f.icon} title={f.label} text={f.teaser} href={`/brokers/${f.slug}`} />)}
          </div>
        </Container>
      </Band>

      <Band tone="deep" className="py-20">
        <Image src="/marketing/buyer-section.png" alt="" width={1200} height={853} sizes="100vw" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40" aria-hidden />
        <Container className="relative">
          <Eyebrow>{home.buyers.eyebrow}</Eyebrow>
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">{home.buyers.title}</h2>
          <p className="mt-3 max-w-2xl text-neutral-700">{home.buyers.text}</p>
          <CtaButton href="/buyers" className="mt-5">{bt(home.buyers.cta)}</CtaButton>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {home.buyers.items.map((i, k) => { const Icon = buyerIcons[k]; return (
              <div key={i.title} className="rounded-2xl border border-[#dce0ff] bg-white/95 p-6 text-center shadow-sm">
                <span className="mx-auto mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#eceeff] text-accent"><Icon className="h-5 w-5" /></span>
                <h3 className="font-semibold">{i.title}</h3><p className="mt-2 text-sm text-neutral-600">{i.text}</p>
              </div>); })}
          </div>
        </Container>
      </Band>

      <Band tone="white" className="py-20">
        <Container className="grid items-center gap-12 md:grid-cols-2">
          <Image src="/marketing/valuation.png" alt="Valuation range chart" width={606} height={493} className="h-auto w-full max-w-md justify-self-center rounded-2xl" />
          <div>
            <Eyebrow>{home.sellers.eyebrow}</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">{home.sellers.title}</h2>
            <p className="mt-3 text-neutral-600">{bt(home.sellers.text)}</p>
            <ul className="mt-5 space-y-3">{home.sellers.items.map((i) => <li key={i.title} className="text-sm"><b>{i.title}</b><br /><span className="text-neutral-600">{i.text}</span></li>)}</ul>
            <CtaButton href="/sellers" className="mt-6">{bt(home.sellers.cta)}</CtaButton>
          </div>
        </Container>
      </Band>

      <ProofBand {...home.proof} />
      <Testimonials />
    </>
  );
}
