/**
 * The camera locked to the head (the Headline look): the picture is cropped `zoom` times in, and the crop moves with
 * the head, so the head stays near one point of the frame (where the look's words were laid out around it) while the
 * person talks and moves.
 *
 * The head is found in every frame of the cut-out (look.ts lockPoint, 10 to 15 a second). Frames where nobody was found
 * take the head from the frames either side. The path is then smoothed, never across a cut (a new shot is a new
 * framing, so the crop jumps with it on the cut's first frame): a running median against the cut-out's flicker, then a
 * blur that doesn't lag (the whole path is known) wide enough that the camera follows how the person drifts, leans and
 * settles, not every gesture, nod or flicker of a cut-out that loses a pale scarf against a pale wall. It follows 90% of
 * that drift, and eases into the edges of the picture rather than stopping dead at them. The crop's edges become
 * expressions of t, straight pieces as motion.ts writes a followed crop, for the picture with the cut-out in its alpha,
 * so the person and the cut-out move as one.
 *
 * A head shot near the top of the frame (a selfie held high) leaves a giant word no room above it, and the zoom only
 * pushes it higher. So the camera holds it lower, on rows of fill added above the picture (lockFrame; look.ts colours
 * them from the picture's top corners and fades them into it).
 *
 * Pure: no Node imports.
 */
import { ffSum } from "./ffexpr";
import { fitAnchors, rampTerms } from "./motion";
import type { HeadBox } from "./segment";

export interface HeadLock {
  /** The crop, in pixels of the picture: its size (even) and its left and top edges, expressions of t (unquoted). */
  w: number;
  h: number;
  x: string;
  y: string;
  /** Rows of fill above the picture the crop's top edge counts from (pixels, even; 0: none). */
  pad: number;
}

/** The giant word's room: the head's top as the locked camera shows it (a fraction of the height), at the least. */
const HEADROOM = 0.16;
/** At most this much fill (a fraction of the height) goes above the picture to make that room. */
const MAX_PAD = 0.14;
/** How far the crop can still rise with the head when it sits on fill (a fraction of the height). */
const RISE = 0.02;

const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);
/** The head's top (a fraction of the height), estimated from its width where it wasn't measured. */
const headTop = (h: HeadBox, W: number, H: number) => h.top ?? Math.max(0, h.y - (h.w * W * 0.62) / H);

export interface LockFrame {
  /** The crop's size (pixels of the picture, even). */
  cw: number;
  ch: number;
  /** Where the head is held (fractions of the frame): where it usually is across, as low as leaves a word room. */
  x: number;
  y: number;
  /** Rows of fill added above the picture (pixels, even): 0 when the head has room as it was shot. */
  pad: number;
}

/**
 * Where the locked camera holds the head, and what that takes: where the head usually is, at the zoom; or, when the
 * zoomed head's top would come within HEADROOM of the frame's top, lower, on fill added above the picture (at most
 * MAX_PAD of the height), the crop resting a little way into the fill so it can still rise with the head.
 */
export function lockFrame(head: HeadBox, zoom: number, W: number, H: number): LockFrame {
  const cw = Math.min(W, even(W / Math.max(1, zoom)));
  const ch = Math.min(H, even(H / Math.max(1, zoom)));
  const want = HEADROOM + (head.y - headTop(head, W, H)) * (H / ch);
  if (want <= head.y) return { cw, ch, x: head.x, y: head.y, pad: 0 };
  const pad = Math.min(even(MAX_PAD * H), even(want * ch - head.y * H + RISE * H));
  return { cw, ch, x: head.x, y: Math.min(want, (head.y * H + pad - RISE * H) / ch), pad };
}

/** The head as the locked camera shows it: held where lockFrame puts it, at the crop's size. */
export function lockedHead(h: HeadBox, zoom: number, W: number, H: number): HeadBox {
  const f = lockFrame(h, zoom, W, H);
  return { x: f.x, y: f.y, w: Math.min(0.6, (h.w * W) / f.cw), top: Math.max(0, f.y - ((h.y - headTop(h, W, H)) * H) / f.ch) };
}

/** The running median's half width, in samples: a frame or two where the cut-out flickers never moves the camera. */
const MEDIAN_HALF = 2;
/** The blur's spread, in seconds: calmer up and down, where heads nod and the top of the head is the hardest to find. */
const SPREAD = { x: 0.3, y: 0.6 };
/** How much of the head's drift the camera takes up: a little life left in, and less of a pull at the picture's edge. */
const STRENGTH = 0.9;
/** Where the crop starts easing into the picture's edge: this share of its room from either end, at most 3% of the frame. */
const KNEE = { share: 0.25, most: 0.03 };
/** How far the straight pieces may stray from the smoothed path (pixels of the picture), and how many there may be. */
const TOLERANCE = 0.6;
const MAX_PIECES = 160;
/** The crop jumps this long before a cut (seconds): between the cut's frame and the one before it, at any frame rate. */
const BEFORE_CUT = 0.008;

/** A path with gaps (null) filled in a straight line from the values either side, held at its ends; all gaps: `fallback`. */
export function fillGaps(v: ReadonlyArray<number | null>, fallback: number): number[] {
  const known = v.flatMap((x, i) => (x === null || !Number.isFinite(x) ? [] : [i]));
  if (!known.length) return v.map(() => fallback);
  return v.map((x, i) => {
    if (x !== null && Number.isFinite(x)) return x;
    const after = known.find((k) => k > i);
    const before = [...known].reverse().find((k) => k < i);
    if (before === undefined) return v[after!]!;
    if (after === undefined) return v[before]!;
    const a = v[before]!;
    const b = v[after]!;
    return a + ((b - a) * (i - before)) / (after - before);
  });
}

/** The running median over 2·half+1 samples (the window shrinks at the ends). */
export function runningMedian(v: readonly number[], half: number): number[] {
  return v.map((_, i) => {
    const r = Math.min(half, i, v.length - 1 - i);
    const w = v.slice(i - r, i + r + 1).sort((a, b) => a - b);
    return w[w.length >> 1]!;
  });
}

/**
 * A Gaussian blur over `sigma` samples. Past the ends the path continues as its mirror image turned about the end
 * value, so a head moving steadily at the start or end of a shot isn't pulled back toward where it was.
 */
export function blur(v: readonly number[], sigma: number): number[] {
  const n = v.length;
  if (n < 3 || sigma <= 0) return [...v];
  const r = Math.ceil(sigma * 3);
  const kernel = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
  const sum = kernel.reduce((a, b) => a + b, 0);
  const at = (i: number): number => {
    if (i < 0) return 2 * v[0]! - v[Math.min(n - 1, -i)]!;
    if (i > n - 1) return 2 * v[n - 1]! - v[Math.max(0, 2 * (n - 1) - i)]!;
    return v[i]!;
  };
  return v.map((_, i) => kernel.reduce((s, w, k) => s + w * at(i + k - r), 0) / sum);
}

/**
 * `u` kept within [0, max]: unchanged through the middle, then easing into each end over its last `knee` (a tanh
 * curve that meets the straight line smoothly), so a crop pushed hard against the picture's edge slows into it.
 */
export function softLimit(u: number, max: number, knee = max * KNEE.share): number {
  if (max <= 0) return 0;
  const k = Math.min(knee, max / 2);
  if (u < k) return k - k * Math.tanh((k - u) / k);
  if (u > max - k) return max - k + k * Math.tanh((u - (max - k)) / k);
  return u;
}

const fmt = (v: number) => String(Math.round(v * 100) / 100);
const ms = (t: number) => Math.round(t * 1000) / 1000;

/**
 * The locked camera's crop for a whole edit. `heads`: the head in each frame of the cut-out (`fps` a second, from 0),
 * null where nobody was found. `head`: where it usually is (the probe's median head), which lockFrame turns into where
 * it's held and the look laid out its words around. `cuts`: seconds where the picture cuts.
 */
export function headLock(
  heads: ReadonlyArray<HeadBox | null>,
  o: { fps: number; width: number; height: number; zoom: number; head: HeadBox; cuts: readonly number[] },
): HeadLock {
  const W = o.width;
  const H = o.height;
  const f = lockFrame(o.head, o.zoom, W, H);
  const { cw, ch } = f;
  const n = Math.max(1, heads.length);
  // Each cut starts a new stretch at the first sample on or after it.
  const firsts = [...new Set(o.cuts.map((c) => Math.ceil(c * o.fps - 1e-6)).filter((k) => k > 0 && k < n))].sort((a, b) => a - b);
  const bounds = [0, ...firsts, n];
  const cutAt = (k: number) => o.cuts.find((c) => Math.ceil(c * o.fps - 1e-6) === k) ?? k / o.fps;
  // The head's path along one axis, smoothed within each stretch between cuts.
  const path = (pick: (h: HeadBox) => number, anchor: number, sigma: number) =>
    bounds.slice(0, -1).map((a, s) => {
      const raw = Array.from({ length: bounds[s + 1]! - a }, (_, i) => {
        const h = heads[a + i];
        return h ? pick(h) : null;
      });
      return blur(runningMedian(fillGaps(raw, anchor), MEDIAN_HALF), sigma * o.fps);
    });
  const xs = path((h) => h.x, o.head.x, SPREAD.x);
  const ys = path((h) => h.y, o.head.y, SPREAD.y);
  // Enough fill that the crop can follow the head up as high as it goes (a lean in, a closer shot), at least what
  // holding it where it is takes, at most MAX_PAD. More fill never shows more of it: the crop only reaches into it
  // with the head.
  const highest = Math.min(...ys.flat());
  const reach = f.y * ch - (o.head.y + STRENGTH * (highest - o.head.y)) * H + RISE * H;
  const pad = Math.max(f.pad, Math.min(even(MAX_PAD * H), reach > 0 ? even(reach) : 0));
  // One axis of the crop: its edge at `rest` while the head is at `anchor`, moving with the head, within [0, room].
  const axis = (smoothed: number[][], size: number, rest: number, room: number, anchor: number) => {
    const knee = Math.min(room * KNEE.share, size * KNEE.most);
    const stretches = smoothed.map((smooth, s) =>
      smooth.map((v, i): [number, number] => [(bounds[s]! + i) / o.fps, softLimit(rest + STRENGTH * (v - anchor) * size, room, knee)]),
    );
    const terms = [fmt(stretches[0]![0]![1])];
    stretches.forEach((pts, s) => {
      if (s > 0) {
        const prev = stretches[s - 1]!;
        const jump = pts[0]![1] - prev[prev.length - 1]![1];
        if (Math.abs(jump) >= 0.01) terms.push(`${jump < 0 ? "-" : "+"}${fmt(Math.abs(jump))}*gte(t,${ms(cutAt(bounds[s]!) - BEFORE_CUT)})`);
      }
      // Each stretch's share of the pieces; a long or busy one fits more loosely rather than run too long.
      const budget = Math.max(4, Math.round((MAX_PIECES * pts.length) / n));
      let tolerance = TOLERANCE;
      let anchors = fitAnchors(pts, tolerance);
      while (anchors.length > budget) anchors = fitAnchors(pts, (tolerance *= 1.5));
      terms.push(...rampTerms(pts, anchors));
    });
    return ffSum(terms);
  };
  return {
    w: cw,
    h: ch,
    pad,
    x: axis(xs, W, o.head.x * (W - cw), W - cw, o.head.x),
    // Up and down the crop works on the picture with the fill above it: the head at f.y while it's where it usually is.
    y: axis(ys, H, o.head.y * H + pad - f.y * ch, H + pad - ch, o.head.y),
  };
}
