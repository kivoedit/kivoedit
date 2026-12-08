CREATE TABLE "auth_email_sends" (
	"id" text PRIMARY KEY NOT NULL,
	"email_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cleanup_tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"project_ids" jsonb NOT NULL,
	"storage_prefixes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_counters" (
	"period" text PRIMARY KEY NOT NULL,
	"sent" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "worker_heartbeats" (
	"worker_id" text PRIMARY KEY NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"seen_at" timestamp with time zone NOT NULL,
	"job_id" text,
	"disk_free_bytes" bigint
);
--> statement-breakpoint
CREATE INDEX "auth_email_sends_key_idx" ON "auth_email_sends" USING btree ("email_key","created_at");--> statement-breakpoint
CREATE INDEX "auth_email_sends_created_idx" ON "auth_email_sends" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "cleanup_tasks_created_idx" ON "cleanup_tasks" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "jobs_user_idx" ON "jobs" USING btree ("user_id","created_at");