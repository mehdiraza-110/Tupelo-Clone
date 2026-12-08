# Tupelo CRM

Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind v4 + Drizzle ORM (Postgres).

```
npm run dev          # http://localhost:3000, redirects to /login
npm run db:seed      # wipe + reseed the dev DB (stop `npm run dev` first)
npm run test:engine  # flow-engine tests (use a throwaway DB, see below)
npm run build
```

Sign in with `george+prod@tupelosmb.com` / `tupelo-dev` (admin). Also `zac@tupelosmb.com` (admin) and `sam@tupelosmb.com` (user). All use the same dev password; override with `SEED_PASSWORD`.

## Database
- No `DATABASE_URL`: embedded Postgres (PGlite) in `./.data/pglite`. Zero setup. Only one process may open it at a time, so stop the dev server before seeding or running tests.
- `DATABASE_URL=postgres://...`: real Postgres. Migrations in `./drizzle` run automatically on first connection.
- Schema change: edit `src/db/schema.ts`, then `npm run db:generate`.
- Tests on a throwaway DB: `PGLITE_DIR=/tmp/x/pglite npm run db:seed && PGLITE_DIR=/tmp/x/pglite npm run test:engine`.

## Environment
| Var | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | Postgres connection | embedded PGlite |
| `APP_URL` | Base URL used in emailed links | `http://localhost:3000` |
| `APP_SECRET` | Signs unsubscribe links. **Required in production** | dev-only constant |
| `RESEND_API_KEY`, `EMAIL_FROM` | Real email sending | unset = "dev" provider (stores + logs, sends nothing) |
| `CRON_SECRET` | Bearer token for `POST /api/cron/tick` | unset = endpoint disabled |
| `ENABLE_SCHEDULER=0` | Disable the in-process 60s scheduler (use cron on serverless) | on |
| `MARKETING_HOSTS` | Hosts that serve the marketing site at `/` (others go to `/login`) | any host |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Connect Gmail" (Settings > User > Email). Redirect URI: `{APP_URL}/api/mailbox/google/callback` | button disabled |
| `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` | "Connect Microsoft". Redirect URI: `{APP_URL}/api/mailbox/microsoft/callback`. Tenant defaults to `common` | button disabled |
| `ANTHROPIC_API_KEY`, `CIM_MODEL` | "Generate CIM" on a company (model defaults to `claude-sonnet-5-5`) | button shows "AI isn't set up" |
| `UPLOAD_DIR` | Where uploaded files live | `./.data/uploads` |
| `SALES_NOTIFY_EMAIL` | Where Talk-to-Sales requests are emailed | stored only |

## How the flow works
1. **Inquiry in**: `Inquiries > Add inquiry`, or `POST /api/inbound/inquiry` with `x-api-key: <org inbound key>` and `{marketplace, adNumber, email, firstName}`. The Ad # is matched to a listing.
2. **NDA path** (listing stage Listed): creates contact + inquiry, sends the NDA campaign's step 1 immediately with a signing link, schedules reminders. **No-NDA path** (LOI / Escrow / Purchase Agreement): sends the Inquiry No NDA message instead.
3. **Buyer** opens `/sign/<token>` (no login), signs and fills the Buyer Profile. Reminders stop.
4. **Release**: automatic -> files unlock and the CIM campaign starts; manual -> an Unlock Request appears for the broker.
5. **Data room** `/dr/<token>` lists the files, valid 14 days.
6. **Scheduler** (`src/instrumentation.ts`) sends due follow-ups and task reminders (8:00 AM ET and at due time) every minute. Marketing sends are capped at 400 per broker per rolling 24h.

## Marketing site (public, no login)
`/` home, `/brokers` + six tool pages, `/buyers`, `/sellers`, `/marketplace/listings` (+ detail), `/blog` (+ posts), `/sales`, legal pages, `sitemap.xml`, `robots.txt`. Copy lives in `src/site/content.ts` ("{brand}" becomes the brand name); sections are in `src/components/site/`.

- **Marketplace** is real: it lists *your* published listings (Listing tab > "Publish to the public marketplace"; needs a headline and description). Visitors see headline, description, industry, location and financials only. **Never** the company name, contacts, files or broker (enforced by one return type and covered by tests). "Request details" runs the normal NDA flow with source "Marketplace". The confirmation message is identical whether or not the buyer already inquired.
- **Talk to Sales** stores requests in `sales_leads` (honeypot + 20/min cap) and emails `SALES_NOTIFY_EMAIL` when set. Manage them at **/platform/leads** (status New/Contacted/Closed, internal notes, delete).
- **Blog** posts are rows in `posts` (platform-level, not per tenant). Seeded with four sample posts. Write and edit them at **/platform/blog**: drafts, scheduled posts (future date), live preview, unique slugs, delete. Bodies are plain text (blank-line paragraphs, `## ` headings) and are never rendered as HTML. Drafts and scheduled posts never reach the public blog, its categories, or the sitemap.
- **Customer proof is OFF.** The reference site's "Trusted by" logos and testimonials belong to someone else's customers. Showing them would imply endorsements you may not have. The logo strip and real testimonials are gated by `src/site/proof-config.ts` (`SHOW_CUSTOMER_PROOF = false`), and the testimonials shown are obvious samples. Put your own logos (`/public/logos`) and permissioned quotes (`src/site/testimonials.ts`), then flip the flag.
- **Terms and Privacy are placeholders** with a visible notice. Have counsel write them; don't copy another company's.
- **White-label domains:** set `MARKETING_HOSTS` (e.g. `www.yourproduct.com`). On any other host, `/` redirects straight to `/login` in the proxy, so a client's customers never see your marketing page. Without it, a DB lookup does the redirect after the page starts streaming.
- Images in `public/marketing` and the logo in `public/brand` came from the reference site; replace them with your own before launch.

## Platform admin (you, the operator)
`/platform/leads` and `/platform/blog` are only for users with the **platform admin** flag, which is separate from an org's "admin". A white-label client's admin (or any org admin) gets a plain 404 there and sees no Platform links. Every action re-checks the flag on the server.
- The seed makes `george+prod@tupelosmb.com` a platform admin.
- Grant or revoke: `npm run platform:grant -- --email you@company.com [--revoke]` (stop the dev server first when using the embedded DB).
- Tenant admins created by `tenant:create` and invited members are never platform admins.

## White-labeling (multi-tenant)
Each client is an `orgs` row. Branding is resolved at request time, not build time.

- **Create a client:** `npm run tenant:create -- --name "Acme Brokers" --slug acme --admin-email owner@acme.com --admin-name "Alex Owner" --domain crm.acme.com --primary "#0b5fff"`. Prints a one-time admin password and the inbound webhook key. The new org starts with pipeline stages, the three automated campaigns, an NDA template and a Buyer Profile form (same as the demo org, via `src/lib/provision.ts`).
- **Domain:** point `crm.acme.com` at this app. The login page picks the org by host and shows its brand. Locally, `acme.localhost:3000` works with no setup.
- **What a tenant controls** (Settings > Branding, admins only): company name, mark letter, tagline, support email, primary + accent color (text color is chosen automatically for contrast), logo (PNG/JPG/WebP up to 1 MB, checked by content; SVG is refused). Applies to the app, login, buyer pages (`/sign`, `/dr`, `/f`, unsubscribe) and emails (footer name, button color, logo).
- **Never leaks the original brand:** a tenant without a logo shows its name as text, and its tagline/support email start blank. Only the `tupelo` org keeps the built-in logo.
- **Isolation:** every query and action is scoped by `org_id`; a tenant admin can't see or fetch another org's records or files (covered by tests).
- Defaults live in `src/config/brand.ts`. Emails never embed SVG logos (mail clients block them).
- Not built: a platform admin UI (tenants are created with the CLI), custom email sending domains per tenant, per-tenant browser tab titles, billing per tenant.

## Security notes
- Sessions: random token in an httpOnly cookie, stored server-side, 14 days. Passwords: scrypt.
- `src/proxy.ts` is only an optimistic cookie check; real auth + org scoping is in `src/lib/auth.ts` and every server action.
- Buyer links carry 24-byte random tokens. Unsubscribe links are HMAC-signed and need a button click (no GET side effects).
- Stored email HTML is shown in a fully sandboxed iframe.
- Known gap: no rate limiting on login or the inbound webhook yet.

## Storage
Uploads go to local disk (`UPLOAD_DIR`, default `./.data/uploads`) behind `src/lib/storage.ts` (put/get/remove). Allowlisted types only (PDF, Word, Excel, CSV, TXT, PNG, JPG), 25 MB max, PDFs must start with `%PDF-`. Downloads are always `attachment` + `nosniff` (NDA PDFs are `inline`). **Local disk doesn't survive serverless/ephemeral hosts: swap this module for S3/R2 before deploying there.**

## Public surfaces (no login)
`/sign/<token>` NDA + buyer profile, `/dr/<token>` data room, `/f/<formId>` public forms (honeypot + 30/min cap), `/unsubscribe/...`, `POST /api/inbound/inquiry` (API key), `POST /api/cron/tick` (bearer secret).

## What's real vs. not
Real and persisted: dashboard, companies/listings (incl. automation config), contacts, inquiries, unlock requests, email campaigns, sent emails, forms builder + public forms, e-sign templates (PDF upload), data room upload/download, settings (organization, members, pipelines, custom fields, lead sources, contact types, signature, webhook key).

Shown as "Not available yet" in the UI: billing, your-website, data room defaults, imports, downloads, notification toggles, mailbox connection.
Not built: AI CIM builder, Gmail/Microsoft mailbox OAuth, parsing real marketplace emails (use the webhook), owners table, signature stamping onto the PDF (the typed signature + IP + timestamp are recorded as an audit trail; boxes are stored but not rendered onto the PDF), rate limiting on login and the webhook, a platform admin UI for managing tenants (use the CLI), image uploads in blog posts.

## Connected mailboxes, notifications, import/export
- **Mailbox:** each user can connect Gmail or Microsoft 365 (Settings > User > Email). Campaign and follow-up emails then send from their own mailbox (send-only permission; the app never reads inboxes). Tokens are AES-256-GCM encrypted with a key derived from `APP_SECRET`, so **changing `APP_SECRET` disconnects every mailbox**. If a mailbox is revoked or a send fails, that email falls back to the system sender and the user sees "Needs reconnecting".
- **Notifications:** per-user opt-out for new inquiry, NDA signed, unlock request, bounce (`users.notify_prefs`). Task reminders are always on.
- **Billing page** shows plan and usage only; no payment provider is connected.
- **Imports / Downloads** (admin only): CSV import of contacts and companies (5,000 rows, 2 MB, existing records skipped), CSV export of contacts, companies, inquiries. Exports neutralize spreadsheet formulas.

## Added 2026-12-05
- **Postgres:** local database `tupelo` (role `tupelo`), `DATABASE_URL` is in `.env`. Next loads `.env` automatically; scripts do not, so run them with `set -a; . ./.env; set +a; npm run db:seed`. The engine tests pass on both PGlite and real Postgres 17.
- **Rate limiting:** login (30/15 min per IP, 5 failed/15 min per account) and the inbound webhooks (120/min per IP), stored in Postgres (`rate_limits`).
- **Signed NDAs:** when the template has an uploaded PDF, signing stamps the buyer's typed name at the "Buyer" boxes plus an audit footer. Brokers download it from Inquiries ("PDF"); the buyer sees it afterwards. The template editor places boxes on a mock page, so placement is approximate.
- **Data room settings** (Settings > Companies > Data Room): access length (1-365 days, applies to future releases) and a per-download PDF watermark.
- **Your Website** (Settings > Your Website): public listings page at `/l/<org slug>` with the org's branding. Shows only listings marked "Publish to the public marketplace", never company names.
- **Blog images:** "Insert image" in the post editor; stored via `media`, served at `/media/<id>` (PNG/JPG/WebP only, 5 MB).
- **Marketplace emails:** `POST /api/inbound/email` (same key as the lead webhook) parses BizBuySell / BizBen / BusinessBroker.net / DealStream lead emails (Postmark, Mailgun, SendGrid formats). Recent emails and why any were ignored show in Settings > Emails. The parser is heuristic: send real samples to tune it.
- **Reply detection:** with read access granted at connect time, a contact replying to the sender's mailbox stops their drip (`replied`). Only existence is checked, no content is read. Existing connections must reconnect to grant it.
- **CIM builder:** drafts a PDF into the data room's "CIM" folder from the company's facts and listing description (never its notes) via the Anthropic API.
