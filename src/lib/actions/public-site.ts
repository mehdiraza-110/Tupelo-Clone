"use server";
import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as s } from "@/db";
import { sendEmail } from "@/lib/email/provider";
import { ingestInquiry } from "@/lib/engine";
import { getPublicListing, recentLeadCount } from "@/lib/site-queries";

export type FormState = { error?: string; done?: boolean };
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

const Sales = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(100), email: z.string().trim().toLowerCase().email("Enter a valid work email").max(200),
  company: z.string().trim().max(150).default(""), phone: z.string().trim().max(40).default(""), message: z.string().trim().max(3000).default(""),
});

/** "Talk to sales". Stored in sales_leads; also emailed to SALES_NOTIFY_EMAIL when set. */
export async function submitSalesLead(_: FormState | undefined, fd: FormData): Promise<FormState> {
  if (str(fd, "website")) return { done: true }; // honeypot: bots fill the hidden field; pretend it worked
  const p = Sales.safeParse({ name: str(fd, "name"), email: str(fd, "email"), company: str(fd, "company"), phone: str(fd, "phone"), message: str(fd, "message") });
  if (!p.success) return { error: p.error.issues[0].message };
  if ((await recentLeadCount("sales")) >= 20) return { error: "We're getting a lot of requests right now. Please try again in a few minutes." };
  const db = await getDb();
  await db.insert(s.salesLeads).values({ ...p.data, source: "sales" });
  const to = process.env.SALES_NOTIFY_EMAIL;
  if (to) {
    const body = `New sales request\n\nName: ${p.data.name}\nEmail: ${p.data.email}\nCompany: ${p.data.company}\nPhone: ${p.data.phone}\n\n${p.data.message}`;
    // Never let a mail failure lose the lead: it's already stored.
    await sendEmail({ to, fromName: "Website", replyTo: p.data.email, subject: `Sales request from ${p.data.name}`, html: `<pre style="font:14px monospace">${body.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>`, text: body }).catch(() => {});
  }
  return { done: true };
}

const Inquiry = z.object({
  firstName: z.string().trim().min(1, "Enter your first name").max(80), lastName: z.string().trim().max(80).default(""),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200), phone: z.string().trim().max(40).default(""),
});

/**
 * A buyer requests details on a published marketplace listing. Runs the same automation as any other lead
 * (NDA email, reminders). The reply is identical whether or not the buyer already inquired, so the form
 * can't be used to discover who's in someone's CRM.
 */
export async function submitMarketplaceInquiry(listingId: string, _: FormState | undefined, fd: FormData): Promise<FormState> {
  if (str(fd, "website")) return { done: true };
  const p = Inquiry.safeParse({ firstName: str(fd, "firstName"), lastName: str(fd, "lastName"), email: str(fd, "email"), phone: str(fd, "phone") });
  if (!p.success) return { error: p.error.issues[0].message };
  const listing = await getPublicListing(listingId);
  if (!listing) return { error: "This listing is no longer available." };
  const db = await getDb();
  const [co] = await db.select({ orgId: s.companies.orgId }).from(s.companies).where(eq(s.companies.id, listingId));
  if (!co) return { error: "This listing is no longer available." };
  const [{ n }] = await db.select({ n: count() }).from(s.inquiries).where(and(eq(s.inquiries.companyId, listingId), eq(s.inquiries.source, "Marketplace"), gte(s.inquiries.createdAt, new Date(Date.now() - 60_000))));
  if (n >= 15) return { error: "This listing is getting a lot of interest right now. Please try again in a minute." };
  const r = await ingestInquiry({ orgId: co.orgId, companyId: listingId, ...p.data, source: "Marketplace" });
  if (!r.ok) return { error: "We couldn't process your request. Please try again." };
  return { done: true };
}
