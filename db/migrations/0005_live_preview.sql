ALTER TABLE "assets" ADD COLUMN "proxy_key" text;--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "meta" jsonb;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "preview" jsonb;