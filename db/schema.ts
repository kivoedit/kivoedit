import { bigint, boolean, index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { JobProfile, JobStep } from "../engine/steps";

const now = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

/* ---------------- Better Auth tables (field names must match Better Auth) ---------------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
  /** free | agent | creator | pro — derived from the active subscription by billing webhooks (or the dev plan switch). */
  plan: text("plan").notNull().default("free"),
  planRenewsAt: timestamp("plan_renews_at", { withTimezone: true }),
  /** Start of the current billing period: paid-plan video quotas count from here. */
  planPeriodStart: timestamp("plan_period_start", { withTimezone: true }),
  /** Customer (user) id at the payment provider (Whop). */
  billingCustomerId: text("billing_customer_id"),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

/* ---------------- KivoEdit ---------------- */

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Untitled video"),
    /** draft | queued | processing | ready | failed */
    status: text("status").notNull().default("draft"),
    /** Latest EditOptions used for this project. */
    options: jsonb("options"),
    currentVersionId: text("current_version_id"),
    thumbKey: text("thumb_key"),
    /** Revisions (prompt edits / fixes) used, counted against the plan's per-video allowance. */
    revisionsUsed: integer("revisions_used").notNull().default(0),
    error: text("error"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("projects_user_idx").on(t.userId, t.createdAt)],
);

export const assets = pgTable(
  "assets",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    mime: text("mime").notNull(),
    /** pending (upload URL issued / link not downloaded yet) | uploaded | failed */
    status: text("status").notNull().default("pending"),
    /** upload | url */
    source: text("source").notNull().default("upload"),
    sourceUrl: text("source_url"),
    error: text("error"),
    position: integer("position").notNull().default(0),
    /** The editor's preview copy (H.264, 720p, a keyframe every half second), made by the worker after the first edit. */
    proxyKey: text("proxy_key"),
    /** What the worker learned about the clip (engine id, size, length, sound, hash, words spoken): lib/preview.ts. */
    meta: jsonb("meta"),
    createdAt: now("created_at"),
  },
  (t) => [index("assets_project_idx").on(t.projectId)],
);

/** Subscriptions mirrored from the payment provider (source of truth = provider webhooks). */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull().default("whop"),
    providerSubscriptionId: text("provider_subscription_id").notNull().unique(),
    providerCustomerId: text("provider_customer_id"),
    productId: text("product_id").notNull(),
    /** creator | pro */
    plan: text("plan").notNull(),
    /** month | year */
    interval: text("interval").notNull(),
    currency: text("currency"),
    /** pending | active | on_hold | paused | cancelled | failed | expired | past_due */
    status: text("status").notNull(),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    /** Timestamp of the newest provider event applied (older, out-of-order events are ignored). */
    lastEventAt: timestamp("last_event_at", { withTimezone: true }),
    /** Provider page where the customer manages this subscription (Whop membership manage_url). */
    manageUrl: text("manage_url"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [index("subscriptions_user_idx").on(t.userId)],
);

/** Every processed webhook (by its webhook-id) so retries are never applied twice. */
export const webhookEvents = pgTable("webhook_events", {
  id: text("id").primaryKey(),
  provider: text("provider").notNull(),
  type: text("type").notNull(),
  receivedAt: now("received_at"),
});

/** Personal API keys for MCP clients (Claude, Cursor, ChatGPT…). Only a SHA-256 hash is stored. */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** First characters, shown in the UI so users can tell keys apart. */
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull().unique(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: now("created_at"),
  },
  (t) => [index("api_keys_user_idx").on(t.userId)],
);

export const versions = pgTable(
  "versions",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    parentId: text("parent_id"),
    /** generate | variation | prompt | fix */
    kind: text("kind").notNull(),
    instruction: text("instruction"),
    options: jsonb("options").notNull(),
    edl: jsonb("edl").notNull(),
    outputKey: text("output_key").notNull(),
    thumbKey: text("thumb_key"),
    duration: real("duration").notNull(),
    planner: text("planner").notNull(),
    costUsd: real("cost_usd").notNull().default(0),
    createdAt: now("created_at"),
  },
  (t) => [index("versions_project_idx").on(t.projectId, t.number)],
);

export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    /** generate | revise */
    type: text("type").notNull(),
    /** queued | running | done | failed */
    status: text("status").notNull().default("queued"),
    payload: jsonb("payload").notNull(),
    priority: integer("priority").notNull().default(0),
    stage: text("stage"),
    message: text("message"),
    progress: real("progress").notNull().default(0),
    /** The edit as planned, before it is rendered: the editor plays it live while the render runs. */
    preview: jsonb("preview"),
    /** Every step as it ran, with its times (engine/steps.ts): the status screen shows them, the time estimates learn from them. */
    steps: jsonb("steps").$type<JobStep[]>(),
    /** All the footage and the planned video, seconds, and what shapes the render's time (engine/steps.ts: JobFacts). */
    inputSeconds: real("input_seconds"),
    outputSeconds: real("output_seconds"),
    profile: jsonb("profile").$type<JobProfile>(),
    /** The last time the editor asked for this job's status (at most every 20 s): someone was watching it. */
    watchedAt: timestamp("watched_at", { withTimezone: true }),
    /** The person pressed Stop (POST /api/jobs/:id/stop): the worker stops the job within a few seconds and refunds it. */
    stopRequestedAt: timestamp("stop_requested_at", { withTimezone: true }),
    attempts: integer("attempts").notNull().default(0),
    error: text("error"),
    lockedBy: text("locked_by"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: now("created_at"),
  },
  (t) => [
    index("jobs_queue_idx").on(t.status, t.priority, t.createdAt),
    index("jobs_project_idx").on(t.projectId),
    // Per-user counts (the Free plan's daily hand-edit allowance).
    index("jobs_user_idx").on(t.userId, t.createdAt),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** user | assistant */
    role: text("role").notNull(),
    text: text("text").notNull(),
    versionId: text("version_id"),
    jobId: text("job_id"),
    createdAt: now("created_at"),
  },
  (t) => [index("messages_project_idx").on(t.projectId, t.createdAt)],
);

/** +1 = a video was made, -1 = refund. Quota = sum for the current period. */
export const usage = pgTable(
  "usage",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: text("project_id"),
    jobId: text("job_id"),
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(),
    /** YYYY-MM (UTC) */
    period: text("period").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("usage_user_period_idx").on(t.userId, t.period)],
);

/**
 * Reviews people leave in the app (one per person; a new one replaces the old and goes back to pending).
 * Only reviews with consent AND approved by an admin (ADMIN_EMAILS) are ever shown on the website.
 */
export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    /** The KivoEdit user who wrote it in the app (null for a real review an admin added from elsewhere). */
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    projectId: text("project_id"),
    /** Where it came from: "app" (written in KivoEdit) or where the admin received it ("WhatsApp", "Email", "X"…). */
    source: text("source").notNull().default("app"),
    /** Link to the original post or message, when there is one. */
    sourceUrl: text("source_url"),
    /** The reviewer's own photo (their Google account picture, or one they allowed us to show). */
    avatarUrl: text("avatar_url"),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    /** The name they chose to show, e.g. "Priya S." */
    displayName: text("display_name").notNull(),
    /** Optional: what they make, e.g. "Fitness creator". */
    role: text("role"),
    /** They agreed to show this review on the website. */
    consent: boolean("consent").notNull().default(false),
    /** pending | approved | hidden */
    status: text("status").notNull().default("pending"),
    createdAt: now("created_at"),
    updatedAt: now("updated_at"),
  },
  (t) => [uniqueIndex("reviews_user_uq").on(t.userId), index("reviews_status_idx").on(t.status, t.createdAt)],
);

/**
 * Sign-in emails sent, one row per email, keyed by a keyed hash of the normalized address (never the address itself).
 * Limits sends per address (lib/email.ts); rows older than two days are swept by the worker.
 */
export const authEmailSends = pgTable(
  "auth_email_sends",
  {
    id: text("id").primaryKey(),
    emailKey: text("email_key").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("auth_email_sends_key_idx").on(t.emailKey, t.createdAt), index("auth_email_sends_created_idx").on(t.createdAt)],
);

/** Sign-in emails sent per UTC day ("2026-12-07") and month ("2026-12"), for the email provider's quota alerts. */
export const emailCounters = pgTable("email_counters", {
  period: text("period").primaryKey(),
  sent: integer("sent").notNull().default(0),
});

/** Each worker process writes here every 30 s (worker/index.ts); /api/health reports the newest. */
export const workerHeartbeats = pgTable("worker_heartbeats", {
  /** hostname:pid */
  workerId: text("worker_id").primaryKey(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  seenAt: timestamp("seen_at", { withTimezone: true }).notNull(),
  /** The job it is running, if any. */
  jobId: text("job_id"),
  /** Free space on the worker's disk (its work folder). */
  diskFreeBytes: bigint("disk_free_bytes", { mode: "number" }),
});

/**
 * Files to remove after a project or a whole account is deleted, carried out by the worker (lib/retention.ts): the
 * storage prefixes once more (the web request already tried, and may have failed), then the worker's own copies (the
 * project's work folder, the cached analyses and transcripts of its clips). A row is deleted once it is done. Worker
 * replicas on one server share one volume, so one pass is enough; a second worker server would need its own pass.
 */
export const cleanupTasks = pgTable(
  "cleanup_tasks",
  {
    id: text("id").primaryKey(),
    projectIds: jsonb("project_ids").$type<string[]>().notNull(),
    /** Storage prefixes to delete, e.g. "u/<user>/p/<project>/" or "u/<user>/". */
    storagePrefixes: jsonb("storage_prefixes").$type<string[]>().notNull().default([]),
    /** Failed attempts so far (an alert goes out after the third). */
    attempts: integer("attempts").notNull().default(0),
    /** project_deleted | account_deleted */
    reason: text("reason").notNull(),
    createdAt: now("created_at"),
  },
  (t) => [index("cleanup_tasks_created_idx").on(t.createdAt)],
);

export type Project = typeof projects.$inferSelect;
export type AssetRow = typeof assets.$inferSelect;
export type Version = typeof versions.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type ReviewRow = typeof reviews.$inferSelect;
