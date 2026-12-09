import { ffExpr } from "@/engine/ffexpr";
import { emojiPlacement, emojiPop } from "@/engine/finish";
import { parseGrade, type GradeSpec } from "@/engine/grade";
import { footageAt, motionAt, shotFraming, shotMotion, type ShotFraming, type ShotMotion } from "@/engine/motion";
import { modernGrade } from "@/engine/presets";
import { shotAt, shotBeats, shotFrames, shotStarts } from "@/engine/timeline";
import { shotDuration, type EDL, type Shot } from "@/engine/types";

/**
 * What each layer of the preview shows at a moment of an edit, worked out with the render's own maths
 * (engine/motion.ts, engine/timeline.ts, engine/finish.ts), so the preview moves exactly like the export:
 * which shot is on screen and where in its footage, how it's framed and moving, its transition and bar flash, the
 * B-roll cutaway, and the emojis. No DOM here: the player (PreviewPlayer.tsx) feeds the result to the compositor.
 */

export interface SourceDims {
  width: number;
  height: number;
  /** Frames a second (the source frame a paused preview shows is the one the render picks). */
  fps?: number;
}

export interface SceneShot {
  shot: Shot;
  start: number;
  /** Seconds on screen. */
  D: number;
  motion: ShotMotion;
  /** The clip's size (null until known) and the framing worked out from it. */
  dims: SourceDims | null;
  framing: ShotFraming | null;
}

export interface SceneBroll {
  key: string;
  start: number;
  end: number;
  /** Where it sits, as fractions of the frame (x, y, w, h). */
  rect: [number, number, number, number];
}

export interface SceneEmoji {
  id: string;
  start: number;
  end: number;
  /** Its size over time as a factor (engine/finish.ts: emojiPop), an expression of t. */
  pop: string;
}

export interface Scene {
  edl: EDL;
  W: number;
  H: number;
  T: number;
  fps: number;
  starts: number[];
  /** The first frame of each shot in the export (engine/timeline.ts: shotFrames), and one past the last. */
  firstFrames: number[];
  shots: SceneShot[];
  grade: GradeSpec;
  letterbox: boolean;
  brolls: SceneBroll[];
  emojis: SceneEmoji[];
  emojiPlace: { y: number; size: number };
}

export function buildScene(edl: EDL, dims: (assetId: string) => SourceDims | null): Scene {
  const W = edl.width;
  const H = edl.height;
  const starts = shotStarts(edl.shots);
  const firstFrames = [0];
  for (const n of shotFrames(edl.shots, edl.fps)) firstFrames.push(firstFrames[firstFrames.length - 1]! + n);
  const shots = edl.shots.map((shot, i): SceneShot => {
    const D = shotDuration(shot);
    const { pulses, zooms, beatFx } = shotBeats(edl, starts, i);
    const d = dims(shot.assetId);
    const known = d && d.width > 0 && d.height > 0 ? d : null;
    return { shot, start: starts[i]!, D, motion: shotMotion(shot, D, pulses, edl.beatPulse ?? 0, zooms, beatFx), dims: known, framing: known ? shotFraming(shot, known, W, H) : null };
  });
  // Same filters as renderEdl: cutaways long enough to see, emojis long enough to pop.
  const brolls = (edl.broll ?? [])
    .filter((b) => b.key && b.end - b.start >= 0.5 && b.start < edl.duration - 0.3)
    .map((b): SceneBroll => {
      const card = b.layout === "card";
      const cw = card ? Math.round((W * 0.86) / 2) * 2 : W;
      const ch = card ? Math.round((H * 0.42) / 2) * 2 : H;
      const x = card ? Math.round((W - cw) / 2) : 0;
      const y = card ? Math.round(H * 0.08) : 0;
      return { key: b.key!, start: b.start, end: b.end, rect: [x / W, y / H, cw / W, ch / H] };
    });
  const emojis = (edl.emojis ?? []).filter((e) => e.end - e.start >= 0.3 && e.start < edl.duration).map((e) => ({ id: e.emoji, start: e.start, end: e.end, pop: emojiPop(e.end - e.start) }));
  return {
    edl,
    W,
    H,
    T: edl.duration,
    fps: edl.fps,
    starts,
    firstFrames,
    shots,
    grade: parseGrade(modernGrade(edl.grade)),
    letterbox: Boolean(edl.fx?.letterbox),
    brolls,
    emojis,
    emojiPlace: emojiPlacement(edl),
  };
}

/**
 * The shot on screen at timeline time `t`, and how far into it (seconds). `exact`: on the export's frame grid, the
 * frame the export shows at `t` (for a paused or captured frame); otherwise the continuous timeline (playing).
 */
export function placeAt(scene: Scene, t: number, exact: boolean): { i: number; local: number; t: number } {
  if (!exact) {
    const i = shotAt(scene.edl, scene.starts, t);
    const s = scene.shots[i]!;
    return { i, local: Math.min(Math.max(0, t - s.start), s.D), t };
  }
  const F = scene.firstFrames;
  const k = Math.min(Math.max(0, Math.floor(t * scene.fps + 1e-6)), F[F.length - 1]! - 1);
  let i = 0;
  while (i + 1 < scene.shots.length && F[i + 1]! <= k) i++;
  return { i, local: (k - F[i]!) / scene.fps, t: k / scene.fps };
}

/**
 * Where in its clip (seconds) shot `i` is `local` seconds in, and how fast its footage runs there. `time`: the
 * continuous position (playing); `frame`: inside the source frame the render shows there, for a paused or captured
 * frame. The render seeks to the first frame at or after the cut, and its fps filter then shows, for each output
 * frame, the last source frame that arrives before the output frame's middle (measured against FFmpeg on flat and
 * speed-ramped shots at 24, 29.97 and 59.94 fps).
 */
export function footage(scene: Scene, i: number, local: number): { time: number; frame: number; rate: number } {
  const s = scene.shots[i]!;
  const fps = s.dims?.fps && s.dims.fps > 0 ? s.dims.fps : 30;
  const at = footageAt(s.shot, s.D, local);
  const next = footageAt(s.shot, s.D, Math.min(s.D, local + 0.02));
  const rate = local + 0.02 <= s.D ? (next - at) / 0.02 : s.shot.velocity ? 0.25 : s.shot.speed || 1;
  const first = Math.ceil(s.shot.in * fps - 1e-6);
  // The render reads a tenth of a second past the shot's end.
  const last = Math.max(first, Math.ceil((s.shot.out + 0.1) * fps - 1e-6) - 1);
  const mid = footageAt(s.shot, s.D, Math.min(s.D, local + 0.5 / scene.fps));
  const idx = Math.min(last, first + Math.max(0, Math.ceil(mid * fps - 1e-6) - 1));
  return { time: first / fps + at, frame: (idx + 0.5) / fps, rate: Math.max(0, rate) };
}

/** How long one frame of shot `i`'s clip lasts. */
export const frameLength = (scene: Scene, i: number) => 1 / (scene.shots[i]?.dims?.fps || 30);

const hex = (c: string): [number, number, number] => {
  const m = c.replace("#", "");
  const n = parseInt(m.length === 3 ? m.replace(/./g, "$&$&") : m, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export interface ShotLook {
  crop: [number, number, number, number];
  fit: [number, number] | null;
  scale: [number, number];
  offset: [number, number];
  stabilize: boolean;
  fade: { color: [number, number, number]; amount: number } | null;
  blur: [number, number];
  glitch: boolean;
  flash: number;
}

/**
 * How shot `i` looks `local` seconds in: its framing, the move, and the transition and flash state. `fallback`: the
 * clip's size when the scene doesn't know it (the video element's).
 */
export function shotLook(scene: Scene, i: number, local: number, fallback: SourceDims): ShotLook {
  const s = scene.shots[i]!;
  const { W, H } = scene;
  const dims = s.dims ?? fallback;
  const framing = s.framing ?? shotFraming(s.shot, dims, W, H);
  const m = motionAt(s.motion, W, H, local);
  const look = s.motion.look;
  const fadeAmt = look.fade && local < look.fade.d ? 1 - local / look.fade.d : 0;
  const blur = look.blurs.find((b) => local >= b.a && local < b.b);
  // Following the speaker: the crop's edge at this moment, rounded down as FFmpeg's crop does.
  const moved = framing.move ? Math.floor(ffExpr(framing.move.expr)({ t: local })) : null;
  const cx = moved !== null && framing.move!.axis === "x" ? moved : framing.crop.x;
  const cy = moved !== null && framing.move!.axis === "y" ? moved : framing.crop.y;
  return {
    crop: [cx / dims.width, cy / dims.height, framing.crop.w / dims.width, framing.crop.h / dims.height],
    fit: framing.fit ? [framing.fit.w / W, framing.fit.h / H] : null,
    scale: [W / m.inW, H / m.inH],
    offset: [m.x / m.inW, m.y / m.inH],
    stabilize: Boolean(s.shot.stabilize),
    fade: fadeAmt > 0 && look.fade ? { color: hex(look.fade.color), amount: fadeAmt } : null,
    blur: blur ? [blur.sigma, blur.sigmaV ?? blur.sigma] : [0, 0],
    glitch: look.glitch !== undefined && local < look.glitch,
    flash: look.flash ? Math.max(0, ffExpr(look.flash)({ t: local })) : 0,
  };
}

/** The cutaway on screen at `t`, if any: where in its footage (`len`: the footage's length) and its push-in. */
export function brollAt(scene: Scene, t: number, len: (key: string) => number | null): { broll: SceneBroll; time: number; zoom: number } | null {
  const b = scene.brolls.find((x) => t >= x.start && t < x.end);
  if (!b) return null;
  const D = b.end - b.start;
  const L = len(b.key) ?? D + 1;
  const offset = Math.max(0, Math.min(1.2, (L - D - 0.1) * 0.35));
  const tau = t - b.start;
  return { broll: b, time: offset + tau, zoom: (1.12 - 0.12 * Math.min(1, tau / 0.22)) * (1 + (0.05 * tau) / D) };
}

/** The B-roll a moment needs next (to load it ahead). */
export const nextBroll = (scene: Scene, t: number) => scene.brolls.find((x) => x.start >= t && x.start - t < 3);

/** Emojis on screen at `t`: centre and size in output pixels. */
export function emojisAt(scene: Scene, t: number): Array<{ id: string; x: number; y: number; size: number }> {
  const place = scene.emojiPlace;
  return scene.emojis
    .filter((e) => t >= e.start && t < e.end)
    .map((e) => {
      const P = ffExpr(e.pop)({ t: t - e.start });
      return { id: e.id, x: scene.W / 2, y: place.y, size: Math.max(2, Math.trunc((place.size * P) / 2) * 2) };
    });
}
