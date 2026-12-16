import { ffExpr, ffSum, quote as expr } from "./ffexpr";
import { shotDuration, VELOCITY, type Shot } from "./types";

/**
 * How a shot moves: its effect (zooms, pans, shakes), the transition it comes in on, beat bumps and shakes, bar
 * flashes, speech zooms and speed ramps. One description, two readers: renderShot turns it into FFmpeg filters, and
 * the editor's preview evaluates the very same expressions every frame (ffExpr). Pure: no Node imports.
 */

const n3 = (v: number) => v.toFixed(3);

/**
 * How a shot's footage fills the W x H frame before it moves: the crop around the subject (`cx`, `cy`) that is scaled
 * to the frame, or, for blur fill, the whole picture fitted inside (`fit`: its size, centred) over a blurred copy.
 * Source pixels for the crop; output pixels for the fit. `move`: the shot follows the speaker (Shot.track), so the
 * crop's left edge (axis x) or top edge (axis y) changes over its time on screen: an expression of t, in source pixels
 * (rounded down where it's used), that renderShot gives FFmpeg's crop and the preview evaluates every frame; `crop`
 * then holds where it starts.
 */
export interface ShotFraming {
  crop: { x: number; y: number; w: number; h: number };
  fit: { w: number; h: number } | null;
  move?: { axis: "x" | "y"; expr: string };
}

type FramedShot = Pick<Shot, "cx" | "cy" | "fit"> & Partial<Pick<Shot, "track" | "in" | "out" | "speed" | "velocity" | "intro">>;

export function shotFraming(shot: FramedShot, source: { width: number; height: number }, W: number, H: number): ShotFraming {
  const r = W / H;
  const sw = source.width;
  const sh = source.height;
  const clip = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  let crop: ShotFraming["crop"];
  if (sw / sh > r) {
    const w = Math.min(sw, Math.round(sh * r));
    crop = { x: clip(Math.round(shot.cx * sw - w / 2), 0, sw - w), y: 0, w, h: sh };
  } else {
    const h = Math.min(sh, Math.round(sw / r));
    crop = { x: 0, y: clip(Math.round(shot.cy * sh - h / 2), 0, sh - h), w: sw, h };
  }
  // Blur fill: only when the shapes differ enough to matter.
  if (!(shot.fit === "blur" && Math.abs(sw / sh - r) / r > 0.15)) {
    const move = followCrop(shot, crop, sw, sh);
    if (!move) return { crop, fit: null };
    crop[move.axis] = move.start;
    return move.expr ? { crop, fit: null, move: { axis: move.axis, expr: move.expr } } : { crop, fit: null };
  }
  const wide = sw / sh > r;
  return { crop, fit: { w: wide ? W : Math.round((H * (sw / sh)) / 2) * 2, h: wide ? Math.round(W / (sw / sh) / 2) * 2 : H } };
}

/**
 * Where the person is at second `t` of the source clip, from a shot's track (Shot.track): a smooth curve through its
 * points (monotone cubic, so it never swings past them), held at either end.
 */
export function trackAt(track: ReadonlyArray<readonly [number, number]>, t: number): number {
  const n = track.length;
  if (!n) return 0.5;
  if (n === 1 || t <= track[0]![0]) return track[0]![1];
  if (t >= track[n - 1]![0]) return track[n - 1]![1];
  let k = 0;
  while (k < n - 2 && track[k + 1]![0] <= t) k++;
  const gap = (i: number) => Math.max(1e-6, track[i + 1]![0] - track[i]![0]);
  const slope = (i: number) => (track[i + 1]![1] - track[i]![1]) / gap(i);
  // Tangents (Fritsch-Carlson, as in PCHIP): flat where the path turns, else a weighted harmonic mean of the slopes.
  const tangent = (i: number) => {
    if (i === 0) return slope(0);
    if (i === n - 1) return slope(n - 2);
    const a = slope(i - 1);
    const b = slope(i);
    if (a * b <= 0) return 0;
    const w1 = 2 * gap(i) + gap(i - 1);
    const w2 = gap(i) + 2 * gap(i - 1);
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  const h = gap(k);
  const u = (t - track[k]![0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * track[k]![1] + (u3 - 2 * u2 + u) * h * tangent(k) + (-2 * u3 + 3 * u2) * track[k + 1]![1] + (u3 - u2) * h * tangent(k + 1);
}

/** Samples a second of a followed crop's path, and how far (source pixels) the straight pieces may stray from them. */
const FOLLOW_RATE = 15;
const FOLLOW_TOLERANCE = 0.3;

/**
 * The crop following the speaker: its edge along the axis the crop can move, sampled fifteen times a second through the
 * shot's own clock (footageAt: speed, velocity ramp, an intro's hold), then as few straight pieces as stay within a
 * third of a pixel, written as a sum of ramps (ffSum: grouped, so FFmpeg reads any number): edge(t) = p0 + sum of
 * slope_k * clip(t - t_k, 0, d_k). Null when the shot has no track or the crop can't move; `expr` empty when the path
 * stays put (start alone).
 */
function followCrop(shot: FramedShot, crop: ShotFraming["crop"], sw: number, sh: number): { axis: "x" | "y"; start: number; expr: string } | null {
  const track = shot.track;
  if (!track?.length || shot.in === undefined || shot.out === undefined) return null;
  const axis = crop.w < sw ? "x" : crop.h < sh ? "y" : null;
  if (!axis) return null;
  const size = axis === "x" ? sw : sh;
  const win = axis === "x" ? crop.w : crop.h;
  const edge = (v: number) => Math.min(Math.max(v * size - win / 2, 0), size - win);
  const timed = { in: shot.in, out: shot.out, speed: shot.speed ?? 1, velocity: shot.velocity, intro: shot.intro };
  const D = shotDuration(timed);
  // A little past the end: renderShot draws two slack frames the final pass trims.
  const end = D + 0.15;
  const pts: Array<[number, number]> = [];
  for (let k = 0; k * (1 / FOLLOW_RATE) <= end + 1e-9; k++) {
    const t = k / FOLLOW_RATE;
    pts.push([t, edge(trackAt(track, shot.in + footageAt(timed, D, Math.min(t, D))))]);
  }
  const start = Math.round(pts[0]![1]);
  const lo = Math.min(...pts.map((p) => p[1]));
  const hi = Math.max(...pts.map((p) => p[1]));
  if (hi - lo < 1) return { axis, start: Math.round((lo + hi) / 2), expr: "" };
  // A very long moving shot gets a looser fit rather than an expression too long for the command line.
  let tolerance = FOLLOW_TOLERANCE;
  let anchors = fitAnchors(pts, tolerance);
  while (anchors.length > 240) anchors = fitAnchors(pts, (tolerance *= 2));
  return { axis, start, expr: ffSum([msRound(pts[0]![1]).toString(), ...rampTerms(pts, anchors)]) };
}

const msRound = (t: number) => Math.round(t * 1000) / 1000;

/**
 * The fewest straight pieces through a sampled path ([t, value] points) that stay within `tolerance` of every point:
 * from each anchor, reach as far as the line still fits every point between. The anchors' indices, first and last
 * included.
 */
export function fitAnchors(pts: ReadonlyArray<readonly [number, number]>, tolerance: number): number[] {
  const anchors = [0];
  let a = 0;
  while (a < pts.length - 1) {
    let b = a + 1;
    for (let j = a + 2; j < pts.length; j++) {
      const [t0, v0] = pts[a]!;
      const [t1, v1] = pts[j]!;
      let fits = true;
      for (let m = a + 1; m < j && fits; m++) fits = Math.abs(v0 + ((v1 - v0) * (pts[m]![0] - t0)) / (t1 - t0) - pts[m]![1]) <= tolerance;
      if (!fits) break;
      b = j;
    }
    anchors.push(b);
    a = b;
  }
  return anchors;
}

/**
 * The pieces between anchors as FFmpeg reads them, to add to the path's first value (with ffSum): + slope_k *
 * clip(t - t_k, 0, d_k) each. Times to the millisecond, and each slope worked out from those rounded times, so every
 * whole piece adds exactly its rise (rounding errors would otherwise add up along the path).
 */
export function rampTerms(pts: ReadonlyArray<readonly [number, number]>, anchors: number[]): string[] {
  const out: string[] = [];
  for (let k = 0; k + 1 < anchors.length; k++) {
    const [t0, v0] = pts[anchors[k]!]!;
    const [t1, v1] = pts[anchors[k + 1]!]!;
    const d = msRound(msRound(t1) - msRound(t0));
    if (Math.abs(v1 - v0) < 0.01 || d <= 0) continue;
    const slope = (v1 - v0) / d;
    out.push(`${slope < 0 ? "-" : "+"}${Math.abs(slope).toFixed(6).replace(/\.?0+$/, "")}*clip(t-${msRound(t0)},0,${d})`);
  }
  return out;
}

/** A speech-driven zoom on the shot's own clock: in at s, out by e, to scale 1+k; a punch snaps in, a push eases in. */
export interface LocalZoom {
  s: number;
  e: number;
  k: number;
  push: boolean;
}

/** Template beat effects for one shot: a shake on every beat, a flash on every bar (times on the shot's clock). */
export interface BeatFx {
  shake?: boolean;
  flashes?: number[];
  /**
   * The next shot comes in on a whip or a zoom: this shot leaves on the other half of it (its last OUT_S seconds speed
   * away with motion blur), so the move runs through the cut the way an editor keyframes it, not only after it.
   */
  out?: "whip" | "zoom";
}

/** How long a shot takes to leave on a whip or zoom into the next. */
export const OUT_S = 0.14;

/** Smoothstep of an expression already clipped to 0..1: eases in and out, as a keyframed move does. */
const smooth = (u: string) => `(${u}*${u}*(3-2*${u}))`;

/** Zoom factor over time for the shot's speech-driven zooms (1 outside them): eased in, held, eased out over 0.3 s. */
function zoomExpr(zooms: LocalZoom[]): string | null {
  if (!zooms.length) return null;
  const terms = zooms.map((z) => {
    const rise = z.push ? Math.max(0.4, z.e - z.s - 0.35) : 0.12;
    const x = `clip((t-${n3(z.s)})/${n3(rise)},0,1)`;
    const y = `clip((${n3(z.e)}-t)/0.3,0,1)`;
    const ein = z.push ? `(${x}*${x}*(3-2*${x}))` : `(1-pow(1-${x},3))`;
    return `${n3(z.k)}*${ein}*(${y}*${y}*(3-2*${y}))`;
  });
  return `(1+${ffSum(terms)})`;
}

/** The velocity ramp's pieces: where each starts in the footage (i) and on screen (o), for a shot `D` s on screen. */
function velocityPieces(D: number) {
  let o = 0;
  let i = 0;
  const pieces: Array<{ i: number; o: number; speed: number }> = [];
  for (const p of VELOCITY) {
    pieces.push({ i, o, speed: p.speed });
    o += p.frac * D;
    i += p.frac * D * p.speed;
  }
  return pieces;
}

/**
 * The velocity ramp as a setpts expression: input time (seconds into the shot's footage) to output time, one straight
 * piece per VELOCITY speed, so the footage races, eases, then plays in slow motion.
 */
export function velocityPts(D: number): string {
  const X = "((PTS-STARTPTS)*TB)";
  const pieces = velocityPieces(D);
  // Nested from the last piece back: if(lt(X,i1), piece0, if(lt(X,i2), piece1, piece2)).
  let e = `${n3(pieces[pieces.length - 1]!.o)}+(${X}-${n3(pieces[pieces.length - 1]!.i)})/${n3(pieces[pieces.length - 1]!.speed)}`;
  for (let k = pieces.length - 2; k >= 0; k--) {
    const p = pieces[k]!;
    e = `if(lt(${X},${n3(pieces[k + 1]!.i)}),${n3(p.o)}+(${X}-${n3(p.i)})/${n3(p.speed)},${e})`;
  }
  return `setpts=${expr(`(${e})/TB`)}`;
}

/**
 * Where in its footage a shot is `t` seconds after it starts on screen (seconds after shot.in), the way renderShot
 * plays it: its speed or velocity ramp, and a Character intro's hold (the picture stays on the frame it froze on).
 * `D`: the shot's time on screen (shotDuration).
 */
export function footageAt(shot: Pick<Shot, "speed" | "velocity" | "intro">, D: number, t: number): number {
  let o = t;
  const intro = shot.intro && shot.intro.at + shot.intro.hold < D ? shot.intro : null;
  if (intro) o = t < intro.at ? t : t < intro.at + intro.hold ? intro.at : t - intro.hold;
  if (!shot.velocity) return o * (shot.speed || 1);
  const pieces = velocityPieces(D);
  let k = pieces.length - 1;
  while (k > 0 && o < pieces[k]!.o) k--;
  const p = pieces[k]!;
  return p.i + (o - p.o) * p.speed;
}

/** What the preview draws after the move, mirroring `post`: colour fades, blurs, the glitch, and the bar flash. */
export interface MotionLook {
  /** The shot rises out of a colour over `d` seconds (flash, dip, light leak). */
  fade?: { color: string; d: number };
  /** Gaussian blurs while `t` is in [a, b] (sigmaV: vertical sigma when it differs). */
  blurs: Array<{ sigma: number; sigmaV?: number; a: number; b: number }>;
  /** RGB split and a jolt until this time. */
  glitch?: number;
  /** Bar flash strength over time (0 = none): brightness +0.42·b, contrast ×(1 + 0.25·b). */
  flash?: string;
}

export interface ShotMotion {
  /** Zoom over the framed shot as an expression of t (null: `staticZoom` alone). */
  zoom: string | null;
  staticZoom: number;
  /** Crop position expressions (in_w, in_h, out_w, out_h, t), before clipping to the frame. */
  x: string;
  y: string;
  /** FFmpeg filters after the crop. */
  post: string[];
  look: MotionLook;
}

export function shotMotion(shot: Shot, D: number, pulses: number[] = [], amp = 0, zooms: LocalZoom[] = [], fx: BeatFx = {}): ShotMotion {
  const s = shot.strength;
  let staticZoom = 1;
  let zoom: string | null = null;
  let x = "(in_w-out_w)/2";
  let y = "(in_h-out_h)/2";
  const look: MotionLook = { blurs: [] };

  switch (shot.effect) {
    // Eased (smoothstep), not linear: the move starts and lands softly, like keyframes with easy ease.
    case "zoom_in":
      zoom = `1+${n3(0.06 + 0.12 * s)}*${smooth(`min(1,t/${n3(D)})`)}`;
      break;
    case "zoom_out":
      zoom = `1+${n3(0.06 + 0.12 * s)}*${smooth(`max(0,1-t/${n3(D)})`)}`;
      break;
    case "punch_in":
      staticZoom = 1.1 + 0.1 * s;
      break;
    case "shake":
      staticZoom = 1.06 + 0.04 * s;
      x = `(in_w-out_w)/2*(1+0.9*sin(t*41)*exp(-1.8*t))`;
      y = `(in_h-out_h)/2*(1+0.9*cos(t*33)*exp(-1.8*t))`;
      break;
    case "pan_left":
      staticZoom = 1.12 + 0.06 * s;
      x = `(in_w-out_w)*${smooth(`max(0,1-t/${n3(D)})`)}`;
      break;
    case "pan_right":
      staticZoom = 1.12 + 0.06 * s;
      x = `(in_w-out_w)*${smooth(`min(1,t/${n3(D)})`)}`;
      break;
    case "none":
      break;
  }

  // Transitions are applied to the start of the incoming shot, so cuts stay exact (no overlap math).
  let trans: string | null = null;
  const post: string[] = [];
  switch (shot.transitionIn) {
    // Zoom-through: the shot rushes in from big and settles (cubic ease-out), blurred while it moves fastest.
    case "zoom":
      trans = "(1+0.45*pow(max(0,1-t/0.32),3))";
      post.push(`gblur=sigma=12:enable=${expr("lt(t,0.06)")}`, `gblur=sigma=5:enable=${expr("between(t,0.06,0.12)")}`);
      look.blurs.push({ sigma: 12, a: 0, b: 0.06 }, { sigma: 5, a: 0.06, b: 0.12 });
      break;
    // Whip: the picture slides in sideways and lands (cubic ease-out), streaked while it moves fastest.
    case "whip":
      trans = "(1+0.2*pow(max(0,1-t/0.22),2))";
      x = `${x}+(in_w-out_w)/2*pow(max(0,1-t/0.22),3)`;
      post.push(`gblur=sigma=28:sigmaV=0.01:enable=${expr("lt(t,0.08)")}`, `gblur=sigma=10:sigmaV=0.01:enable=${expr("between(t,0.08,0.14)")}`);
      look.blurs.push({ sigma: 28, sigmaV: 0.01, a: 0, b: 0.08 }, { sigma: 10, sigmaV: 0.01, a: 0.08, b: 0.14 });
      break;
    case "flash":
      post.push("fade=t=in:st=0:d=0.18:color=white");
      look.fade = { color: "#FFFFFF", d: 0.18 };
      break;
    case "dip":
      post.push("fade=t=in:st=0:d=0.35:color=black");
      look.fade = { color: "#000000", d: 0.35 };
      break;
    case "glitch":
      // Six frames of RGB split and a sideways jolt, then the shot settles.
      trans = "(1+0.08*lt(t,0.16))";
      x = `${x}+(in_w-out_w)/2*0.8*sin(t*157)*lt(t,0.16)`;
      post.push(`rgbashift=rh=-16:bh=16:gv=6:enable=${expr("lt(t,0.16)")}`);
      look.glitch = 0.16;
      break;
    case "blur":
      // The shot comes into focus over a quarter of a second while it settles from a slight push.
      trans = "(1+0.06*max(0,1-t/0.24))";
      post.push(`gblur=sigma=22:enable=${expr("lt(t,0.08)")}`, `gblur=sigma=10:enable=${expr("between(t,0.08,0.16)")}`, `gblur=sigma=4:enable=${expr("between(t,0.16,0.24)")}`);
      look.blurs.push({ sigma: 22, a: 0, b: 0.08 }, { sigma: 10, a: 0.08, b: 0.16 }, { sigma: 4, a: 0.16, b: 0.24 });
      break;
    case "leak":
      // A warm light-leak flash: the shot rises out of amber light.
      post.push("fade=t=in:st=0:d=0.34:color=#FFB36B");
      look.fade = { color: "#FFB36B", d: 0.34 };
      break;
    case "cut":
      break;
  }

  // The other half of the next shot's whip or zoom: this shot speeds away over its last OUT_S seconds (cubic ease-in),
  // blurred as it goes, so the move carries through the cut.
  let leave: string | null = null;
  if (fx.out && D > OUT_S * 3) {
    const a = D - OUT_S;
    const v = `clip((t-${n3(a)})/${n3(OUT_S)},0,1)`;
    const blurAt = n3(D - OUT_S / 2);
    if (fx.out === "zoom") {
      leave = `(1+0.35*pow(${v},3))`;
      post.push(`gblur=sigma=12:enable=${expr(`gte(t,${blurAt})`)}`);
      look.blurs.push({ sigma: 12, a: D - OUT_S / 2, b: D + 1 });
    } else {
      leave = `(1+0.15*pow(${v},2))`;
      // Leaves the way the next shot arrives from: the picture keeps travelling in one direction through the cut.
      x = `${x}-(in_w-out_w)/2*pow(${v},3)`;
      post.push(`gblur=sigma=28:sigmaV=0.01:enable=${expr(`gte(t,${blurAt})`)}`);
      look.blurs.push({ sigma: 28, sigmaV: 0.01, a: D - OUT_S / 2, b: D + 1 });
    }
  }

  // Beat hits: a quick zoom bump that decays in ~0.2 s on every beat inside this shot (music edits only).
  const hits = amp > 0 && pulses.length ? `(1+${n3(amp)}*(${pulses.slice(0, 8).map((b) => `gte(t,${n3(b)})*exp(-16*(t-${n3(b)}))`).join("+")}))` : null;
  if (hits && staticZoom < 1.04) staticZoom = 1.04; // headroom so the bump never shows the frame edge
  // Beat shake: a short, sharp jolt on every beat that dies away in about a fifth of a second.
  const shaking = Boolean(fx.shake && pulses.length && shot.effect !== "pan_left" && shot.effect !== "pan_right");
  if (shaking) {
    const jolt = pulses
      .slice(0, 8)
      .map((b) => `gte(t,${n3(b)})*exp(-14*(t-${n3(b)}))`)
      .join("+");
    staticZoom = Math.max(staticZoom, 1.08);
    x = `${x}+(in_w-out_w)/2*0.75*sin(t*71)*(${jolt})`;
    y = `${y}+(in_h-out_h)/2*0.75*cos(t*59)*(${jolt})`;
  }
  // Bar flash: the picture blows out to white on the bar and settles back in about a tenth of a second.
  if (fx.flashes?.length) {
    const blow = fx.flashes
      .slice(0, 4)
      .map((b) => `gte(t,${n3(b)})*exp(-26*(t-${n3(b)}))`)
      .join("+");
    post.push(`eq=brightness=${expr(`0.42*(${blow})`)}:contrast=${expr(`1+0.25*(${blow})`)}:eval=frame`);
    look.flash = blow;
  }
  // Speech zooms push towards the face (a little above the middle), not the centre of the frame.
  const speech = zoomExpr(zooms);
  if (speech && shot.effect !== "shake" && shot.effect !== "pan_left" && shot.effect !== "pan_right") y = `(in_h-out_h)*${n3(Math.min(0.55, Math.max(0.3, shot.cy)))}`;

  const dynamic = zoom !== null || trans !== null || leave !== null || hits !== null || speech !== null || Boolean(fx.shake && pulses.length);
  return { zoom: dynamic ? `${n3(staticZoom)}*(${zoom ?? "1"})*${trans ?? "1"}*${leave ?? "1"}*${hits ?? "1"}*${speech ?? "1"}` : null, staticZoom, x, y, post, look };
}

/** The move as FFmpeg filters on a frame already framed to W x H (scale per frame + crop: smooth, no zoompan jitter). */
export function motionFilters(m: ShotMotion, W: number, H: number): string {
  const chain: string[] = [];
  if (m.zoom) {
    chain.push(zoomCrop(W, H, m.zoom, m.x, m.y));
  } else if (m.staticZoom > 1) {
    chain.push(`scale=${Math.round((W * m.staticZoom) / 2) * 2}:${Math.round((H * m.staticZoom) / 2) * 2}`);
    chain.push(`crop=${W}:${H}:x=${expr(`clip(${m.x},0,in_w-out_w)`)}:y=${expr(`clip(${m.y},0,in_h-out_h)`)}`);
  }
  chain.push(...m.post);
  return chain.length ? "," + chain.join(",") : "";
}

/**
 * Scale a W x H picture by `zoom` (an expression of t) every frame, then crop the W x H window at (x, y): expressions
 * that may use in_w/in_h (the zoomed size) and out_w/out_h (the window). FFmpeg's crop keeps in_w and in_h from the
 * first frame when the size changes mid-stream (measured on FFmpeg 9: a centred 1.5x zoom drifted 260 px toward the
 * corner), so the zoomed size is written out in full. Overlay reads its sizes per frame and needs none of this.
 */
export function zoomCrop(W: number, H: number, zoom: string, x = "(in_w-out_w)/2", y = "(in_h-out_h)/2"): string {
  // Never below 1: a window bigger than the picture makes FFmpeg's crop read past the frame (it crashed on the frames a
  // shot is rendered past its end, where a zoom-out had gone under 1).
  const iw = `(trunc(${W}*max(1,${zoom})/2)*2)`;
  const ih = `(trunc(${H}*max(1,${zoom})/2)*2)`;
  const sized = (e: string) =>
    e
      .replace(/\b(in_w|iw)\b/g, iw)
      .replace(/\b(in_h|ih)\b/g, ih)
      .replace(/\b(out_w|ow)\b/g, String(W))
      .replace(/\b(out_h|oh)\b/g, String(H));
  return `scale=w=${expr(iw)}:h=${expr(ih)}:eval=frame,crop=${W}:${H}:x=${expr(sized(`clip(${x},0,in_w-out_w)`))}:y=${expr(sized(`clip(${y},0,in_h-out_h)`))}`;
}

/**
 * The move at time `t` (seconds into the shot on screen), for the preview: the framed W x H picture is scaled to
 * inW x inH and the W x H window at (x, y) is shown, exactly as motionFilters crops it.
 */
export function motionAt(m: ShotMotion, W: number, H: number, t: number): { inW: number; inH: number; x: number; y: number } {
  let inW = W;
  let inH = H;
  if (m.zoom) {
    const z = Math.max(1, ffExpr(m.zoom)({ t }));
    inW = Math.trunc((W * z) / 2) * 2;
    inH = Math.trunc((H * z) / 2) * 2;
  } else if (m.staticZoom > 1) {
    inW = Math.round((W * m.staticZoom) / 2) * 2;
    inH = Math.round((H * m.staticZoom) / 2) * 2;
  }
  if (inW <= W && inH <= H) return { inW: W, inH: H, x: 0, y: 0 };
  const vars = { t, in_w: inW, in_h: inH, out_w: W, out_h: H, iw: inW, ih: inH, ow: W, oh: H };
  const clip = (v: number, hi: number) => Math.min(Math.max(v, 0), hi);
  return { inW, inH, x: clip(ffExpr(m.x)(vars), inW - W), y: clip(ffExpr(m.y)(vars), inH - H) };
}
