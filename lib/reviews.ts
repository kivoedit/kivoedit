import { and, desc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/db";
import { reviews, versions, projects } from "@/db/schema";
import { newId } from "./id";

/**
 * Reviews are collected in the app from people who have made at least one video, and are only ever shown on the
 * website when the person said yes to that AND an admin approved them. Nothing here is seeded or invented:
 * an empty table means the site simply shows no reviews.
 */

export const ReviewInput = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(10, "Tell us a little more (at least 10 characters).").max(600),
  displayName: z.string().trim().min(2).max(40),
  role: z.string().trim().max(40).optional().transform((v) => v || null),
  consent: z.boolean(),
  /** Show a profile photo next to the review: the one they uploaded, else their account photo (Google sign-in). */
  showPhoto: z.boolean().default(true),
  /** A photo they uploaded themselves, already cropped to a small square JPEG/PNG/WebP in the browser. */
  photo: z
    .string()
    .max(120_000, "That photo is too large. Try a smaller one.")
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "That photo couldn't be read. Try a JPG or PNG.")
    .optional(),
  projectId: z.string().max(40).optional(),
});
export type ReviewInput = z.infer<typeof ReviewInput>;

/** A real review the admin received somewhere else (WhatsApp, email, X…). The admin must confirm it's genuine and allowed. */
export const ImportedReviewInput = z.object({
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(10).max(600),
  displayName: z.string().trim().min(2).max(40),
  role: z.string().trim().max(40).optional().transform((v) => v || null),
  source: z.string().trim().min(2).max(24),
  sourceUrl: z.string().trim().url().max(300).optional().or(z.literal("")).transform((v) => v || null),
  /** Their real photo, only with their permission (e.g. their public profile picture). */
  photoUrl: z.string().trim().url().max(500).optional().or(z.literal("")).transform((v) => v || null),
  confirm: z.literal(true, { message: "Confirm this is their real review and you have permission to show it." }),
});
export type ImportedReviewInput = z.infer<typeof ImportedReviewInput>;

export const REVIEW_STATUSES = ["pending", "approved", "hidden"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface PublicReview {
  id: string;
  rating: number;
  body: string;
  displayName: string;
  role: string | null;
  source: string;
  sourceUrl: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

/** ADMIN_EMAILS="you@example.com,cofounder@example.com" can moderate reviews. */
export function isAdmin(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

/** Has this person finished at least one video? Only they can review ("verified user"). */
export async function hasFinishedVideo(userId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(eq(projects.userId, userId));
  return (row?.n ?? 0) > 0;
}

export async function myReview(userId: string) {
  const [row] = await db.select().from(reviews).where(eq(reviews.userId, userId)).limit(1);
  return row ?? null;
}

/** One review per person: a new one replaces the old one and waits for approval again. */
export async function submitReview(userId: string, input: ReviewInput, accountImage?: string | null) {
  const values = {
    avatarUrl: input.showPhoto ? (input.photo ?? (accountImage?.startsWith("https://") ? accountImage : null)) : null,
    rating: input.rating,
    body: input.body,
    displayName: input.displayName,
    role: input.role,
    consent: input.consent,
    projectId: input.projectId ?? null,
    status: "pending" as const,
    updatedAt: new Date(),
  };
  await db
    .insert(reviews)
    .values({ id: newId("r"), userId, ...values })
    .onConflictDoUpdate({ target: reviews.userId, set: values });
}

/**
 * Approved reviews whose authors agreed to be shown, newest first. Never throws (the landing page must render).
 * Shared within one page render: the landing asks several times (hero, reviews, pricing) and runs one query.
 */
export const publicReviews = cache(async (limit = 30): Promise<PublicReview[]> => {
  try {
    return await db
      .select({ id: reviews.id, rating: reviews.rating, body: reviews.body, displayName: reviews.displayName, role: reviews.role, source: reviews.source, sourceUrl: reviews.sourceUrl, avatarUrl: reviews.avatarUrl, createdAt: reviews.createdAt })
      .from(reviews)
      .where(and(eq(reviews.status, "approved"), eq(reviews.consent, true)))
      .orderBy(desc(reviews.createdAt))
      .limit(limit)
      .then((rows) => rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch (err) {
    // Drizzle's message is just the SQL; the database's own reason is on `cause`.
    const c = (err as { cause?: { message?: unknown; code?: unknown } } | null)?.cause;
    // No database to reach (development without Postgres running): the page renders without reviews either way, so
    // say how to start it, once, instead of an error on every render (Next.js shows each one as an issue).
    if (process.env.NODE_ENV !== "production" && (c?.code === "ECONNREFUSED" || (err as { code?: unknown } | null)?.code === "ECONNREFUSED")) {
      if (!warnedNoDatabase) console.warn("[reviews] no database running, so the site shows no reviews. Start it with `npm run services:up`.");
      warnedNoDatabase = true;
      return [];
    }
    const cause = c ? `${String(c.message ?? c)}${c.code ? ` (${String(c.code)})` : ""}` : null;
    console.error("[reviews] could not load public reviews:", cause ?? (err instanceof Error ? err.message : err));
    return [];
  }
});

/** Said once per process: development without a database (see publicReviews). */
let warnedNoDatabase = false;

/** Adds a real review received elsewhere; it goes live straight away (the admin vouched for it). */
export async function addImportedReview(input: ImportedReviewInput) {
  await db.insert(reviews).values({
    id: newId("r"),
    userId: null,
    rating: input.rating,
    body: input.body,
    displayName: input.displayName,
    role: input.role,
    source: input.source,
    sourceUrl: input.sourceUrl,
    avatarUrl: input.photoUrl,
    consent: true,
    status: "approved",
  });
}

export async function listAllReviews() {
  return db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(500);
}

export async function setReviewStatus(id: string, status: ReviewStatus) {
  await db.update(reviews).set({ status, updatedAt: new Date() }).where(eq(reviews.id, id));
}
