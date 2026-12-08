import "server-only";
import { randomBytes } from "node:crypto";
import { getDb, schema as s } from "@/db";
import type { OrgBrand } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { companyStages, inquiryStages, listingStages } from "@/lib/stage-defaults";

export type ProvisionInput = {
  name: string; slug: string; domain?: string | null; brand?: OrgBrand;
  admin: { name: string; email: string; password?: string; signature?: string };
};

/**
 * Creates a complete, ready-to-use org: admin user, pipeline stages, the three automated campaigns
 * (NDA / CIM / no-NDA), an NDA template, a Buyer Profile form and starter lead sources.
 * Used by the seed and by `npm run tenant:create`, so a new client starts from exactly what the demo org has.
 */
export async function provisionOrg(i: ProvisionInput) {
  const db = await getDb();
  const [org] = await db.insert(s.orgs).values({ name: i.name, slug: i.slug, domain: i.domain ?? null, brand: i.brand ?? {} }).returning();
  const tempPassword = i.admin.password ?? randomBytes(9).toString("base64url");
  const [admin] = await db.insert(s.users).values({
    orgId: org.id, email: i.admin.email.toLowerCase(), name: i.admin.name, role: "admin", passwordHash: await hashPassword(tempPassword),
    signature: i.admin.signature ?? `Regards,\n${i.admin.name}\n${i.name}\n${i.admin.email}`,
  }).returning();

  const stageRows = ([["companies", companyStages], ["listings", listingStages], ["inquiries", inquiryStages]] as const)
    .flatMap(([pipeline, names]) => names.map((name, position) => ({ orgId: org.id, pipeline, name, position })));
  await db.insert(s.pipelineStages).values(stageRows);

  await db.insert(s.leadSources).values(["Referral", "BizBuySell", "Cold Outreach", "Website", "Direct", "BizBen"].map((name) => ({ orgId: org.id, name })));

  const steps = (items: [string, string, number][]) => items.map(([subject, body, delayDays]) => ({ subject, title: "", body, delayDays }));
  const [ndaCampaign, cimCampaign, noNdaCampaign] = await db.insert(s.campaigns).values([
    { orgId: org.id, name: "NDA Campaign", type: "Sign NDA", steps: steps([
      ["Next steps on {{listingHeadline}}", "Hi {{firstName}},\n\nThanks for your interest in {{listingHeadline}}. To receive the confidential details, please sign the NDA and complete your Buyer Profile.", 0],
      ["", "Hi {{firstName}}, just following up. The NDA takes about two minutes and unlocks the full listing package.", 2],
      ["", "{{firstName}}, last reminder: this listing is moving, and I'd hate for you to miss it. Sign the NDA to continue.", 3]]) },
    { orgId: org.id, name: "CIM Campaign", type: "Unlock Files", steps: steps([
      ["Your files for {{listingHeadline}}", "Hi {{firstName}},\n\nYour NDA is signed. The confidential package for {{listingHeadline}} is ready in the data room.", 0],
      ["", "Do you have any questions about the documents you received?", 3],
      ["", "Do you want to schedule time on my calendar to talk through the numbers?", 4]]) },
    { orgId: org.id, name: "Inquiry No NDA Campaign", type: "Inquiry No NDA", steps: steps([
      ["Thanks for your inquiry on {{listingHeadline}}", "Hi {{firstName}},\n\nThanks for reaching out. This listing is currently under contract, so I'm not sending new confidential details. I'll let you know if that changes.", 0]]) },
  ]).returning();

  const [ndaTemplate] = await db.insert(s.esignTemplates).values([
    { orgId: org.id, name: "Standard NDA", type: "Listing NDA", signers: ["Buyer"], boxes: [{ signer: "Buyer", page: 1, x: 50, y: 78 }],
      body: "NON-DISCLOSURE AGREEMENT\n\nThe undersigned (\"Recipient\") has asked to receive confidential information about a business offered for sale (the \"Business\"). In consideration of receiving that information, Recipient agrees to: (1) keep all information about the Business strictly confidential; (2) use it only to evaluate a possible purchase; (3) not contact the Business's employees, customers or suppliers without the broker's written consent; and (4) return or destroy all materials on request.\n\nThis agreement remains in force for two years from the date signed." },
    { orgId: org.id, name: "List Agreement 101", type: "Listing Agreement", signers: ["Seller", "Broker"], status: "Draft", body: "LISTING AGREEMENT (draft)" },
  ]).returning();

  const buyerQ = (label: string, type = "Single-line Text", required = true, visibleTo: "all" | "individual" | "institutional" = "all") => ({ id: label, label, source: `Contact: ${label}`, type, required, visibleTo });
  const [buyerForm] = await db.insert(s.forms).values([
    { orgId: org.id, name: "NDA Buyer Profile", type: "Buyer Profile", status: "Public", questions: [buyerQ("First Name"), buyerQ("Last Name"), buyerQ("Email Address", "Email"), buyerQ("Phone Number", "Phone Number", false), buyerQ("Buyer Type", "Buyer Type"), buyerQ("Desired Salary", "Currency", false, "individual"), buyerQ("Liquid Net Worth", "Currency", true, "all"), buyerQ("Have you ever filed for bankruptcy?", "Yes/No", true, "individual")] },
    { orgId: org.id, name: "Contact Us", type: "Contact", status: "Public", questions: [buyerQ("First Name"), buyerQ("Last Name"), buyerQ("Email Address", "Email")] },
    { orgId: org.id, name: "Company Profile Questionnaire", type: "Company Profile", status: "Restricted", questions: [buyerQ("Key employees", "Long text", false), buyerQ("Products & services", "Long text", false)] },
  ]).returning();
  return { org, admin, tempPassword, ndaCampaign, cimCampaign, noNdaCampaign, ndaTemplate, buyerForm, steps };
}
