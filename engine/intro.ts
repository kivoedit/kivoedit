import type { SubjectBox } from "./cutout";
import { shotDuration, type EDL, type Shot } from "./types";
import { clamp, round3 } from "./util";

/**
 * Character intro (a template effect), the "who's this" opener of viral edits: a beat into the first shot the picture
 * freezes, the frame drops to a dark black-and-white copy of itself, the subject (a person, a car, a product) pops out
 * of it in full colour with a white sticker outline and a soft shadow, and the title slams in on a hit. On the beat
 * the hold ends, the shot plays on from where it froze, and the drop lands.
 *
 * finalizeEdl gives the opening shot room (INTRO_ROOM) and places the freeze (placeIntro: on a beat, held for whole
 * beats), renderShot holds the frame, applyIntro (engine/intro-render.ts) draws the moment over the hold, and
 * graphicsEvents draws the title. This file is pure (no FFmpeg, no models), so the planner and the graphics can use it.
 */

/** Seconds on screen the opening shot needs: a moment of motion, the hold, and a moment of footage after it. */
export const INTRO_ROOM = 3.2;
/** Footage that plays after the hold, before the cut. */
const TAIL = 0.4;

/** Where a shot of D seconds freezes and for how long, on its own clock (beats on the same clock; none = no music). */
export function placeIntro(D: number, beats?: number[]): NonNullable<Shot["intro"]> | null {
  if (beats?.length) {
    const grid = beats.filter((b) => b > 0.05 && b < D);
    if (grid.length < 3) return null;
    const gaps = grid
      .slice(1)
      .map((b, i) => b - grid[i]!)
      .sort((a, b) => a - b);
    const bi = gaps[Math.floor(gaps.length / 2)]!;
    // On the first beat after a moment of motion, held for whole beats: about 1.6 s, two beats at least.
    const i = grid.findIndex((b) => b >= 0.4);
    if (i < 0 || bi < 0.2 || bi > 1.5) return null;
    for (let k = Math.min(8, Math.max(2, Math.round(1.6 / bi))); k >= 2; k--) {
      const end = grid[i + k];
      if (end !== undefined && end <= D - TAIL + 0.01 && end - grid[i]! <= 4) return { at: round3(grid[i]!), hold: round3(end - grid[i]!) };
    }
    return null;
  }
  const hold = Math.min(1.6, D - TAIL - 0.5);
  return hold >= 0.9 ? { at: 0.5, hold: round3(hold) } : null;
}

/** When the intro's hold is on the edit's timeline (the first shot that has one), or null. */
export function introWindow(edl: Pick<EDL, "shots">): { start: number; end: number } | null {
  let t = 0;
  for (const s of edl.shots) {
    if (s.intro) return { start: t + s.intro.at, end: t + s.intro.at + s.intro.hold };
    t += shotDuration(s);
  }
  return null;
}

/**
 * Where the title's centre goes (fraction of the height) for a title block `blockH` tall: above the subject when it
 * fits, else below it, else (a subject that fills the frame) across its lower part, clear of a face.
 */
export function introTitleY(box: SubjectBox | null, blockH: number): number {
  if (!box) return 0.2;
  const need = blockH + 0.05;
  const above = box.y0;
  const below = 1 - box.y1;
  if (above >= need) return clamp(above * 0.5, 0.075 + blockH / 2, above - 0.02 - blockH / 2);
  if (below >= need) return clamp(box.y1 + below * 0.5, box.y1 + 0.02 + blockH / 2, 0.9 - blockH / 2);
  return 0.74;
}
