ALTER TABLE "orgs" ADD COLUMN "domain" text;--> statement-breakpoint
ALTER TABLE "orgs" ADD COLUMN "brand" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ADD CONSTRAINT "orgs_domain_unique" UNIQUE("domain");