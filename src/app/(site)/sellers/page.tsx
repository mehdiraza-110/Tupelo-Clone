import { Band, Container, CtaButton, Eyebrow, FeatureCard, PageHero, ProofBand, bt } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { sellersPage as s } from "@/site/content";
import Image from "next/image";

export const metadata = { title: `Sell Your Business | ${brand.name}`, description: bt(s.text) };

export default function SellersPage() {
  return (
    <>
      <PageHero title={s.title} text={s.text}><CtaButton href="/sales">{s.cta}</CtaButton></PageHero>
      <Band tone="white" className="py-16">
        <Container className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <Eyebrow>Valuation</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">{s.market.title}</h2>
            <p className="mt-3 text-neutral-600">{s.market.text}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">{s.market.items.map((i) => <FeatureCard key={i.title} title={i.title} text={i.text} />)}</div>
          </div>
          <Image src="/marketing/valuation.png" alt="Valuation range chart" width={606} height={493} className="h-auto w-full max-w-md justify-self-center rounded-2xl" />
        </Container>
      </Band>
      <Band tone="soft" className="py-16">
        <Container>
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{s.brokers.title}</h2>
          <p className="mt-3 text-neutral-600">{s.brokers.text}</p>
          <div className="mt-6 grid gap-5 md:grid-cols-2">{s.brokers.items.map((i) => <FeatureCard key={i.title} title={i.title} text={i.text} />)}</div>
        </Container>
      </Band>
      <Band tone="deep" className="py-16">
        <Container className="text-center">
          <Eyebrow>Marketplace</Eyebrow>
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight">{s.marketplace.title}</h2>
          <p className="mx-auto mt-3 max-w-xl text-neutral-700">{s.marketplace.text}</p>
        </Container>
      </Band>
      <Band tone="white" className="py-16">
        <Container>
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">How selling a business works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {s.journey.map(([t, d], i) => (
              <li key={t} className="flex gap-4 rounded-2xl border border-[#dce0ff] p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eceeff] text-sm font-semibold text-accent">{i + 1}</span>
                <div><h3 className="text-sm font-semibold">{t}</h3><p className="mt-1 text-sm text-neutral-600">{d}</p></div>
              </li>
            ))}
          </ol>
        </Container>
      </Band>
      <ProofBand title={s.closing.title} text={s.closing.text} cta={bt(s.closing.button)} />
    </>
  );
}
