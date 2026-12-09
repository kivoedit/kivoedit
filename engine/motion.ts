import { ffExpr, quote as expr } from "./ffexpr";
import { VELOCITY, type Shot } from "./types";

/**
 * How a shot moves: its effect (zooms, pans, shakes), the transition it comes in on, beat bumps and shakes, bar
 * flashes, speech zooms and speed ramps. One description, two readers: renderShot turns it into FFmpeg filters, and
 * the editor's preview evaluates the very same expressions every frame (ffExpr). Pure: no Node imports.
 */

const n3 = (v: number) => v.toFixed(3);

/**
 * How a shot's footage fills the W x H frame before it moves: the crop around the subject (`cx`, `cy`) that is scaled
 * to the frame, or, for blur fill, the whole picture fitted inside (`fit`: its size, centred) over a blurred copy.
 * Source pixels for the crop; output pixels for the fit.
 */
export interface ShotFraming {
  crop: { x: number; y: number; w: number; h: number };
  fit: { w: number; h: number } | null;
}

export function shotFraming(shot: Pick<Shot, "cx" | "cy" | "fit">, source: { width: number; height: number }, W: number, H: number): ShotFraming {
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
  if (!(shot.fit === "blur" && Math.abs(sw / sh - r) / r > 0.15)) return { crop, fit: null };
  const wide = sw / sh > r;
  return { crop, fit: { w: wide ? W : Math.round((H * (sw / sh)) / 2) * 2, h: wide ? Math.round(W / (sw / sh) / 2) * 2 : H } };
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
}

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
  return `(1+${terms.join("+")})`;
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
    case "zoom_in":
      zoom = `1+${n3(0.06 + 0.12 * s)}*t/${n3(D)}`;
      break;
    case "zoom_out":
      zoom = `1+${n3(0.06 + 0.12 * s)}*(1-t/${n3(D)})`;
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
      x = `(in_w-out_w)*(1-t/${n3(D)})`;
      break;
    case "pan_right":
      staticZoom = 1.12 + 0.06 * s;
      x = `(in_w-out_w)*t/${n3(D)}`;
      break;
    case "none":
      break;
  }

  // Transitions are applied to the start of the incoming shot, so cuts stay exact (no overlap math).
  let trans: string | null = null;
  const post: string[] = [];
  switch (shot.transitionIn) {
    case "zoom":
      trans = "(1+0.35*max(0,1-t/0.3))";
      break;
    case "whip":
      trans = "(1+0.2*max(0,1-t/0.2))";
      x = `${x}+(in_w-out_w)/2*max(0,1-t/0.2)`;
      post.push(`gblur=sigma=28:sigmaV=0.01:enable=${expr("lt(t,0.14)")}`);
      look.blurs.push({ sigma: 28, sigmaV: 0.01, a: 0, b: 0.14 });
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

  const dynamic = zoom !== null || trans !== null || hits !== null || speech !== null || Boolean(fx.shake && pulses.length);
  return { zoom: dynamic ? `${n3(staticZoom)}*(${zoom ?? "1"})*${trans ?? "1"}*${hits ?? "1"}*${speech ?? "1"}` : null, staticZoom, x, y, post, look };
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
  const iw = `(trunc(${W}*(${zoom})/2)*2)`;
  const ih = `(trunc(${H}*(${zoom})/2)*2)`;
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
    const z = ffExpr(m.zoom)({ t });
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
