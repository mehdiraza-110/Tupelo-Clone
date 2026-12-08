DROP INDEX "enroll_unique";--> statement-breakpoint
DELETE FROM "campaign_enrollments" a USING "campaign_enrollments" b
  WHERE a."inquiry_id" IS NULL AND b."inquiry_id" IS NULL
    AND a."campaign_id" = b."campaign_id" AND a."contact_id" = b."contact_id"
    AND (a."created_at", a."id") > (b."created_at", b."id");--> statement-breakpoint
CREATE UNIQUE INDEX "enroll_unique_inquiry" ON "campaign_enrollments" USING btree ("campaign_id","contact_id","inquiry_id") WHERE "campaign_enrollments"."inquiry_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "enroll_unique_marketing" ON "campaign_enrollments" USING btree ("campaign_id","contact_id") WHERE "campaign_enrollments"."inquiry_id" is null;
