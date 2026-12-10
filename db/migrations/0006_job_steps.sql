ALTER TABLE "jobs" ADD COLUMN "steps" jsonb;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "input_seconds" real;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "output_seconds" real;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "profile" jsonb;