import { sql } from "drizzle-orm";
import { db } from "@/db";
import { user, versions } from "@/db/schema";

/**
 * Live numbers for the landing page, counted from the database (never typed in by hand).
 * Hours saved uses the same per-video estimate the "Save time" section shows, so the two always agree.
 */
export const MINUTES_BY_HAND: Array<[string, number]> = [
  ["Finding the best moments", 20],
  ["Cutting and pacing", 20],
  ["Captions", 15],
  ["Motion graphics", 15],
  ["Music and sound", 10],
];
export const MINUTES_SAVED_PER_VIDEO = MINUTES_BY_HAND.reduce((s, [, m]) => s + m, 0);

export interface LiveStats {
  creators: number;
  videos: number;
  hoursSaved: number;
  /** Below this many videos the live site hides the numbers (STATS_MIN_VIDEOS, default 100). */
  threshold: number;
  show: boolean;
}

let cache: { at: number; value: LiveStats } | null = null;

/** Cached for a minute so a busy landing page doesn't count rows on every visit. Never throws. */
export async function liveStats(): Promise<LiveStats | null> {
  if (cache && Date.now() - cache.at < 60_000) return cache.value;
  try {
    const [[u], [v]] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(user),
      // A video counts once it has a finished render (revisions of the same video don't add more).
      db.select({ n: sql<number>`count(distinct ${versions.projectId})::int` }).from(versions),
    ]);
    const videos = v?.n ?? 0;
    const raw = Number(process.env.STATS_MIN_VIDEOS ?? 100);
    const threshold = Number.isFinite(raw) && raw >= 0 ? raw : 100;
    const value: LiveStats = { creators: u?.n ?? 0, videos, hoursSaved: Math.floor((videos * MINUTES_SAVED_PER_VIDEO) / 60), threshold, show: videos >= threshold };
    cache = { at: Date.now(), value };
    return value;
  } catch {
    return null;
  }
}
