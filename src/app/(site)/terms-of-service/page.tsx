import { Container } from "@/components/site/parts";
import { brand } from "@/config/brand";

export const metadata = { title: `Terms of Service | ${brand.name}` };

export default function Page() {
  return (
    <Container className="max-w-3xl py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Terms of Service</h1>
      <div role="note" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <b>Placeholder.</b> This page has no legal text yet. Have counsel write your own Terms of Service (including the legal entity, data handling, and
        how buyer and seller information is used) and put it here. Do not copy another company&apos;s policy.
      </div>
    </Container>
  );
}
