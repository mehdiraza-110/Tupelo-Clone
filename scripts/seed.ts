/* Run: npm run db:seed   (wipes and reseeds the dev database) */
import { eq, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { getDb, schema as s } from "@/db";
import { hashPassword } from "@/lib/password";
import { provisionOrg } from "@/lib/provision";
import { inquiryStages } from "@/lib/stage-defaults";
import { putFile } from "@/lib/storage";
import type { ListingConfig } from "@/db/schema";
import { companies as mockCompanies, contacts as mockContacts } from "@/lib/mock-data";

const PASSWORD = process.env.SEED_PASSWORD ?? "tupelo-dev";
const token = () => randomBytes(18).toString("base64url");
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5);
/** Smallest valid one-page PDF with a line of text, so downloads and the NDA viewer work in the demo. */
const tinyPdf = (text: string) => {
  const esc = (t: string) => t.replace(/[()\\]/g, "");
  const stream = `BT /F1 18 Tf 72 720 Td (${esc(text)}) Tj ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
};
const split = (n: string) => { const [first, ...rest] = n.split(" "); return { firstName: first, lastName: rest.join(" ") }; };

async function main() {
  const db = await getDb();
  await db.execute(sql`TRUNCATE orgs CASCADE`);

  const pw = PASSWORD;
  const p = await provisionOrg({
    name: "Tupelo", slug: "tupelo",
    admin: { name: "George Wellmer", email: "george+prod@tupelosmb.com", password: pw, signature: "Regards,\nGeorge Wellmer\nTupelo\ngeorge+prod@tupelosmb.com" },
  });
  await db.update(s.users).set({ platformAdmin: true }).where(eq(s.users.id, p.admin.id)); // George runs the platform (blog + leads)
  const { org, admin: george, ndaCampaign, cimCampaign, noNdaCampaign, buyerForm, steps } = p;
  const hashed = await hashPassword(pw);
  const [zac, sam] = await db.insert(s.users).values([
    { orgId: org.id, email: "zac@tupelosmb.com", name: "zac", passwordHash: hashed, role: "admin", signature: "Regards,\nzac\nTupelo" },
    { orgId: org.id, email: "sam@tupelosmb.com", name: "Sam Silsbye", passwordHash: hashed, role: "user", signature: "" },
  ]).returning();
  const userByName: Record<string, string> = { "George Wellmer": george.id, zac: zac.id, "Sam Silsbye": sam.id };
  // The demo NDA gets a real PDF so the signing page and downloads work out of the box.
  const [ndaTemplate] = await db.update(s.esignTemplates).set({ fileName: "Standard NDA.pdf", storageKey: await putFile(org.id, tinyPdf("Non-Disclosure Agreement (sample)")) }).where(eq(s.esignTemplates.id, p.ndaTemplate.id)).returning();

  await db.insert(s.contactTypes).values(["Wealth Advisor", "Accountant"].map((name) => ({ orgId: org.id, name })));
  await db.insert(s.customFields).values([
    { orgId: org.id, scope: "contact", name: "Are you Currently Employed", fieldType: "Yes/No" },
    { orgId: org.id, scope: "contact", name: "Are you a Master Plumber?", fieldType: "Yes/No" },
    { orgId: org.id, scope: "contact", name: "Factors to Buy", fieldType: "Select" },
    { orgId: org.id, scope: "contact", name: "Education", fieldType: "Select" },
  ]);

  // Contacts
  const contactRows = await db.insert(s.contacts).values(mockContacts.map((c) => ({ orgId: org.id, ...split(c.name), email: c.email, phone: c.phone === "-" ? "" : c.phone, type: c.type }))).returning();
  const contactByName = new Map(contactRows.map((c) => [`${c.firstName} ${c.lastName}`.trim(), c]));
  for (const c of mockCompanies) if (c.contact && !contactByName.has(c.contact.name)) {
    const [row] = await db.insert(s.contacts).values({ orgId: org.id, ...split(c.contact.name), email: c.contact.email, phone: c.contact.phone, type: c.contact.role === "Seller" ? "Seller" : "Referrer" }).returning();
    contactByName.set(c.contact.name, row);
  }

  await db.insert(s.campaigns).values([
    { orgId: org.id, name: "Monthly Blast", type: "Multiple Listings", createdBy: george.id, steps: steps([["{{firstName}}, this month's listings", "Do you want to buy a business?", 0]]) },
    { orgId: org.id, name: "Newsletter", type: "Basic Text", createdBy: george.id, steps: steps([["Market update", "Here's what we're seeing this month.", 0]]) },
  ]);



  // Companies / listings
  const companyRows = await db.insert(s.companies).values(mockCompanies.map((c) => ({
    orgId: org.id, name: c.name, stage: c.stage, listingStage: c.listingStage ?? null, city: c.city, industry: c.industry, leadSource: c.leadSource,
    brokerId: userByName[c.broker] ?? george.id, mainContactId: c.contact ? contactByName.get(c.contact.name)?.id : null, contactRole: c.contact?.role === "Referrer" ? "Referrer" : "Main Contact",
    asking: c.asking, revenue: c.revenue, cashFlow: c.cashFlow, ebitda: c.ebitda, soldAt: c.listingStage === "Sold" ? daysAgo(60) : null,
    listing: (c.listingStage ? { headline: `Profitable ${c.industry} business`, description: "Well-established, owner-operated company with a strong local reputation.", marketplaces: { BizBuySell: { posted: true, adNumber: String(1000000 + Math.floor(Math.random() * 8999999)) } },
      ndaTemplateId: ndaTemplate.id as string | null, buyerProfileFormId: buyerForm.id, ndaCampaignId: ndaCampaign.id, cimCampaignId: cimCampaign.id, noNdaCampaignId: noNdaCampaign.id, releaseMode: (c.id === "big-blue-roofing" ? "manual" : "auto") as "auto" | "manual", published: c.listingStage !== "Sold" && c.listingStage !== "Withdrawn", tags: ["Established", "Owner-operated"], cimFolderIds: [] as string[] } : {}) as ListingConfig,
  }))).returning();
  const byName = new Map(companyRows.map((c) => [c.name, c]));

  // Data room (a CIM folder per listed company so release has something to share)
  for (const c of companyRows.filter((c) => c.listingStage)) {
    const [folder] = await db.insert(s.dataRoomItems).values({ orgId: org.id, companyId: c.id, kind: "folder", name: "Listing Files - CIM" }).returning();
    const pdf = tinyPdf(`${c.name} - Confidential Information Memorandum`);
    await db.insert(s.dataRoomItems).values({ orgId: org.id, companyId: c.id, parentId: folder.id, kind: "file", name: `${c.name} - CIM.pdf`, size: pdf.length, storageKey: await putFile(org.id, pdf) });
    await db.update(s.companies).set({ listing: { ...c.listing, cimFolderIds: [folder.id] } }).where(sql`${s.companies.id} = ${c.id}`);
  }

  // Inquiries spread across the last 12 months so the dashboard charts have shape
  const listed = companyRows.filter((c) => c.listingStage && c.listingStage !== "Sold");
  const buyers = contactRows.filter((c) => c.type === "Buyer");
  const perMonth = [3, 2, 1, 1, 1, 4, 0, 3, 0, 0, 1, 1];
  const sources = ["BizBuySell", "BusinessBroker.net", "DealStream", "BizBen", "Direct"];
  const used = new Set<string>(); let n = 0; const inquiryRows: (typeof s.inquiries.$inferInsert)[] = [];
  perMonth.forEach((count, m) => { for (let k = 0; k < count; k++, n++) {
    const co = listed[n % listed.length], ct = buyers[(n * 3 + k) % buyers.length], key = co.id + ct.id;
    if (used.has(key)) continue; used.add(key);
    const stage = inquiryStages[n % inquiryStages.length];
    const signed = stage !== "NDA Sent";
    inquiryRows.push({ orgId: org.id, contactId: ct.id, companyId: co.id, source: sources[n % sources.length], stage, token: token(), createdAt: daysAgo((11 - m) * 30 + 5),
      ndaSignedAt: signed ? daysAgo((11 - m) * 30 + 4) : null, buyerProfileAt: signed ? daysAgo((11 - m) * 30 + 4) : null });
  } });
  await db.insert(s.inquiries).values(inquiryRows);

  // Past sales for the Sold chart
  await db.insert(s.companies).values([[330, 750000], [150, 900000], [60, 1200000]].map(([d, v], i) => ({ orgId: org.id, name: `Closed Deal ${i + 1}`, stage: "Sold", listingStage: "Sold", asking: v, revenue: v, brokerId: george.id, soldAt: daysAgo(d), industry: "Misc" })));

  // Tasks
  const due = (d: number) => new Date(Date.now() + d * 864e5);
  await db.insert(s.tasks).values([
    { orgId: org.id, title: "Call Sam", dueAt: due(0), assigneeId: zac.id, contactId: contactByName.get("Sam Silsbye")?.id, companyId: byName.get("Big Blue Roofing")?.id },
    { orgId: org.id, title: "Email Kyle", dueAt: due(1), assigneeId: george.id, contactId: contactByName.get("Kyle Summers")?.id, companyId: byName.get("Polar Cooling")?.id },
    { orgId: org.id, title: "Call to get PFS", dueAt: due(-3), assigneeId: george.id },
    { orgId: org.id, title: "Send LOI draft to buyer", dueAt: due(4), assigneeId: zac.id, contactId: contactByName.get("Rick James")?.id, companyId: byName.get("Big Blue Roofing")?.id },
  ]);

  // Sample blog posts (placeholders; replace with your own articles).
  const day = (d: number) => new Date(Date.now() - d * 864e5);
  await db.delete(s.posts);
  await db.delete(s.salesLeads);
  await db.insert(s.posts).values([
    { slug: "build-an-outbound-sales-engine", title: "A business broker's playbook to build an outbound sales engine", category: "Brokers", publishedAt: day(12),
      excerpt: "Winning more listings starts with segmenting sellers by industry and location and sending outreach worth opening.",
      body: "## Start with a segment, not a list\n\nPick one industry and one region. The tighter the segment, the more specific your message can be.\n\n## Say something useful\n\nRecent sales, market updates and short case studies earn replies. Generic pitches get archived.\n\n## Follow up, then keep in touch\n\nMost owners aren't ready the first time. Stay visible so you're the broker they think of when they are." },
    { slug: "how-business-multiples-work", title: "How valuation multiples work, and where owners get them wrong", category: "Multiples & Valuations", publishedAt: day(40),
      excerpt: "A multiple is a shortcut, not a verdict. Here's what moves it up or down.",
      body: "## Earnings first\n\nMost small businesses are priced as a multiple of seller's discretionary earnings. Clean, well-documented earnings are worth more than large, messy ones.\n\n## What moves the multiple\n\nCustomer concentration, owner dependence, growth and recurring revenue all matter more than the industry average suggests.\n\n## Use a range\n\nA defensible range beats a single number in a negotiation." },
    { slug: "buyers-guide-to-nda-and-cim", title: "A buyer's guide to NDAs, CIMs and what to ask first", category: "Buyers", publishedAt: day(75),
      excerpt: "What you're signing, what you'll receive, and the first questions worth asking.",
      body: "## Why the NDA comes first\n\nSellers share sensitive numbers only after you agree to keep them confidential.\n\n## What a CIM tells you\n\nA confidential information memorandum summarises the business: operations, customers, financials and the reason for sale.\n\n## First questions\n\nAsk how much the owner does day to day, which customers matter most, and what changed in the last twelve months." },
    { slug: "using-ai-to-prepare-marketing-material", title: "Using AI to prepare listing marketing material", category: "AI for Business Brokers", publishedAt: day(120),
      excerpt: "Where AI helps with teasers and deal books, and where a broker still has to decide.",
      body: "## Draft, then edit\n\nAI is good at a first pass of a teaser or deal book from structured facts.\n\n## Keep the facts yours\n\nEvery number and claim should come from the seller's documents and be checked before it goes out.\n\n## Protect confidentiality\n\nNever put the company name or identifying details in anything that leaves your control." },
  ]);

  console.log(`Seeded. Sign in with george+prod@tupelosmb.com / ${PASSWORD}`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
