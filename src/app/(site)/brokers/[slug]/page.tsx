import { BlockSection, CtaButton, LogoStrip, PageHero, ProofBand, Testimonials, bt } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { featurePages } from "@/site/content";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

export const generateStaticParams = () => featurePages.map((f) => ({ slug: f.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const f = featurePages.find((x) => x.slug === slug);
  return f ? { title: `Business Broker ${f.title} | ${brand.name}`, description: bt(f.intro) } : {};
}

export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const f = featurePages.find((x) => x.slug === slug);
  if (!f) notFound();
  return (
    <>
      <PageHero title={f.title} text={f.intro}><CtaButton href="/sales">{f.cta}</CtaButton><CtaButton href="/brokers" variant="outline">All broker tools</CtaButton></PageHero>
      <LogoStrip />
      {f.blocks.map((b, i) => <BlockSection key={b.title} block={b} tone={i % 2 ? "soft" : "white"} icon={f.icon} />)}
      <ProofBand title="See how {brand} helped close thousands of business deals" text="Trusted by business brokers, sellers, and buyers to simplify every step, from listing to closing" cta="Talk to sales" />
      <Testimonials title="Why Business Brokers Love {brand}" />
    </>
  );
}

// Statically generated from generateStaticParams; opt out of dev-only navigation validation for runtime params.
export const instant = false;
