import { Band, Container, CtaButton, PageHero, ProofBand, Testimonials, bt } from "@/components/site/parts";
import { LogoStrip } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { brokersOverview as b } from "@/site/content";
import Link from "next/link";

export const metadata = { title: `CRM for Business Brokers | ${brand.name}`, description: b.text };

export default function BrokersPage() {
  return (
    <>
      <PageHero title={b.title} text={b.text} image={{ src: "/marketing/broker-hero.png", alt: "", w: 4320, h: 3072 }}>
        <CtaButton href="/sales">{b.cta}</CtaButton>
      </PageHero>
      <LogoStrip />
      {b.sections.map((s, i) => (
        <Band key={s.slug} tone={i % 2 ? "soft" : "white"} className="py-16">
          <Container className={`grid items-start gap-10 md:grid-cols-2 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{bt(s.title)}</h2>
              <p className="mt-3 text-neutral-600">{bt(s.text)}</p>
              <Link href={`/brokers/${s.slug}`} className="mt-5 inline-block text-sm font-semibold text-accent hover:underline">Learn more →</Link>
            </div>
            <ul className="space-y-4">{s.bullets.map(([t, d]) => <li key={t} className="rounded-xl border border-[#dce0ff] bg-white p-5"><b className="text-sm">{t}</b><p className="mt-1 text-sm text-neutral-600">{bt(d)}</p></li>)}</ul>
          </Container>
        </Band>
      ))}
      <ProofBand title="See how {brand} helped close thousands of business deals" text="Trusted by business brokers, sellers, and buyers to simplify every step, from listing to closing" cta="Talk to sales" />
      <Testimonials title="Why Business Brokers Love {brand}" />
    </>
  );
}
