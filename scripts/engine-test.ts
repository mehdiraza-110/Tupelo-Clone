/* Run: PGLITE_DIR=/some/tmp/dir npm run db:seed && PGLITE_DIR=/some/tmp/dir npm run test:engine */
import assert from "node:assert/strict";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as s } from "@/db";
import { denyUnlock, eightAmEastern, enrollContacts, getDataRoom, getSignPage, ingestInquiry, processDue, releaseFiles, signNda, submitBuyerProfile } from "@/lib/engine";
import { unsubSig, verifyUnsub } from "@/lib/token";
import { getPost, getPublicListing, listPosts, listPublicListings } from "@/lib/site-queries";
import { getPostForEdit, listAllPosts } from "@/lib/queries";
import { provisionOrg } from "@/lib/provision";
import { emailBrand } from "@/lib/engine";
import { readableOn, resolveBrand } from "@/lib/brand";
import { decrypt, encrypt } from "@/lib/crypto";
import { parseCsv, toCsv } from "@/lib/csv";
import { buildMime, sendViaMailbox } from "@/lib/mailbox/send";
import { notifyInquiry } from "@/lib/notify";
import { createTenant } from "@/lib/tenant";
import { PDFDocument } from "pdf-lib";
import { stampSignature, watermarkPdf } from "@/lib/pdf";
import { parseMarketplaceEmail } from "@/lib/marketplace-email";
import { allow, exhausted } from "@/lib/rate-limit";
import { parseSections, promptFor, renderCimPdf } from "@/lib/cim";
import { generateCimFor } from "@/lib/cim-service";
import { orgSettings } from "@/lib/org-settings";
import { checkReplies, hasReplyFrom } from "@/lib/mailbox/replies";
import { getFile } from "@/lib/storage";
import { listTenants } from "@/lib/queries";

let passed = 0;
const t = async (name: string, fn: () => Promise<void>) => {
  try { await fn(); passed++; console.log("PASS", name); } catch (e) { console.log("FAIL", name, "\n   ", e instanceof Error ? e.message : e); process.exitCode = 1; }
};

async function main() {
  const db = await getDb();
  const [org] = await db.select().from(s.orgs);
  const company = async (name: string) => (await db.select().from(s.companies).where(eq(s.companies.name, name)))[0];
  const emailsTo = (email: string) => db.select().from(s.sentEmails).where(eq(s.sentEmails.toEmail, email)).orderBy(s.sentEmails.sentAt);
  const makeDue = (email: string) => db.execute(sql`UPDATE campaign_enrollments SET next_send_at = date_trunc('milliseconds', now() - interval '1 minute') WHERE status = 'active' AND contact_id IN (SELECT id FROM contacts WHERE email = ${email})`);
  const tokenOf = async (email: string) => (await db.select({ t: s.inquiries.token }).from(s.inquiries).innerJoin(s.contacts, eq(s.contacts.id, s.inquiries.contactId)).where(eq(s.contacts.email, email)))[0].t;

  const auto = await company("Freddy's Coffee Shops & Cafes");   // releaseMode: auto
  const manual = await company("Big Blue Roofing");                // releaseMode: manual
  const underContract = await company("John's Plumbing");          // LOI -> no-NDA path

  await t("unknown Ad # is rejected, nothing is created", async () => {
    const r = await ingestInquiry({ orgId: org.id, marketplace: "BizBuySell", adNumber: "0000000", email: "x@example.com", firstName: "X" });
    assert.equal(r.ok, false);
  });

  await t("inquiry on a listing creates contact + inquiry and sends NDA email #1 immediately", async () => {
    const r = await ingestInquiry({ orgId: org.id, companyId: auto.id, email: "Dana.Buyer@Example.com", firstName: "Dana", lastName: "Buyer", source: "BizBuySell" });
    assert.ok(r.ok && !r.duplicate && r.path === "nda");
    const mails = await emailsTo("dana.buyer@example.com");
    assert.equal(mails.length, 1);
    assert.match(mails[0].subject, /Next steps on/);
    assert.match(mails[0].html, /\/sign\/[A-Za-z0-9_-]{20,}/, "NDA link present");
    assert.match(mails[0].html, /Hi Dana/, "merge field filled");
    assert.equal(mails[0].step, 1); assert.equal(mails[0].totalSteps, 3);
  });

  await t("same buyer inquiring twice does not re-send", async () => {
    const r = await ingestInquiry({ orgId: org.id, companyId: auto.id, email: "dana.buyer@example.com", firstName: "Dana" });
    assert.ok(r.ok && r.duplicate);
    assert.equal((await emailsTo("dana.buyer@example.com")).length, 1);
  });

  await t("scheduler sends follow-up #2 only when due, as a reply", async () => {
    await processDue();
    assert.equal((await emailsTo("dana.buyer@example.com")).length, 1, "not yet due");
    await makeDue("dana.buyer@example.com"); await processDue();
    const mails = await emailsTo("dana.buyer@example.com");
    assert.equal(mails.length, 2); assert.match(mails[1].subject, /^Re: /); assert.equal(mails[1].step, 2);
  });

  const tok = await tokenOf("dana.buyer@example.com");

  await t("sign page exposes NDA + buyer profile questions", async () => {
    const p = await getSignPage(tok); assert.ok(p && p.needsNda && !p.ndaSigned && p.questions.length > 0);
    assert.equal(await getSignPage("nope"), null);
  });

  await t("data room is locked before NDA", async () => { assert.equal((await getDataRoom(tok)).state, "locked"); });

  await t("signing the NDA alone does NOT release files (buyer profile still required)", async () => {
    const r = await signNda(tok, "Dana Buyer", { ip: "1.2.3.4", userAgent: "test" }); assert.ok(r.ok);
    assert.equal((await getDataRoom(tok)).state, "locked");
    const [i] = await db.select().from(s.inquiries).where(eq(s.inquiries.token, tok)); assert.equal(i.stage, "NDA Signed");
    const [req] = await db.select().from(s.esignRequests).where(eq(s.esignRequests.inquiryId, i.id));
    assert.equal(req.status, "signed"); assert.equal((req.audit as { ip: string }).ip, "1.2.3.4");
  });

  await t("buyer profile enforces required questions", async () => {
    const r = await submitBuyerProfile(tok, { "First Name": "Dana" }); assert.equal(r.ok, false);
  });

  await t("completing the profile auto-releases files and starts the CIM sequence", async () => {
    const r = await submitBuyerProfile(tok, { "First Name": "Dana", "Last Name": "Buyer", "Email Address": "dana.buyer@example.com", "Buyer Type": "Individual", "Liquid Net Worth": "500000", "Have you ever filed for bankruptcy?": "No" });
    assert.ok(r.ok, JSON.stringify(r));
    const dr = await getDataRoom(tok); assert.equal(dr.state, "ok");
    if (dr.state === "ok") assert.ok(dr.folders[0].files.length > 0);
    const mails = await emailsTo("dana.buyer@example.com");
    const cim = mails.filter((m) => /Your files for/.test(m.subject)); assert.equal(cim.length, 1);
    assert.match(cim[0].html, /\/dr\//);
  });

  await t("NDA reminder sequence stops once the buyer is done", async () => {
    await makeDue("dana.buyer@example.com"); await processDue();
    const mails = await emailsTo("dana.buyer@example.com");
    assert.equal(mails.filter((m) => /Re: Next steps/.test(m.subject)).length, 1, "no 3rd NDA reminder after signing");
  });

  await t("signing twice is idempotent", async () => { assert.ok((await signNda(tok, "Dana Buyer", { ip: "x", userAgent: "y" })).ok); });

  await t("manual-release listing queues an Unlock Request instead of releasing", async () => {
    const r = await ingestInquiry({ orgId: org.id, companyId: manual.id, email: "manual.buyer@example.com", firstName: "Manny" }); assert.ok(r.ok);
    const mt = await tokenOf("manual.buyer@example.com");
    await signNda(mt, "Manny Buyer", { ip: "1", userAgent: "t" });
    await submitBuyerProfile(mt, { "First Name": "Manny", "Last Name": "B", "Email Address": "manual.buyer@example.com", "Buyer Type": "Individual", "Liquid Net Worth": "1", "Have you ever filed for bankruptcy?": "No" });
    assert.equal((await getDataRoom(mt)).state, "locked");
    const [u] = await db.select().from(s.unlockRequests).innerJoin(s.inquiries, eq(s.inquiries.id, s.unlockRequests.inquiryId)).where(eq(s.inquiries.token, mt));
    assert.equal(u.unlock_requests.status, "pending");
    await releaseFiles(u.inquiries.id);
    assert.equal((await getDataRoom(mt)).state, "ok");
    const [after] = await db.select().from(s.unlockRequests).where(eq(s.unlockRequests.id, u.unlock_requests.id)); assert.equal(after.status, "approved");
    assert.equal((await emailsTo("manual.buyer@example.com")).filter((m) => /Your files for/.test(m.subject)).length, 1);
  });

  await t("denying an unlock request leaves files locked", async () => {
    await ingestInquiry({ orgId: org.id, companyId: manual.id, email: "deny.buyer@example.com", firstName: "Dee" });
    const dt = await tokenOf("deny.buyer@example.com");
    await signNda(dt, "Dee Buyer", { ip: "1", userAgent: "t" });
    await submitBuyerProfile(dt, { "First Name": "Dee", "Last Name": "B", "Email Address": "deny.buyer@example.com", "Buyer Type": "Individual", "Liquid Net Worth": "1", "Have you ever filed for bankruptcy?": "No" });
    const [u] = await db.select().from(s.unlockRequests).innerJoin(s.inquiries, eq(s.inquiries.id, s.unlockRequests.inquiryId)).where(eq(s.inquiries.token, dt));
    await denyUnlock(u.unlock_requests.id);
    assert.equal((await getDataRoom(dt)).state, "locked");
  });

  await t("listing at LOI stage uses the no-NDA path: no NDA link, no e-sign request", async () => {
    const r = await ingestInquiry({ orgId: org.id, companyId: underContract.id, email: "late.buyer@example.com", firstName: "Lee" });
    assert.ok(r.ok && r.path === "no-nda");
    const mails = await emailsTo("late.buyer@example.com"); assert.equal(mails.length, 1);
    assert.doesNotMatch(mails[0].html, /\/sign\//);
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.esignRequests).where(eq(s.esignRequests.inquiryId, r.ok ? r.inquiryId : ""));
    assert.equal(n, 0);
  });

  await t("hard bounce marks enrollment bounced and stops the sequence", async () => {
    await ingestInquiry({ orgId: org.id, companyId: auto.id, email: "gone@bounce.invalid", firstName: "Gone" });
    const mails = await emailsTo("gone@bounce.invalid"); assert.equal(mails[0].status, "bounced");
    const [e] = await db.select().from(s.enrollments).innerJoin(s.contacts, eq(s.contacts.id, s.enrollments.contactId)).where(eq(s.contacts.email, "gone@bounce.invalid"));
    assert.equal(e.campaign_enrollments.status, "bounced");
  });

  await t("unsubscribe signature verifies and tampering is rejected", async () => {
    const id = "11111111-1111-1111-1111-111111111111";
    assert.ok(verifyUnsub(id, unsubSig(id))); assert.ok(!verifyUnsub(id, unsubSig(id).slice(0, -2) + "xx")); assert.ok(!verifyUnsub("22222222-2222-2222-2222-222222222222", unsubSig(id)));
  });

  await t("marketing enrollment skips unsubscribed, no-email and duplicates; sends the rest", async () => {
    const [camp] = await db.select().from(s.campaigns).where(eq(s.campaigns.name, "Newsletter"));
    const [a] = await db.insert(s.contacts).values({ orgId: org.id, firstName: "Ann", email: "ann@example.com", type: "Buyer" }).returning();
    const [b] = await db.insert(s.contacts).values({ orgId: org.id, firstName: "Bob", email: "bob@example.com", type: "Buyer", unsubscribed: true }).returning();
    const [c] = await db.insert(s.contacts).values({ orgId: org.id, firstName: "Cy", type: "Buyer" }).returning();
    const first = await enrollContacts(org.id, camp.id, [a.id, b.id, c.id], new Date());
    assert.deepEqual(first, { enrolled: 1, skippedUnsubscribed: 1, skippedNoEmail: 1, skippedDuplicate: 0 });
    const again = await enrollContacts(org.id, camp.id, [a.id], new Date()); assert.equal(again.skippedDuplicate, 1);
    assert.equal((await emailsTo("ann@example.com")).length, 1); assert.equal((await emailsTo("bob@example.com")).length, 0);
    assert.match((await emailsTo("ann@example.com"))[0].html, /unsubscribe\//);
  });

  await t("cross-org isolation: a campaign from another org can't be enrolled", async () => {
    const [other] = await db.insert(s.orgs).values({ name: "Other", slug: "other" }).returning();
    const [camp] = await db.select().from(s.campaigns).where(eq(s.campaigns.name, "Newsletter"));
    await assert.rejects(() => enrollContacts(other.id, camp.id, [], new Date()), /Campaign not found/);
  });

  await t("email HTML escapes hostile merge/body content", async () => {
    await db.update(s.contacts).set({ firstName: "<script>alert(1)</script>" }).where(eq(s.contacts.email, "late.buyer@example.com"));
    const [camp] = await db.select().from(s.campaigns).where(eq(s.campaigns.name, "Newsletter"));
    const [c] = await db.select().from(s.contacts).where(eq(s.contacts.email, "late.buyer@example.com"));
    await db.update(s.campaigns).set({ steps: [{ subject: "Hi {{firstName}}", title: "", body: "Hello {{firstName}} <img src=x onerror=alert(1)>", delayDays: 0 }] }).where(eq(s.campaigns.id, camp.id));
    await enrollContacts(org.id, camp.id, [c.id], new Date());
    const html = (await emailsTo("late.buyer@example.com")).at(-1)!.html;
    assert.doesNotMatch(html, /<script>/); assert.doesNotMatch(html, /<img src=x/);
  });

  await t("8:00 AM Eastern is computed correctly across DST", async () => {
    assert.equal(eightAmEastern(new Date("2026-07-15T20:00:00Z")).toISOString(), "2026-07-15T12:00:00.000Z"); // EDT = UTC-4
    assert.equal(eightAmEastern(new Date("2026-01-15T20:00:00Z")).toISOString(), "2026-01-15T13:00:00.000Z"); // EST = UTC-5
  });

  await t("task reminders send once at 8 AM ET and once at due time, never twice", async () => {
    const [u] = await db.select().from(s.users).where(eq(s.users.email, "zac@tupelosmb.com"));
    const [task] = await db.insert(s.tasks).values({ orgId: org.id, title: "Reminder test", dueAt: new Date(Date.now() - 60_000), assigneeId: u.id }).returning();
    await processDue(); await processDue();
    const mails = await emailsTo("zac@tupelosmb.com"); assert.equal(mails.length, 0, "reminders go via provider but are not stored in sent_emails");
    const [after] = await db.select().from(s.tasks).where(eq(s.tasks.id, task.id));
    assert.ok(after.remindedAt && after.morningRemindedAt);
  });


  await t("provisioned tenant gets the full starter setup", async () => {
    const r = await provisionOrg({ name: "Acme Brokers", slug: "acme", domain: "crm.acme.test", brand: { primary: "#0b5fff" }, admin: { name: "Alex", email: "alex@acme.test", password: "pw-123456" } });
    const stages = await db.select().from(s.pipelineStages).where(eq(s.pipelineStages.orgId, r.org.id));
    assert.equal(stages.filter((x) => x.pipeline === "inquiries").length, 7);
    const camps = await db.select().from(s.campaigns).where(eq(s.campaigns.orgId, r.org.id));
    assert.deepEqual(camps.map((c) => c.type).sort(), ["Inquiry No NDA", "Sign NDA", "Unlock Files"]);
    assert.equal(r.admin.role, "admin"); assert.equal(r.tempPassword, "pw-123456");
  });

  await t("a tenant runs the whole inquiry flow on its own data, branded as itself, never touching another org", async () => {
    const [acme] = await db.select().from(s.orgs).where(eq(s.orgs.slug, "acme"));
    const camps = await db.select().from(s.campaigns).where(eq(s.campaigns.orgId, acme.id));
    const pick = (t: string) => camps.find((c) => c.type === t)!.id;
    const [tpl] = await db.select().from(s.esignTemplates).where(and(eq(s.esignTemplates.orgId, acme.id), eq(s.esignTemplates.type, "Listing NDA")));
    const [admin] = await db.select().from(s.users).where(eq(s.users.orgId, acme.id));
    const [co] = await db.insert(s.companies).values({ orgId: acme.id, name: "Acme Listing", stage: "Listed", listingStage: "Listed", brokerId: admin.id, listing: { headline: "Acme Widgets", ndaTemplateId: tpl.id, ndaCampaignId: pick("Sign NDA"), cimCampaignId: pick("Unlock Files"), releaseMode: "manual", cimFolderIds: [] } }).returning();
    const r = await ingestInquiry({ orgId: acme.id, companyId: co.id, email: "buyer@acme-flow.test", firstName: "Bea" });
    assert.ok(r.ok && r.path === "nda");
    const mail = (await emailsTo("buyer@acme-flow.test"))[0];
    assert.match(mail.html, /Acme Widgets/); assert.match(mail.html, /· Acme Brokers/, "footer uses the tenant name");
    assert.doesNotMatch(mail.html, /· Tupelo/);
    assert.match(mail.html, /background:#0b5fff;color:#ffffff/, "button uses the tenant primary color with readable text");
    // the other org can't be reached through this org's listing
    const cross = await ingestInquiry({ orgId: org.id, companyId: co.id, email: "x@acme-flow.test", firstName: "X" });
    assert.equal(cross.ok, false);
  });

  await t("email logo is only embedded for an uploaded raster logo, never the built-in SVG", async () => {
    const [acme] = await db.select().from(s.orgs).where(eq(s.orgs.slug, "acme"));
    assert.equal((await emailBrand(acme.id)).logoUrl, undefined);
    await db.update(s.orgs).set({ brand: { ...acme.brand, logoKey: `${acme.id}/00000000-0000-0000-0000-000000000000`, logoVersion: 2 } }).where(eq(s.orgs.id, acme.id));
    assert.match((await emailBrand(acme.id)).logoUrl ?? "", /\/brand\/logo\/.*\?v=2$/);
    assert.equal((await emailBrand(org.id)).logoUrl, undefined, "default org's SVG wordmark is not used in email");
  });

  await t("brand resolution: invalid colors fall back, text color follows contrast, tenants never inherit the default logo", async () => {
    const b = resolveBrand("id", "Zed Co", { primary: "not-a-color", accent: "#123456" }, false);
    assert.equal(b.primary, "#0a0a0a"); assert.equal(b.accent, "#123456"); assert.equal(b.logoUrl, null); assert.equal(b.markLetter, "z");
    assert.equal(b.tagline, ""); assert.equal(b.supportEmail, "", "a tenant never inherits the default brand's tagline or support email");
    assert.equal(readableOn("#ffffff"), "#0a0a0a"); assert.equal(readableOn("#000000"), "#ffffff"); assert.equal(readableOn("#0b5fff"), "#ffffff");
    assert.ok(resolveBrand("id", "Tupelo", {}, true).logoUrl?.endsWith("tupelo.svg"));
  });

  await t("duplicate tenant slug/domain/admin email are rejected by the database", async () => {
    await assert.rejects(() => provisionOrg({ name: "Dup", slug: "acme", admin: { name: "D", email: "d@dup.test" } }));
    await assert.rejects(() => provisionOrg({ name: "Dup2", slug: "dup2", domain: "crm.acme.test", admin: { name: "D", email: "d2@dup.test" } }));
    await assert.rejects(() => provisionOrg({ name: "Dup3", slug: "dup3", admin: { name: "D", email: "alex@acme.test" } }));
  });

  await t("public marketplace exposes only the allowed fields, never the company, contacts or broker", async () => {
    const { rows, total } = await listPublicListings({});
    assert.ok(total > 0 && rows.length > 0);
    const allowed = ["id", "headline", "summary", "industry", "location", "asking", "revenue", "cashFlow", "tags", "underContract", "listedAt"].sort();
    for (const r of rows) assert.deepEqual(Object.keys(r).sort(), allowed);
    const names = (await db.select({ n: s.companies.name }).from(s.companies)).map((x) => x.n);
    const blob = JSON.stringify(rows);
    for (const n of names) assert.ok(!blob.includes(n), `leaked company name: ${n}`);
  });

  await t("only published + active listings are public; unpublishing or selling hides them", async () => {
    const [c] = await db.select().from(s.companies).where(eq(s.companies.name, "Freddy's Coffee Shops & Cafes"));
    assert.ok(await getPublicListing(c.id));
    await db.update(s.companies).set({ listing: { ...c.listing, published: false } }).where(eq(s.companies.id, c.id));
    assert.equal(await getPublicListing(c.id), null, "unpublished");
    await db.update(s.companies).set({ listing: { ...c.listing, published: true }, listingStage: "Sold" }).where(eq(s.companies.id, c.id));
    assert.equal(await getPublicListing(c.id), null, "sold");
    await db.update(s.companies).set({ listing: c.listing, listingStage: c.listingStage }).where(eq(s.companies.id, c.id));
    assert.equal(await getPublicListing("not-a-uuid"), null);
  });

  await t("marketplace filters + pagination are correct and injection-safe", async () => {
    const cheap = await listPublicListings({ max: 1_000_000 }); assert.ok(cheap.rows.every((r) => r.asking <= 1_000_000));
    const asc = await listPublicListings({ sort: "price-asc" }); const p = asc.rows.map((r) => r.asking); assert.deepEqual(p, [...p].sort((a, b) => a - b));
    const evil = await listPublicListings({ location: "%'; DROP TABLE companies; --", industry: "x' OR '1'='1" }); assert.equal(evil.total, 0);
    assert.ok((await db.select().from(s.companies)).length > 0, "table still there");
    const page2 = await listPublicListings({ page: 99 }); assert.equal(page2.rows.length, 0);
  });

  await t("public blog hides drafts and scheduled posts (and their categories); the editor still sees them", async () => {
    const day = (d: number) => new Date(Date.now() + d * 864e5);
    await db.insert(s.posts).values([
      { slug: "t-live", title: "Live", category: "T-Live", body: "x", publishedAt: day(-1) },
      { slug: "t-draft", title: "Draft", category: "T-Draft", body: "x", draft: true, publishedAt: day(-1) },
      { slug: "t-future", title: "Future", category: "T-Future", body: "x", publishedAt: day(7) },
    ]);
    const pub = await listPosts();
    assert.ok(pub.posts.some((p) => p.slug === "t-live")); assert.ok(!pub.posts.some((p) => p.slug === "t-draft" || p.slug === "t-future"));
    assert.ok(pub.categories.includes("T-Live") && !pub.categories.includes("T-Draft") && !pub.categories.includes("T-Future"), "hidden posts don't leak via categories");
    assert.ok(await getPost("t-live")); assert.equal(await getPost("t-draft"), null); assert.equal(await getPost("t-future"), null);
    const all = await listAllPosts(); const fut = all.find((p) => p.slug === "t-future"); assert.ok(all.some((p) => p.slug === "t-draft") && fut?.scheduled);
    const d = await db.select().from(s.posts).where(eq(s.posts.slug, "t-draft")); assert.ok(await getPostForEdit(d[0].id)); assert.equal(await getPostForEdit("nope"), null);
  });

  await t("post slugs are unique and sales leads default to status new", async () => {
    await assert.rejects(() => db.insert(s.posts).values({ slug: "t-live", title: "Dup", category: "x" }));
    const [l] = await db.insert(s.salesLeads).values({ name: "L", email: "l@x.co" }).returning(); assert.equal(l.status, "new"); assert.equal(l.notes, "");
  });

  await t("mailbox tokens are encrypted, tamper-evident and unreadable without the key", async () => {
    const blob = encrypt("ya29.secret-token");
    assert.ok(!blob.includes("secret")); assert.equal(decrypt(blob), "ya29.secret-token"); assert.notEqual(encrypt("a"), encrypt("a"));
    const bad = blob.slice(0, -2) + (blob.endsWith("AA") ? "BB" : "AA"); assert.throws(() => decrypt(bad));
  });

  await t("MIME builder blocks header injection and encodes non-ASCII", async () => {
    const m = buildMime("me@x.co", "Zoë", { to: "a@b.co\r\nBcc: evil@x.co", fromName: "Zoë", replyTo: "me@x.co", subject: "Héllo\r\nBcc: evil@x.co", html: "<p>hi</p>", text: "hi" });
    assert.ok(!/^Bcc:/mi.test(m)); assert.match(m, /Subject: =\?UTF-8\?B\?/); assert.match(m, /From: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?= <me@x\.co>/);
  });

  await t("a broken or disconnected mailbox falls back to the system sender instead of failing the send", async () => {
    const [u] = await db.select().from(s.users).where(eq(s.users.orgId, org.id));
    const out = { to: "x@example.com", fromName: "N", replyTo: u.email, subject: "s", html: "<p>x</p>", text: "x" };
    assert.equal(await sendViaMailbox(u.id, out), null, "no mailbox -> null");
    await db.insert(s.mailboxes).values({ orgId: org.id, userId: u.id, provider: "google", email: u.email, accessToken: encrypt("a"), refreshToken: encrypt("r"), expiresAt: new Date(Date.now() - 1000), status: "active" });
    assert.equal(await sendViaMailbox(u.id, out), null, "refresh fails (no client credentials) -> null");
    const [mb] = await db.select().from(s.mailboxes).where(eq(s.mailboxes.userId, u.id)); assert.ok(mb.lastError);
    await db.update(s.mailboxes).set({ status: "error" }).where(eq(s.mailboxes.userId, u.id));
    assert.equal(await sendViaMailbox(u.id, out), null, "status=error -> skipped");
    await db.delete(s.mailboxes).where(eq(s.mailboxes.userId, u.id));
  });

  await t("CSV parser handles quotes, commas, CRLF; export defuses formula injection", async () => {
    assert.deepEqual(parseCsv('a,b\r\n"x, y","he said ""hi"""\r\n\r\n'), [["a", "b"], ["x, y", 'he said "hi"']]);
    assert.equal(toCsv(["n"], [["=HYPERLINK(\"http://evil\")"], ["ok"]]).split("\r\n")[1], `"'=HYPERLINK(""http://evil"")"`);
  });

  await t("notification alerts respect per-user opt-outs", async () => {
    const [broker] = await db.select().from(s.users).where(eq(s.users.email, "zac@tupelosmb.com"));
    const [inq] = await db.select().from(s.inquiries).where(eq(s.inquiries.orgId, org.id)).limit(1);
    const seen: string[] = []; const orig = console.log; console.log = (...a: unknown[]) => { seen.push(a.join(" ")); };
    try {
      await db.update(s.companies).set({ brokerId: broker.id }).where(eq(s.companies.id, inq.companyId));
      await notifyInquiry(inq.id, "ndaSigned"); const on = seen.filter((l) => l.includes(`to=${broker.email}`) && l.includes("signed the NDA")).length;
      await db.update(s.users).set({ notifyPrefs: { ndaSigned: false } }).where(eq(s.users.id, broker.id));
      await notifyInquiry(inq.id, "ndaSigned"); const off = seen.filter((l) => l.includes(`to=${broker.email}`) && l.includes("signed the NDA")).length;
      assert.equal(on, 1); assert.equal(off, 1, "no second email after opting out");
    } finally { console.log = orig; await db.update(s.users).set({ notifyPrefs: {} }).where(eq(s.users.id, broker.id)); }
  });

  await t("platform tenant creation validates input, rejects duplicates, and lists admins without platform admins", async () => {
    const ok = await createTenant({ name: "Zeta Brokers", slug: "zeta", adminEmail: "Owner@Zeta.example", adminName: "Z Owner", domain: "crm.zeta.example", primary: "#0b5fff" });
    assert.ok(ok.ok && ok.tempPassword.length >= 8 && ok.inboundKey);
    for (const bad of [{ slug: "zeta" }, { slug: "Bad Slug" }, { slug: "zeta2", adminEmail: "owner@zeta.example" }, { slug: "zeta3", adminEmail: "n@z.example", primary: "blue" }, { slug: "zeta4", adminEmail: "m@z.example", domain: "crm.zeta.example" }, { slug: "zeta5", adminEmail: "nope" }]) {
      const r = await createTenant({ name: "Z", adminEmail: "q@q.example", ...bad }); assert.equal(r.ok, false, JSON.stringify(bad));
    }
    const rows = await listTenants(); const z = rows.find((r) => r.slug === "zeta");
    assert.ok(z && z.members === 1 && z.admins.length === 1 && z.admins[0].email === "owner@zeta.example" && z.domain === "crm.zeta.example");
    assert.ok(rows.every((r) => !r.admins.some((a) => a.email.startsWith("george+prod"))), "platform admin not listed as a tenant admin");
  });

  const blankPdf = async (pages = 2) => { const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) d.addPage([612, 792]); return Buffer.from(await d.save()); };

  await t("signature stamping and watermarking produce valid PDFs and keep page count", async () => {
    const src = await blankPdf();
    const signed = await stampSignature(src, [{ page: 1, x: 50, y: 80 }, { page: 9, x: 20, y: 20 }], "Zoë Ünïcode 王", new Date(), "Signed electronically");
    assert.equal((await PDFDocument.load(signed)).getPageCount(), 2); assert.ok(signed.length > src.length);
    const wm = await watermarkPdf(src, "Confidential - issued to Dana <d@x.co>"); assert.equal((await PDFDocument.load(wm)).getPageCount(), 2); assert.ok(wm.length > src.length);
    await assert.rejects(() => watermarkPdf(Buffer.from("not a pdf"), "x"));
  });

  await t("signing an NDA with an uploaded PDF stores a stamped copy; the buyer gets the signed copy afterwards", async () => {
    const { putFile } = await import("@/lib/storage");
    const co = await company("Big Blue Roofing"); const l = co.listing as { ndaTemplateId?: string };
    const key = await putFile(org.id, await blankPdf(1));
    await db.update(s.esignTemplates).set({ storageKey: key, fileName: "nda.pdf", boxes: [{ signer: "Buyer", page: 1, x: 40, y: 85 }] }).where(eq(s.esignTemplates.id, l.ndaTemplateId!));
    const r = await ingestInquiry({ orgId: org.id, companyId: co.id, email: "stamp.buyer@example.com", firstName: "Stamp", lastName: "Buyer" }); assert.ok(r.ok);
    const tok = await tokenOf("stamp.buyer@example.com");
    const { getNdaFile } = await import("@/lib/engine");
    assert.equal((await getNdaFile(tok))?.name, "nda.pdf");
    assert.ok((await signNda(tok, "Stamp Buyer", { ip: "1.2.3.4", userAgent: "t" })).ok);
    const [req] = await db.select().from(s.esignRequests).where(eq(s.esignRequests.inquiryId, r.inquiryId)); assert.ok(req.signedStorageKey, "stamped copy stored");
    assert.equal((await getNdaFile(tok))?.name, "Signed NDA.pdf");
    assert.equal((await PDFDocument.load(await getFile(req.signedStorageKey!))).getPageCount(), 1);
  });

  await t("data room access length and watermark come from org settings (default 14 days)", async () => {
    assert.equal((await orgSettings(org.id)).fileAccessDays, 14);
    await db.update(s.orgs).set({ settings: { fileAccessDays: 30, watermark: true } }).where(eq(s.orgs.id, org.id));
    const o = await orgSettings(org.id); assert.equal(o.fileAccessDays, 30); assert.equal(o.watermark, true);
    await db.update(s.orgs).set({ settings: { fileAccessDays: 99999 } }).where(eq(s.orgs.id, org.id)); assert.equal((await orgSettings(org.id)).fileAccessDays, 365, "clamped");
    await db.update(s.orgs).set({ settings: {} }).where(eq(s.orgs.id, org.id));
  });

  await t("marketplace email parser reads labelled lead emails and refuses what it can't understand", async () => {
    const ok1 = parseMarketplaceEmail({ from: "BizBuySell <leads@bizbuysell.com>", subject: "New inquiry on your listing #1234567", text: "Hello,\nName: Dana Q. Buyer\nEmail: Dana.Buyer@Example.com\nPhone: (555) 123-4567\nListing #: 1234567\nMessage: I'm interested" });
    assert.deepEqual(ok1, { marketplace: "BizBuySell", adNumber: "1234567", email: "dana.buyer@example.com", firstName: "Dana", lastName: "Q. Buyer", phone: "(555) 123-4567" });
    const html = parseMarketplaceEmail({ from: "noreply@bizben.com", subject: "Lead", html: "<p>New lead from BizBen</p><table><tr><td>First Name: Sam</td></tr><tr><td>Last Name: Lee</td></tr><tr><td>E-mail: sam@lee.io</td></tr><tr><td>Ad Number: BB-4421</td></tr></table>" });
    assert.equal(html?.marketplace, "BizBen"); assert.equal(html?.adNumber, "BB-4421"); assert.equal(html?.email, "sam@lee.io"); assert.equal(html?.firstName, "Sam");
    assert.equal(parseMarketplaceEmail({ from: "friend@gmail.com", subject: "lunch?", text: "Listing #: 1234567 Email: a@b.co" }), null, "not from a marketplace");
    assert.equal(parseMarketplaceEmail({ from: "x@bizbuysell.com", subject: "Welcome", text: "Thanks for joining BizBuySell" }), null, "no ad number");
    assert.equal(parseMarketplaceEmail({ from: "x@bizbuysell.com", subject: "Lead", text: "Listing #: 12345\nName: A B" }), null, "no buyer email");
  });

  await t("rate limiter counts per key, resets after the window, and exhausted() only reads", async () => {
    const k = `t:${Date.now()}`;
    assert.ok(await allow(k, 2, 60)); assert.ok(await allow(k, 2, 60)); assert.equal(await allow(k, 2, 60), false);
    assert.equal(await exhausted(k, 2, 60), true); assert.equal(await exhausted(`${k}:other`, 2, 60), false);
    await db.execute(sql`UPDATE rate_limits SET window_start = now() - interval '2 minutes' WHERE key = ${k}`);
    assert.ok(await allow(k, 2, 60), "new window"); assert.equal(await exhausted(k, 2, 60), false);
  });

  await t("CIM: prompt carries only company facts, reply parsing is strict, PDF renders, file lands in the data room", async () => {
    const co = await company("Big Blue Roofing");
    await db.insert(s.notes).values({ orgId: org.id, companyId: co.id, text: "SECRET-INTERNAL-NOTE seller is desperate" });
    const [u] = await db.select().from(s.users).where(eq(s.users.orgId, org.id));
    let seenPrompt = "";
    const r = await generateCimFor(u, co, { generate: async (f) => { seenPrompt = promptFor(f); return parseSections(JSON.stringify([{ heading: "Executive Summary", body: "A roofing company." }, { heading: "Business Overview", body: "To be provided: history." }, { heading: "Financial Summary", body: "Revenue is shown." }])); } });
    assert.ok(!seenPrompt.includes("SECRET-INTERNAL-NOTE") && seenPrompt.includes("Big Blue Roofing"));
    const [file] = await db.select().from(s.dataRoomItems).where(and(eq(s.dataRoomItems.companyId, co.id), eq(s.dataRoomItems.name, r.fileName)));
    assert.ok(file?.storageKey && file.size > 500); assert.equal((await PDFDocument.load(await getFile(file.storageKey))).getPageCount() >= 1, true);
    assert.throws(() => parseSections("sorry I can't"), /expected format/); assert.throws(() => parseSections('[{"heading":"a","body":"b"}]'), /incomplete/);
    assert.ok((await renderCimPdf({ name: "Ünï", industry: "", city: "", asking: 0, revenue: 0, cashFlow: 0, ebitda: 0, headline: "", description: "", tags: [], broker: "B", brokerEmail: "", firm: "" }, Array.from({ length: 6 }, (_, i) => ({ heading: `H${i}`, body: "word ".repeat(900) })))).length > 1000);
  });

  await t("reply detection marks the enrollment replied only when the provider reports a reply", async () => {
    const [u] = await db.select().from(s.users).where(eq(s.users.orgId, org.id));
    const [camp] = await db.select().from(s.campaigns).where(eq(s.campaigns.orgId, org.id)).limit(1);
    const [ct] = await db.insert(s.contacts).values({ orgId: org.id, firstName: "Re", email: "replier@example.com" }).returning();
    const [en] = await db.insert(s.enrollments).values({ orgId: org.id, campaignId: camp.id, contactId: ct.id, status: "active", nextStep: 1, nextSendAt: new Date(Date.now() + 864e5) }).returning();
    await db.insert(s.sentEmails).values({ orgId: org.id, enrollmentId: en.id, senderId: u.id, toEmail: "replier@example.com", subject: "s", html: "x", status: "sent" });
    await db.insert(s.mailboxes).values({ orgId: org.id, userId: u.id, provider: "google", email: u.email, accessToken: encrypt("tok"), refreshToken: encrypt("r"), expiresAt: new Date(Date.now() + 36e5), canRead: true });
    const realFetch = globalThis.fetch; const urls: string[] = [];
    try {
      globalThis.fetch = (async (url: string) => { urls.push(String(url)); return new Response(JSON.stringify({ messages: [] }), { status: 200 }); }) as typeof fetch;
      assert.equal(await checkReplies(), 0); assert.equal((await db.select().from(s.enrollments).where(eq(s.enrollments.id, en.id)))[0].status, "active");
      assert.ok(urls.some((u) => u.includes("gmail.googleapis.com") && u.includes(encodeURIComponent("from:replier@example.com"))));
      await db.update(s.mailboxes).set({ lastReplyCheck: null }).where(eq(s.mailboxes.userId, u.id));
      globalThis.fetch = (async () => new Response(JSON.stringify({ messages: [{ id: "m1" }] }), { status: 200 })) as typeof fetch;
      assert.ok((await checkReplies()) >= 1); assert.equal((await db.select().from(s.enrollments).where(eq(s.enrollments.id, en.id)))[0].status, "replied");
      assert.equal(await hasReplyFrom("google", "t", "bad'address", new Date()), false, "malformed address never reaches the API");
      globalThis.fetch = (async (url: string) => { urls.push(String(url)); return new Response(JSON.stringify({ value: [{ id: "x" }] }), { status: 200 }); }) as typeof fetch;
      assert.equal(await hasReplyFrom("microsoft", "t", "a@b.co", new Date()), true, "graph");
    } finally { globalThis.fetch = realFetch; await db.delete(s.mailboxes).where(eq(s.mailboxes.userId, u.id)); }
  });

  console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
  process.exit(process.exitCode ?? 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
