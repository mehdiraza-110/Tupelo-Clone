import { Band, Container, PageHero, bt } from "@/components/site/parts";
import { brand } from "@/config/brand";
import { salesPage } from "@/site/content";
import { SalesForm } from "./sales-form";

export const metadata = { title: `Talk to Sales | ${brand.name}`, description: bt(salesPage.text) };

export default function SalesPage() {
  return (
    <>
      <PageHero title={salesPage.title} text={salesPage.text} />
      <Band tone="white" className="py-14">
        <Container className="max-w-xl"><SalesForm /></Container>
      </Band>
    </>
  );
}
