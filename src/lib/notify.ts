import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { sendEmail } from "@/lib/email/provider";
import { renderEmail } from "@/lib/email/render";
import { appUrl } from "@/lib/env";

import { type NotifyKey } from "@/lib/notify-keys";
import { getOrgBrand } from "@/lib/queries";

const TEXT: Record<NotifyKey, (who: string, co: string) => { subject: string; title: string; body: string }> = {
  newInquiry: (who, co) => ({ subject: `New inquiry on ${co}`, title: "New inquiry", body: `${who} inquired on ${co}.` }),
  ndaSigned: (who, co) => ({ subject: `${who} signed the NDA for ${co}`, title: "NDA signed", body: `${who} signed the NDA for ${co}.` }),
  unlockRequest: (who, co) => ({ subject: `${who} is waiting for files on ${co}`, title: "Unlock request", body: `${who} finished the NDA and buyer profile for ${co}. Approve or deny the file unlock request in the app.` }),
  bounced: (to, campaign) => ({ subject: `Email to ${to} bounced`, title: "Email bounced", body: `An email to ${to} (${campaign}) bounced, so their sequence was stopped.` }),
};

/** Emails the listing's broker (or the org's first admin) about an inquiry event, unless they turned that alert off. Never throws. */
export async function notifyInquiry(inquiryId: string, key: NotifyKey, opts?: { recipientId?: string | null }) {
  try {
    const db = await getDb();
    const [r] = await db.select({ i: s.inquiries, ct: s.contacts, co: s.companies }).from(s.inquiries)
      .innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).innerJoin(s.companies, eq(s.companies.id, s.inquiries.companyId)).where(eq(s.inquiries.id, inquiryId));
    if (!r) return;
    const rid = opts?.recipientId ?? r.co.brokerId;
    let [u] = rid ? await db.select().from(s.users).where(and(eq(s.users.id, rid), eq(s.users.orgId, r.i.orgId))) : [];
    if (!u) [u] = await db.select().from(s.users).where(and(eq(s.users.orgId, r.i.orgId), eq(s.users.role, "admin"))).orderBy(asc(s.users.createdAt)).limit(1);
    if (!u || u.notifyPrefs[key] === false) return;
    const who = `${r.ct.firstName} ${r.ct.lastName}`.trim() || r.ct.email || "A buyer";
    await deliver(u, TEXT[key](who, r.co.name), "/inquiries");
  } catch (e) {
    console.warn("[notify] failed:", e instanceof Error ? e.message : e);
  }
}

/** A campaign email bounced. Goes to the sender, who may have turned it off. */
export async function notifyBounce(senderId: string, toEmail: string, campaignName: string) {
  try {
    const db = await getDb();
    const [u] = await db.select().from(s.users).where(eq(s.users.id, senderId));
    if (!u || u.notifyPrefs.bounced === false) return;
    await deliver(u, TEXT.bounced(toEmail, campaignName), "/campaigns");
  } catch (e) {
    console.warn("[notify] failed:", e instanceof Error ? e.message : e);
  }
}

async function deliver(u: { id: string; orgId: string; email: string }, t: { subject: string; title: string; body: string }, path: string) {
  const b = await getOrgBrand(u.orgId);
  const { html, text } = renderEmail({ brandName: b?.name ?? "", primary: b?.primary, primaryFg: b?.primaryForeground, title: t.title, body: t.body, ctx: {}, cta: { label: "Open in app", url: `${appUrl()}${path}` }, signature: "", contactId: u.id, unsubscribe: false });
  await sendEmail({ to: u.email, fromName: "Notifications", replyTo: u.email, subject: t.subject, html, text });
}
