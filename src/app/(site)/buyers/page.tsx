import { Band, BlockSection, Container, CtaButton, Eyebrow, FeatureCard, PageHero, ProofBand, Testimonials, bt } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { buyersPage as b } from "@/site/content";

export const metadata = { title: `Buy a Business | ${brand.name}`, description: bt(b.text) };

export default function BuyersPage() {
  return (
    <>
      <PageHero title={b.title} text={b.text} image={{ src: "/marketing/buyer-section.png", alt: "", w: 4320, h: 3072 }}>
        <CtaButton href="/marketplace/listings">{b.cta}</CtaButton>
      </PageHero>
      {b.blocks.map((blk, i) => <BlockSection key={blk.title} block={blk} tone={i % 2 ? "soft" : "white"} />)}
      <Band tone="deep" className="py-16">
        <Container className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <Eyebrow>Financing</Eyebrow>
            <h2 className="text-3xl font-semibold tracking-tight">{b.financing.title}</h2>
            <p className="mt-3 text-neutral-700">{bt(b.financing.text)}</p>
            <CtaButton href="/sales" className="mt-6">{b.financing.cta}</CtaButton>
          </div>
          <div className="grid gap-4">{b.financing.items.map((i) => <FeatureCard key={i.title} title={i.title} text={i.text} />)}</div>
        </Container>
      </Band>
      <Band tone="white" className="py-16">
        <Container>
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{bt("Streamline Business Buying with {brand}")}</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-4">
            {b.steps.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-[#dce0ff] p-6">
                <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{i + 1}</span>
                <h3 className="font-semibold">{t}</h3><p className="mt-2 text-sm text-neutral-600">{d}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Band>
      <ProofBand title="Ready to find your next business?" text="Browse listings from brokers and request details in minutes." cta="Browse the marketplace" href="/marketplace/listings" />
      <Testimonials />
    </>
  );
}
