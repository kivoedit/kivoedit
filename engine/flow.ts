import type { PlanContext } from "./plan-common";
import { shotDuration, type Graphic, type Shot } from "./types";
import { clamp, overlap } from "./util";

/**
 * Shot flow: every cut should show the viewer something new.
 *
 * Planners (the AI and the rules alike) like to slice one continuous take into back-to-back pieces — 0.0-0.4,
 * 0.5-0.9, 1.0-1.4 — which plays as a stutter of the same picture, not as a montage. This pass, run on every edit
 * except talking videos (their cuts follow the words) and "keep my cut" edits:
 *  1. montages ("best" order): reorders so neighbouring shots come from different clips wherever the footage allows,
 *     keeping the hook first and the planner's order as far as possible;
 *  2. joins neighbouring pieces of one take that sit almost end to end into a single shot (never when the footage in
 *     between is used elsewhere, which would show it twice);
 *  3. stops one shot from holding the screen too long, keeping its strongest part;
 *  4. gives every jump left inside one take a change of framing (alternating punch-in) so it reads as intended.
 */

/** Pieces of one take at most this far apart (seconds of source) are one shot cut into slices. */
export const JOIN_GAP = 1.2;

export interface FlowOptions {
  /** Story edits (vlogs) keep their recorded order: no reordering, only joins, holds and framing. */
  story: boolean;
  /**
   * Story edits only: put every shot after the hook back in recorded order (clip order, then time). Set when the
   * user gave no instructions of their own, which could ask for a different order ("end on the beach").
   */
  recorded?: Map<string, number>;
  /** Longest one shot may stay on screen (seconds). */
  hold: number;
}

/** Shortest the closing shot may get when the edit is trimmed to length: the payoff needs a moment to land. */
export function endingMin(ctx: PlanContext): number {
  const [lo, hi] = ctx.preset.shotSeconds;
  return Math.max(1.2, (lo + hi) / 2);
}

/** Longest one shot may hold the screen: a little over the vibe's longest normal shot. */
export function maxHold(ctx: PlanContext): number {
  return Math.max(2.2, ctx.preset.shotSeconds[1] + 1);
}

const sameTake = (a: Shot, b: Shot) => a.assetId === b.assetId && Math.abs((a.speed || 1) - (b.speed || 1)) < 0.01;

/**
 * Neighbouring shots from different clips wherever possible. The hook stays first and the planned last shot (the
 * payoff) stays last. Each slot takes, from a different clip than the shot before, the clip with the most shots still
 * to place (counting the closing shot), so no clip is left over to pile up at the end; ties go to the planner's order,
 * and within a clip its shots keep their planned order.
 */
export function interleaveShots(shots: Shot[]): Shot[] {
  if (shots.length < 4) return shots;
  const first = shots[0]!;
  const last = shots[shots.length - 1]!;
  const pool = shots.slice(1, -1);
  const out: Shot[] = [first];
  while (pool.length) {
    const prev = out[out.length - 1]!;
    const counts = new Map<string, number>([[last.assetId, 1]]);
    for (const s of pool) counts.set(s.assetId, (counts.get(s.assetId) ?? 0) + 1);
    let pick: string | null = null;
    let most = 0;
    for (const s of pool) {
      const n = counts.get(s.assetId)!;
      if (s.assetId !== prev.assetId && n > most) {
        most = n;
        pick = s.assetId;
      }
    }
    // Only one clip left and it's the same as the shot before: a jump inside the take (frameJumps reframes it).
    const idx = pick ? pool.findIndex((s) => s.assetId === pick) : 0;
    out.push(pool.splice(idx, 1)[0]!);
  }
  out.push(last);
  return out;
}

/** One shot from neighbouring pieces of the same take that sit almost end to end. */
export function joinSlices(shots: Shot[]): Shot[] {
  const out: Shot[] = [];
  // Which original shot each output shot started from, so "used elsewhere" can skip the pieces being joined.
  const from: number[][] = [];
  shots.forEach((s, i) => {
    const prev = out[out.length - 1];
    if (prev && sameTake(prev, s)) {
      const gap = s.in - prev.out;
      if (gap > -0.05 && gap <= JOIN_GAP) {
        const joined = from[from.length - 1]!;
        const usedElsewhere = shots.some((o, j) => j !== i && !joined.includes(j) && o.assetId === s.assetId && overlap(o.in, o.out, prev.out, s.in) > 0.04);
        if (!usedElsewhere) {
          prev.out = Math.max(prev.out, s.out);
          prev.keepAudio = prev.keepAudio || s.keepAudio;
          joined.push(i);
          return;
        }
      }
    }
    out.push({ ...s });
    from.push([i]);
  });
  return out;
}

/** Trim any shot that holds the screen too long down to its strongest part (around its best moment). */
export function capHolds(shots: Shot[], ctx: PlanContext, hold: number): Shot[] {
  return shots.map((s) => {
    const speed = s.speed || 1;
    // Speech shots stay whole: trimming them would cut a sentence.
    if (shotDuration(s) <= hold + 0.05 || (s.keepAudio && ctx.preset.keepSpeech)) return s;
    const segs = (ctx.analyses.find((a) => a.assetId === s.assetId)?.segments ?? []).filter((g) => overlap(g.start, g.end, s.in, s.out) > 0);
    const best = [...segs].sort((x, y) => y.interest - x.interest)[0];
    const len = hold * speed;
    const centre = best ? clamp(best.bestMoment, s.in, s.out) : (s.in + s.out) / 2;
    const start = clamp(centre - len * 0.4, s.in, s.out - len);
    return { ...s, in: start, out: start + len };
  });
}

/**
 * Story edits keep their footage: a take that runs past the hold is split into two or three framings of the same
 * moment (a cut-in, alternating a punch-in), the way vloggers break up a long take, instead of being trimmed.
 */
export function splitHolds(shots: Shot[], ctx: PlanContext, hold: number): Shot[] {
  const out: Shot[] = [];
  for (const s of shots) {
    const dur = shotDuration(s);
    if (dur <= hold + 0.05 || (s.keepAudio && ctx.preset.keepSpeech)) {
      out.push(s);
      continue;
    }
    const n = Math.ceil(dur / hold);
    const step = (s.out - s.in) / n;
    for (let i = 0; i < n; i++) {
      out.push({ ...s, in: s.in + i * step, out: s.in + (i + 1) * step, transitionIn: i === 0 ? s.transitionIn : "cut", effect: i === 0 ? s.effect : i % 2 ? "punch_in" : "none" });
    }
  }
  return out;
}

/**
 * Never show the same footage twice. Joining and trimming can move a shot onto seconds an earlier shot already shows
 * (the hook, most often), so each shot gives up the part an earlier shot of the same clip uses, keeping its longer
 * side; a shot with too little left is dropped.
 */
export function dedupeFootage(shots: Shot[], minShot = 0.35): Shot[] {
  const out: Shot[] = [];
  for (const raw of shots) {
    const s = { ...raw };
    for (const u of out) {
      if (u.assetId !== s.assetId || overlap(u.in, u.out, s.in, s.out) <= 0.04) continue;
      const before = Math.max(0, u.in - s.in);
      const after = Math.max(0, s.out - u.out);
      if (before >= after) s.out = Math.min(s.out, u.in);
      else s.in = Math.max(s.in, u.out);
    }
    if (shotDuration(s) >= minShot) out.push(s);
  }
  return out;
}

/**
 * A jump inside one take looks like a mistake unless the framing changes, so two still framings of the same take in
 * a row alternate with a punch-in (moving zooms and pans already change the picture).
 */
export function frameJumps(shots: Shot[]): void {
  for (let i = 1; i < shots.length; i++) {
    const a = shots[i - 1]!;
    const b = shots[i]!;
    if (!sameTake(a, b)) continue;
    const still = (e: Shot["effect"]) => e === "none" || e === "punch_in";
    if (still(a.effect) && still(b.effect) && a.effect === b.effect) b.effect = a.effect === "punch_in" ? "none" : "punch_in";
  }
}

/** The whole pass. Returns new shot objects; the input is left untouched. */
export function shotFlow(shots: Shot[], ctx: PlanContext, opts: FlowOptions): Shot[] {
  let list = shots.map((s) => ({ ...s }));
  if (!opts.story) list = interleaveShots(list);
  else if (opts.recorded && list.length > 2) {
    const key = (s: Shot) => (opts.recorded!.get(s.assetId) ?? 0) * 1e6 + s.in;
    list = [list[0]!, ...list.slice(1).sort((a, b) => key(a) - key(b))];
  }
  list = joinSlices(list);
  // Montages trim a long shot to its best part; story edits split it into framings and keep every second.
  list = opts.story ? splitHolds(list, ctx, opts.hold) : capHolds(list, ctx, opts.hold);
  list = dedupeFootage(list);
  frameJumps(list);
  return list;
}

/** Overlays tied to the picture under them: a label names what's on screen, a number or word lands on its shot. */
const PINNED = new Set<Graphic["type"]>(["callout", "number", "emphasis", "list"]);

type Pin = { g: Graphic; assetId?: string; src?: number };

function spansOf(shots: Shot[]) {
  let t = 0;
  return shots.map((s) => {
    const a = t;
    t += shotDuration(s);
    return { s, a, b: t };
  });
}

/** Remember which footage (clip + source second) sits under each pinned overlay in the planned edit. */
export function pinGraphics(graphics: Graphic[], planned: Shot[]): Pin[] {
  const spans = spansOf(planned);
  return graphics.map((g) => {
    if (!PINNED.has(g.type)) return { g };
    const at = spans.find((x) => g.start >= x.a - 1e-6 && g.start < x.b);
    return at ? { g, assetId: at.s.assetId, src: at.s.in + (g.start - at.a) * (at.s.speed || 1) } : { g };
  });
}

/**
 * Put pinned overlays back over their footage in the final edit. An overlay whose footage was cut is dropped: a label
 * over the wrong picture is worse than no label.
 */
export function placeGraphics(pins: Pin[], shots: Shot[]): Graphic[] {
  const spans = spansOf(shots);
  const out: Graphic[] = [];
  for (const p of pins) {
    if (p.assetId === undefined || p.src === undefined) {
      out.push(p.g);
      continue;
    }
    const hit = spans.find((x) => x.s.assetId === p.assetId && p.src! >= x.s.in - 0.05 && p.src! <= x.s.out + 0.05);
    if (!hit) continue;
    const start = hit.a + Math.max(0, p.src - hit.s.in) / (hit.s.speed || 1);
    out.push({ ...p.g, start, end: start + (p.g.end - p.g.start) });
  }
  return out;
}

/** Where a shot belongs in a story edit: after the last shot recorded before it (the hook stays first). */
export function storySlot(shots: Shot[], s: Shot, assetOrder: Map<string, number>): number {
  const key = (x: Shot) => (assetOrder.get(x.assetId) ?? 0) * 1e6 + x.in;
  let at = shots.length;
  for (let i = shots.length - 1; i >= 1; i--) {
    if (key(shots[i]!) <= key(s)) break;
    at = i;
  }
  return Math.max(1, at);
}
