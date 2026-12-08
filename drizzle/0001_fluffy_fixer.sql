ALTER TABLE "orgs" ADD COLUMN "inbound_key" text DEFAULT md5(random()::text || clock_timestamp()::text) NOT NULL;--> statement-breakpoint
ALTER TABLE "orgs" ALTER COLUMN "inbound_key" DROP DEFAULT;
