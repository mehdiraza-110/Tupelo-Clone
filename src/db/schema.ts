import { sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { boolean, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const orgId = () => uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" });

/** Per-org operational settings. Missing keys use the defaults in src/lib/org-settings.ts. */
export type OrgSettings = {
  /** Days buyers keep data room access after files are released. */ fileAccessDays?: number;
  /** Stamp the buyer's name and a timestamp on every page of PDFs they download. */ watermark?: boolean;
  website?: { enabled?: boolean; headline?: string; intro?: string; contactEmail?: string; showFinancials?: boolean };
};

/** Per-tenant branding. Missing keys fall back to the defaults in src/config/brand.ts. */
export type OrgBrand = { name?: string; tagline?: string; primary?: string; accent?: string; markLetter?: string; supportEmail?: string; logoKey?: string | null; logoVersion?: number };

/** Every business table carries org_id so a white-label tenant is just another org row. */
export const orgs = pgTable("orgs", {
  id: id(), name: text("name").notNull(), slug: text("slug").notNull().unique(),
  timezone: text("timezone").notNull().default("America/New_York"),
  /** Custom host (e.g. crm.clientbrokerage.com) that resolves to this org on the login page. */
  domain: text("domain").unique(), brand: jsonb("brand").$type<OrgBrand>().notNull().default({}),
  /** Secret for POST /api/inbound/inquiry (marketplace lead webhooks). */
  settings: jsonb("settings").$type<OrgSettings>().notNull().default({}),
  inboundKey: text("inbound_key").notNull().$defaultFn(() => randomBytes(24).toString("hex")), createdAt: createdAt(),
});

export const users = pgTable("users", {
  id: id(), orgId: orgId(), email: text("email").notNull().unique(), name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(), role: text("role", { enum: ["admin", "user"] }).notNull().default("user"),
  signature: text("signature").notNull().default(""),
  /** Runs the platform itself (marketing blog, sales leads). Separate from an org's "admin": a white-label client's admin is never one. */
  platformAdmin: boolean("platform_admin").notNull().default(false),
  /** Email alert opt-outs. A missing key means "on" (see src/lib/notify.ts). */
  notifyPrefs: jsonb("notify_prefs").$type<Record<string, boolean>>().notNull().default({}), createdAt: createdAt(),
});

/** A user's connected Gmail / Microsoft mailbox. Tokens are AES-256-GCM encrypted (src/lib/crypto.ts). */
export const mailboxes = pgTable("mailboxes", {
  id: id(), orgId: orgId(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
  provider: text("provider", { enum: ["google", "microsoft"] }).notNull(), email: text("email").notNull(),
  accessToken: text("access_token").notNull(), refreshToken: text("refresh_token").notNull(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  /** "error" after a revoked/failed refresh; sending falls back to the system sender until reconnected. */
  status: text("status", { enum: ["active", "error"] }).notNull().default("active"),
  /** Granted the read scope, so reply detection works. Older connections only have send. */
  canRead: boolean("can_read").notNull().default(false), lastReplyCheck: timestamp("last_reply_check", { withTimezone: true }), lastError: text("last_error"), createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  token: text("token").primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const pipelineStages = pgTable("pipeline_stages", {
  id: id(), orgId: orgId(), pipeline: text("pipeline", { enum: ["companies", "listings", "inquiries"] }).notNull(),
  name: text("name").notNull(), position: integer("position").notNull(),
}, (t) => [index("stages_org_pipeline").on(t.orgId, t.pipeline)]);

export const contacts = pgTable("contacts", {
  id: id(), orgId: orgId(), firstName: text("first_name").notNull(), lastName: text("last_name").notNull().default(""),
  email: text("email"), phone: text("phone").notNull().default(""), type: text("type").notNull().default("Buyer"),
  unsubscribed: boolean("unsubscribed").notNull().default(false), profile: jsonb("profile").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("contacts_org_email").on(t.orgId, t.email)]);

export type ListingConfig = {
  headline?: string; description?: string; tags?: string[];
  marketplaces?: Record<string, { posted: boolean; url?: string; adNumber?: string }>;
  ndaTemplateId?: string | null; buyerProfileFormId?: string | null;
  ndaCampaignId?: string | null; noNdaCampaignId?: string | null; cimCampaignId?: string | null;
  cimFolderIds?: string[]; releaseMode?: "auto" | "manual";
  /** Opt-in: show this listing (headline only, never the company name) on the public marketplace. */
  published?: boolean;
};

export const companies = pgTable("companies", {
  id: id(), orgId: orgId(), name: text("name").notNull(), stage: text("stage").notNull(),
  listingStage: text("listing_stage"), city: text("city").notNull().default(""), industry: text("industry").notNull().default(""),
  leadSource: text("lead_source").notNull().default(""), brokerId: uuid("broker_id").references(() => users.id, { onDelete: "set null" }),
  mainContactId: uuid("main_contact_id").references(() => contacts.id, { onDelete: "set null" }), contactRole: text("contact_role").notNull().default("Main Contact"),
  asking: doublePrecision("asking").notNull().default(0), revenue: doublePrecision("revenue").notNull().default(0),
  cashFlow: doublePrecision("cash_flow").notNull().default(0), ebitda: doublePrecision("ebitda").notNull().default(0),
  listing: jsonb("listing").$type<ListingConfig>().notNull().default({}),
  soldAt: timestamp("sold_at", { withTimezone: true }), createdAt: createdAt(),
}, (t) => [index("companies_org").on(t.orgId)]);

export const tasks = pgTable("tasks", {
  id: id(), orgId: orgId(), title: text("title").notNull(), description: text("description").notNull().default(""),
  dueAt: timestamp("due_at", { withTimezone: true }), assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }), companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  doneAt: timestamp("done_at", { withTimezone: true }), remindedAt: timestamp("reminded_at", { withTimezone: true }),
  morningRemindedAt: timestamp("morning_reminded_at", { withTimezone: true }), createdAt: createdAt(),
});

export const notes = pgTable("notes", {
  id: id(), orgId: orgId(), companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }), text: text("text").notNull(), createdAt: createdAt(),
});

export const dataRoomItems = pgTable("data_room_items", {
  id: id(), orgId: orgId(), companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id"), kind: text("kind", { enum: ["folder", "file"] }).notNull(), name: text("name").notNull(),
  size: integer("size").notNull().default(0), storageKey: text("storage_key"), createdAt: createdAt(),
});

export const inquiries = pgTable("inquiries", {
  id: id(), orgId: orgId(), contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").notNull().references(() => companies.id, { onDelete: "cascade" }),
  source: text("source").notNull().default("Direct"), stage: text("stage").notNull().default("NDA Sent"),
  /** Public, unguessable token used in emailed NDA / data-room links. */
  token: text("token").notNull().unique(), ndaSignedAt: timestamp("nda_signed_at", { withTimezone: true }),
  buyerProfileAt: timestamp("buyer_profile_at", { withTimezone: true }), filesReleasedAt: timestamp("files_released_at", { withTimezone: true }),
  filesExpireAt: timestamp("files_expire_at", { withTimezone: true }), createdAt: createdAt(),
}, (t) => [index("inquiries_org").on(t.orgId), uniqueIndex("inquiries_contact_company").on(t.contactId, t.companyId)]);

export type CampaignStep = { subject: string; title: string; body: string; delayDays: number };

export const campaigns = pgTable("campaigns", {
  id: id(), orgId: orgId(), name: text("name").notNull(),
  type: text("type", { enum: ["Single Listing", "Multiple Listings", "Basic Text", "Sign NDA", "Unlock Files", "Inquiry No NDA"] }).notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  steps: jsonb("steps").$type<CampaignStep[]>().notNull().default([]), listingIds: jsonb("listing_ids").$type<string[]>().notNull().default([]),
  includeUnsubscribe: boolean("include_unsubscribe").notNull().default(true), createdAt: createdAt(),
});

export const enrollments = pgTable("campaign_enrollments", {
  id: id(), orgId: orgId(), campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  inquiryId: uuid("inquiry_id").references(() => inquiries.id, { onDelete: "cascade" }), companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  status: text("status", { enum: ["active", "completed", "paused", "replied", "bounced"] }).notNull().default("active"),
  nextStep: integer("next_step").notNull().default(0), nextSendAt: timestamp("next_send_at", { withTimezone: true }), createdAt: createdAt(),
}, (t) => [
  index("enroll_due").on(t.status, t.nextSendAt),
  // Two partial indexes because NULL inquiry_id values are "distinct" in a plain unique index.
  uniqueIndex("enroll_unique_inquiry").on(t.campaignId, t.contactId, t.inquiryId).where(sql`${t.inquiryId} is not null`),
  uniqueIndex("enroll_unique_marketing").on(t.campaignId, t.contactId).where(sql`${t.inquiryId} is null`),
]);

export const sentEmails = pgTable("sent_emails", {
  id: id(), orgId: orgId(), enrollmentId: uuid("enrollment_id").references(() => enrollments.id, { onDelete: "set null" }),
  campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }), contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }), senderId: uuid("sender_id").references(() => users.id, { onDelete: "set null" }),
  toEmail: text("to_email").notNull(), subject: text("subject").notNull(), html: text("html").notNull(),
  status: text("status", { enum: ["sent", "bounced", "failed"] }).notNull().default("sent"), step: integer("step").notNull().default(1), totalSteps: integer("total_steps").notNull().default(1),
  providerId: text("provider_id"), error: text("error"), sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

export const unlockRequests = pgTable("unlock_requests", {
  id: id(), orgId: orgId(), inquiryId: uuid("inquiry_id").notNull().references(() => inquiries.id, { onDelete: "cascade" }),
  status: text("status", { enum: ["pending", "approved", "denied"] }).notNull().default("pending"), createdAt: createdAt(), resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

export type FormQuestion = { id: string; label: string; source: string; type: string; required: boolean; visibleTo: "all" | "individual" | "institutional" };
export const forms = pgTable("forms", {
  id: id(), orgId: orgId(), name: text("name").notNull(), type: text("type", { enum: ["Contact", "Company Profile", "Buyer Profile"] }).notNull(),
  status: text("status", { enum: ["Public", "Restricted"] }).notNull().default("Restricted"), questions: jsonb("questions").$type<FormQuestion[]>().notNull().default([]), createdAt: createdAt(),
});
export const formResponses = pgTable("form_responses", {
  id: id(), orgId: orgId(), formId: uuid("form_id").notNull().references(() => forms.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }), answers: jsonb("answers").$type<Record<string, unknown>>().notNull().default({}), createdAt: createdAt(),
});

export type EsignBox = { signer: string; page: number; x: number; y: number };
export const esignTemplates = pgTable("esign_templates", {
  id: id(), orgId: orgId(), name: text("name").notNull(), type: text("type").notNull().default("Listing NDA"),
  signers: jsonb("signers").$type<string[]>().notNull().default(["Buyer"]), boxes: jsonb("boxes").$type<EsignBox[]>().notNull().default([]),
  fileName: text("file_name"), storageKey: text("storage_key"), body: text("body").notNull().default(""), status: text("status").notNull().default("Active"), createdAt: createdAt(),
});
export const esignRequests = pgTable("esign_requests", {
  id: id(), orgId: orgId(), templateId: uuid("template_id").notNull().references(() => esignTemplates.id, { onDelete: "cascade" }),
  inquiryId: uuid("inquiry_id").references(() => inquiries.id, { onDelete: "cascade" }), contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  status: text("status", { enum: ["sent", "signed"] }).notNull().default("sent"), signedName: text("signed_name"), signedAt: timestamp("signed_at", { withTimezone: true }),
  audit: jsonb("audit").$type<Record<string, unknown>>().notNull().default({}),
  /** The NDA PDF with the signature stamped on it (only when the template has an uploaded PDF). */
  signedStorageKey: text("signed_storage_key"), createdAt: createdAt(),
});

export const customFields = pgTable("custom_fields", {
  id: id(), orgId: orgId(), scope: text("scope", { enum: ["contact", "company"] }).notNull(), name: text("name").notNull(), fieldType: text("field_type").notNull().default("Single-line Text"),
});
export const leadSources = pgTable("lead_sources", { id: id(), orgId: orgId(), name: text("name").notNull() });
export const contactTypes = pgTable("contact_types", { id: id(), orgId: orgId(), name: text("name").notNull() });

/** Platform-level (not per-org): the marketing site's blog. */
export const posts = pgTable("posts", {
  id: id(), slug: text("slug").notNull().unique(), title: text("title").notNull(), category: text("category").notNull(),
  excerpt: text("excerpt").notNull().default(""), body: text("body").notNull().default(""), draft: boolean("draft").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(), createdAt: createdAt(),
});

/** Platform-level: "Talk to sales" requests from the marketing site. */
export const salesLeads = pgTable("sales_leads", {
  id: id(), name: text("name").notNull(), email: text("email").notNull(), company: text("company").notNull().default(""),
  phone: text("phone").notNull().default(""), message: text("message").notNull().default(""), source: text("source").notNull().default("sales"),
  status: text("status", { enum: ["new", "contacted", "closed"] }).notNull().default("new"), notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});

/** Fixed-window counters (login, webhooks). Postgres-backed so limits hold across server instances. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(), count: integer("count").notNull().default(0), windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

/** Platform-level images uploaded for blog posts. Served publicly at /media/<id>. */
export const media = pgTable("media", {
  id: id(), storageKey: text("storage_key").notNull(), mime: text("mime").notNull(), name: text("name").notNull(), size: integer("size").notNull(), createdAt: createdAt(),
});

/** Marketplace lead emails received at /api/inbound/email, kept for audit and so a re-delivered email isn't processed twice. */
export const inboundEmails = pgTable("inbound_emails", {
  id: id(), orgId: orgId(), messageId: text("message_id").notNull(), fromAddr: text("from_addr").notNull(), subject: text("subject").notNull(),
  status: text("status", { enum: ["created", "duplicate", "ignored", "error"] }).notNull(), detail: text("detail").notNull().default(""), createdAt: createdAt(),
}, (t) => [uniqueIndex("inbound_msg").on(t.orgId, t.messageId)]);
