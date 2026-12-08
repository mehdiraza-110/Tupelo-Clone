import { SHOW_CUSTOMER_PROOF } from "./proof-config";

export type Testimonial = { headline: string; text: string; name: string; org: string };

/**
 * Obviously-sample placeholders. Replace with real, permissioned quotes before launch.
 * (The reference site's real customer quotes are saved in testimonials.reference.json, unattributed, and are
 * NOT used: publishing another company's customers as endorsements of your product would be misleading.)
 */
export const testimonials: Testimonial[] = [
  { headline: "Sample: the whole team picked it up in a day.", text: "Replace this with a real quote from a customer who has agreed to be named.", name: "Sample Broker", org: "Example Brokerage" },
  { headline: "Sample: it removed the busywork from every deal.", text: "Replace this with a real quote from a customer who has agreed to be named.", name: "Sample Broker", org: "Example Advisors" },
  { headline: "Sample: our NDAs now go out the minute a buyer inquires.", text: "Replace this with a real quote from a customer who has agreed to be named.", name: "Sample Broker", org: "Example Business Sales" },
];

export const showTestimonials = SHOW_CUSTOMER_PROOF;
