import type { Aspect } from "./types";

/**
 * What each platform accepts for a short video. Used only to tell people where a finished video fits; it never changes
 * the render. Limits move, so these are deliberately conservative: re-check them against each platform's own help page
 * before relying on a number here (last reviewed November 2026).
 */
export interface PlatformSpec {
  id: string;
  name: string;
  aspects: Aspect[];
  /** Longest video that is still treated as a short on that platform, in seconds. */
  maxSeconds: number;
  /** Shortest side in pixels that still looks sharp there. */
  minShortSide: number;
}

export const PLATFORMS: PlatformSpec[] = [
  { id: "tiktok", name: "TikTok", aspects: ["9:16"], maxSeconds: 600, minShortSide: 720 },
  { id: "reels", name: "Instagram Reels", aspects: ["9:16"], maxSeconds: 180, minShortSide: 720 },
  { id: "shorts", name: "YouTube Shorts", aspects: ["9:16", "1:1"], maxSeconds: 180, minShortSide: 720 },
  { id: "youtube", name: "YouTube", aspects: ["16:9"], maxSeconds: 43_200, minShortSide: 720 },
  { id: "x", name: "X", aspects: ["16:9", "1:1", "9:16"], maxSeconds: 140, minShortSide: 720 },
  { id: "linkedin", name: "LinkedIn", aspects: ["16:9", "1:1", "9:16"], maxSeconds: 600, minShortSide: 720 },
];

export function aspectOf(width: number, height: number): Aspect | null {
  const r = width / height;
  if (Math.abs(r - 9 / 16) < 0.02) return "9:16";
  if (Math.abs(r - 1) < 0.02) return "1:1";
  if (Math.abs(r - 16 / 9) < 0.03) return "16:9";
  return null;
}

/** The platforms a file of this shape and length can be posted to as-is. */
export function platformsFor(width: number, height: number, duration: number): PlatformSpec[] {
  const aspect = aspectOf(width, height);
  if (!aspect) return [];
  return PLATFORMS.filter((p) => p.aspects.includes(aspect) && duration <= p.maxSeconds && Math.min(width, height) >= p.minShortSide);
}
