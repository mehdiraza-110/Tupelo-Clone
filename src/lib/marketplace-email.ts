/**
 * Best-effort parser for "you have a new lead" emails from business marketplaces. Pure (no I/O) so it is unit-tested.
 * Formats vary and change without notice, so it works from labelled lines ("Name:", "Email:", "Listing #:") and
 * recognisable senders rather than one rigid template. Anything it can't read confidently is returned as null and
 * stored as "ignored" for a human to look at, never guessed.
 */
export type ParsedLead = { marketplace: string; adNumber: string; email: string; firstName: string; lastName: string; phone: string };

const MARKETPLACES: [string, RegExp][] = [
  ["BizBuySell", /bizbuysell/i], ["BizBen", /bizben/i], ["BusinessBroker.net", /businessbroker\.net/i], ["DealStream", /dealstream/i],
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function htmlToText(html: string) {
  return html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n");
}

const label = (text: string, names: string[]) => {
  const m = new RegExp(`^[ \\t>*-]*(?:${names.join("|")})[ \\t]*[:\\-][ \\t]*(.+)$`, "im").exec(text);
  return m?.[1].trim() ?? "";
};

export function parseMarketplaceEmail(i: { from: string; subject: string; text?: string; html?: string }): ParsedLead | null {
  const text = `${i.text?.trim() ? i.text : htmlToText(i.html ?? "")}`.replace(/\r/g, "").slice(0, 50_000);
  const hay = `${i.from}\n${i.subject}\n${text}`;
  const marketplace = MARKETPLACES.find(([, re]) => re.test(i.from) || re.test(i.subject) || re.test(text.slice(0, 4000)))?.[0];
  if (!marketplace) return null;

  const adRaw = label(text, ["listing\\s*(?:#|no\\.?|number|id)", "ad\\s*(?:#|no\\.?|number|id)", "reference\\s*(?:#|no\\.?|number)", "listing"])
    || /(?:listing|ad)\s*(?:#|no\.?|number|id)\s*:?\s*([A-Z0-9-]{4,14})/i.exec(hay)?.[1] || /#\s?(\d{5,10})\b/.exec(i.subject)?.[1] || "";
  const adNumber = /([A-Z0-9][A-Z0-9-]{3,13})/i.exec(adRaw.replace(/^#/, ""))?.[1] ?? "";
  if (!adNumber || !/\d/.test(adNumber)) return null;

  // The buyer's address: a labelled one, else the first address that isn't the marketplace's own or the sender's.
  const labelled = EMAIL.exec(label(text, ["e-?mail(?:\\s*address)?", "buyer\\s*e-?mail", "contact\\s*e-?mail"])) ?? null;
  EMAIL.lastIndex = 0;
  const own = (a: string) => MARKETPLACES.some(([, re]) => re.test(a)) || /no-?reply|noreply|donotreply|mailer-daemon|notification/i.test(a) || a.toLowerCase() === (i.from.match(EMAIL)?.[0] ?? "").toLowerCase();
  const email = (labelled?.[0] ?? (text.match(EMAIL) ?? []).find((a) => !own(a)) ?? "").toLowerCase();
  EMAIL.lastIndex = 0;
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;

  const first = label(text, ["first\\s*name"]), last = label(text, ["last\\s*name"]);
  let firstName = first, lastName = last;
  if (!firstName) {
    const full = label(text, ["(?:buyer|contact|lead|full)?\\s*name", "from"]).replace(EMAIL, "").replace(/[<>()"]/g, "").trim();
    const parts = full.split(/\s+/).filter(Boolean);
    firstName = parts[0] ?? ""; lastName = parts.slice(1).join(" ");
  }
  firstName = (firstName || email.split("@")[0]).slice(0, 80); lastName = lastName.slice(0, 80);
  const phone = (/(\+?\(?\d[\d\s().-]{8,18}\d)/.exec(label(text, ["phone(?:\\s*number)?", "tel(?:ephone)?", "mobile"]))?.[1] ?? "").slice(0, 40);
  return { marketplace, adNumber, email, firstName, lastName, phone };
}
