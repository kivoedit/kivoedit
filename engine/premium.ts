/**
 * Premium platform enforcement, shared by every look (all nine templates,
 * AI Decides routing into them, and Polish/hand edits through the same
 * renderer + sound designer). The PR20 review (7.5/10, "bad/basic") broke:
 * edge-clipped ticker hero, 1.13s frozen takeover, duplicated text layers,
 * sparse graphics, thin captions, ghost fades. Those defects are banned
 * here in the renderer path, not left to planner taste.
 */
import type { SfxEvent } from "./sfx";

export const ALL_LOOKS = ["headline", "chrome", "notebook", "gilded", "velvet", "poster", "pulse", "glass", "archive"] as const;
export type PremiumLook = (typeof ALL_LOOKS)[number];

/** Hero/banner text never wider than this fraction of frame (7% margins). */
export const PREMIUM_HERO_MAX_WIDTH = 0.86;
/** Full-screen takeover hard cap; subject must return (or stay PiP) after this. */
export const PREMIUM_TAKEOVER_MAX_S = 0.9;
/** A supporting graphic at least this often in a talking edit. */
export const PREMIUM_SUPPORT_EVERY_S = 5;
/** Frozen/static picture longer than this fails premium QC. */
export const PREMIUM_FREEZE_MAX_S = 0.9;
/** Section crossfade ceiling: whip/cut grammar, no ghost dissolve. */
export const PREMIUM_FADE_MAX_S = 0.12;
/** Subtle film finish for every look: fine grain + vignette (depth, not flat). */
export const PREMIUM_FINISH = "format=yuv420p,noise=alls=3:allf=t+u,vignette=angle=PI/5.5";

export interface PremiumBeat {
  kind: string;
  z?: string;
  text: string;
  value?: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

const FULL_SCREEN = new Set(["scene", "page", "orb", "trend"]);
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (s: string) => new Set(norm(s).split(" ").filter(Boolean));
const overlap = (a: PremiumBeat, b: PremiumBeat) => a.start < b.end && b.start < a.end;
/** True when every word of `a` already appears in `b` (card repeating caption). */
const subset = (a: string, b: string) => {
  const aw = words(a), bw = words(b);
  return aw.size > 0 && [...aw].every((w) => bw.has(w));
};

/**
 * Renderer enforcement over a look's beats, identical for all nine looks:
 * - echo/duplicate-outline heroes dropped (same word twice on screen)
 * - full-screen takeovers capped at 0.9s (no frozen empty lower half)
 * - front graphics whose text merely repeats an overlapping caption/hero
 *   lose their text (visual stays); tiny duplicate chips are dropped
 * - beats re-sorted with stable order preserved for equal starts
 */
export function premiumBeats<T extends PremiumBeat>(beats: T[], duration: number): T[] {
  const capped = beats
    .filter((b) => b.kind !== "echo")
    .map((b) => {
      if (!FULL_SCREEN.has(b.kind)) return b;
      const end = Math.min(duration, b.start + PREMIUM_TAKEOVER_MAX_S);
      return end > b.start + 0.2 ? { ...b, end } : b;
    });
  const anchors = capped.filter((b) => b.kind === "say" || b.kind === "big");
  const out: T[] = [];
  for (const b of capped) {
    const dup =
      b.kind !== "say" && b.kind !== "big" && norm(b.text).length > 0 &&
      anchors.some((a) => a !== b && overlap(a, b) && (subset(b.text, a.text) || subset(a.text, b.text)));
    if (dup && b.kind === "chip") continue; // tiny pill repeating the caption: gone
    out.push(dup ? { ...b, text: "" } : b);
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Windows longer than the support cadence with no non-caption graphic. */
export function premiumSupportGaps(beats: PremiumBeat[], duration: number): Array<{ start: number; end: number }> {
  const support = beats.filter((b) => b.kind !== "say").sort((a, b) => a.start - b.start);
  const gaps: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const b of support) {
    if (b.start - cursor > PREMIUM_SUPPORT_EVERY_S) gaps.push({ start: cursor, end: b.start });
    cursor = Math.max(cursor, b.end);
  }
  if (duration > PREMIUM_SUPPORT_EVERY_S && duration - cursor > PREMIUM_SUPPORT_EVERY_S) gaps.push({ start: cursor, end: duration });
  return gaps;
}

/** Premium SFX layer per beat kind: layered, timed to the visual landing. */
const BEAT_SFX: Record<string, Array<{ dt: number; kind: SfxEvent["kind"]; gain: number; priority: number; span?: number }>> = {
  big: [{ dt: 0, kind: "whoosh", gain: 0.7, priority: 2 }, { dt: 0.16, kind: "impact", gain: 0.55, priority: 2 }],
  scene: [{ dt: 0, kind: "riser", gain: 0.8, priority: 3, span: 0.65 }, { dt: 0.22, kind: "impact", gain: 0.9, priority: 3 }],
  page: [{ dt: 0, kind: "whoosh", gain: 0.8, priority: 3 }, { dt: 0.22, kind: "impact", gain: 0.7, priority: 3 }],
  orb: [{ dt: 0, kind: "riser", gain: 0.7, priority: 3, span: 0.65 }, { dt: 0.22, kind: "shine", gain: 0.8, priority: 3 }],
  trend: [{ dt: 0, kind: "riser", gain: 0.7, priority: 3, span: 0.65 }, { dt: 0.22, kind: "number-land", gain: 0.8, priority: 3 }],
  chip: [{ dt: 0, kind: "pop", gain: 0.8, priority: 2 }],
  card: [{ dt: 0, kind: "swoosh", gain: 0.8, priority: 2 }, { dt: 0.14, kind: "pop", gain: 0.6, priority: 1.5 }],
  crowd: [{ dt: 0, kind: "pop", gain: 0.8, priority: 2 }, { dt: 0.3, kind: "shine", gain: 0.7, priority: 1.5 }],
  chart: [{ dt: 0, kind: "swoosh", gain: 0.8, priority: 2 }, { dt: 0.2, kind: "countup", gain: 0.8, priority: 2, span: 0.7 }],
  number: [{ dt: 0, kind: "countup", gain: 0.8, priority: 2, span: 0.55 }, { dt: 0.55, kind: "number-land", gain: 0.85, priority: 2 }],
  list: [{ dt: 0, kind: "swipe", gain: 0.8, priority: 2 }],
  stack: [{ dt: 0, kind: "swipe", gain: 0.8, priority: 2 }],
  steps: [{ dt: 0, kind: "swipe", gain: 0.8, priority: 2 }],
  search: [{ dt: 0, kind: "typing", gain: 0.7, priority: 1.5 }],
  toggle: [{ dt: 0.1, kind: "click", gain: 0.9, priority: 2 }],
  click: [{ dt: 0.1, kind: "click", gain: 0.9, priority: 2 }],
  heading: [{ dt: 0, kind: "whoosh", gain: 0.7, priority: 2 }, { dt: 0.16, kind: "impact", gain: 0.6, priority: 2 }],
  title: [{ dt: 0, kind: "whoosh", gain: 0.7, priority: 2 }, { dt: 0.16, kind: "impact", gain: 0.6, priority: 2 }],
  cta: [{ dt: 0, kind: "notify", gain: 0.9, priority: 2.5 }],
  versus: [{ dt: 0, kind: "swoosh", gain: 0.8, priority: 2 }, { dt: 0.18, kind: "impact", gain: 0.6, priority: 2 }],
  phone: [{ dt: 0, kind: "swoosh", gain: 0.8, priority: 2 }, { dt: 0.14, kind: "pop", gain: 0.6, priority: 1.5 }],
  world: [{ dt: 0, kind: "whoosh", gain: 0.7, priority: 2 }],
  map: [{ dt: 0, kind: "swoosh", gain: 0.8, priority: 2 }],
  timeline: [{ dt: 0, kind: "swipe", gain: 0.8, priority: 2 }],
  pie: [{ dt: 0, kind: "countup", gain: 0.8, priority: 2, span: 0.55 }],
  height: [{ dt: 0, kind: "riser", gain: 0.7, priority: 2, span: 0.55 }],
};

/**
 * Guarantee premium SFX coverage: every visible beat (captions excepted)
 * gets its layered sound if the look's own designer left it silent, scene
 * risers are shortened to land inside the 0.9s takeover, and exact
 * duplicates are removed. Existing look sounds are preserved.
 */
export function premiumSfx(events: SfxEvent[], beats: PremiumBeat[], duration: number): SfxEvent[] {
  const out = events.map((e) => (e.kind === "riser" && (e.span ?? 0) > 0.65 ? { ...e, span: 0.65 } : e));
  for (const b of beats) {
    if (b.kind === "say" || b.kind === "echo") continue;
    const recipe = BEAT_SFX[b.kind];
    if (!recipe) continue;
    if (out.some((e) => Math.abs(e.t - b.start) < 0.35)) continue;
    for (const r of recipe) {
      const t = b.start + r.dt;
      if (t < duration - 0.05) out.push({ t, kind: r.kind, gain: r.gain, priority: r.priority, intensity: "medium", ...(r.span ? { span: r.span } : {}), why: `premium ${b.kind}` });
    }
  }
  const seen = new Set<string>();
  return out
    .filter((e) => {
      const k = `${e.kind}@${Math.round(e.t * 20)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.t - b.t);
}

/** SFX density gate: at least one designed sound per support window. */
export const premiumSfxDensityOk = (events: SfxEvent[], duration: number) =>
  duration <= PREMIUM_SUPPORT_EVERY_S || events.length >= Math.floor(duration / PREMIUM_SUPPORT_EVERY_S);

/** Edge-clipped text gate (width ratio of the widest text layer). */
export const premiumEdgeOk = (widthRatio: number) => widthRatio <= PREMIUM_HERO_MAX_WIDTH;
/** Freeze gate for QC. */
export const premiumFreezeOk = (seconds: number) => seconds <= PREMIUM_FREEZE_MAX_S;
