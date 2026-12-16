import { footageAt, type BeatFx, type LocalZoom } from "./motion";
import { shotDuration, type EDL, type Graphic, type Shot } from "./types";

/**
 * Where things sit on an edit's timeline: when each shot starts, and which beats, bars and speech zooms fall inside
 * it (on the shot's own clock). renderShot and the editor's preview read them the same way. Pure: no Node imports.
 */

/** Where each shot starts on the output timeline (seconds). */
export function shotStarts(shots: ReadonlyArray<Pick<Shot, "in" | "out" | "speed" | "velocity">>): number[] {
  const starts: number[] = [];
  shots.reduce((t, s) => (starts.push(t), t + shotDuration(s)), 0);
  return starts;
}

/**
 * How many frames each shot fills in the export: its start and end on the timeline, each rounded to the nearest frame.
 * Cuts then land within half a frame of where the edit puts them however many shots come before (frames rounded per
 * shot would add up: a 0.857 s shot is 26 frames, and twelve of them push the last cut 3 frames late).
 */
export function shotFrames(shots: ReadonlyArray<Pick<Shot, "in" | "out" | "speed" | "velocity">>, fps: number): number[] {
  const starts = shotStarts(shots);
  const end = starts.length ? starts[starts.length - 1]! + shotDuration(shots[shots.length - 1]!) : 0;
  return starts.map((t, i) => Math.max(1, Math.round((i + 1 < starts.length ? starts[i + 1]! : end) * fps) - Math.round(t * fps)));
}

/** Where the picture cuts to the next shot in the export (seconds, on whole frames): every shot's start but the first. */
export function cutTimes(shots: ReadonlyArray<Pick<Shot, "in" | "out" | "speed" | "velocity">>, fps: number): number[] {
  let at = 0;
  return shotFrames(shots, fps)
    .slice(0, -1)
    .map((n) => (at += n) / fps);
}

/** Frames the shot renders carry past their length, so the final pass can cut each one to its exact frame count. */
export const SHOT_SLACK_FRAMES = 2;

/**
 * An FFmpeg concat-demuxer list joining the rendered shots as the final pass does (each cut to its frame count), for
 * stream-copied joins (the cut-out mattes). `file` turns a shot file into the path the list should hold.
 */
export function shotJoinList(files: string[], shots: ReadonlyArray<Pick<Shot, "in" | "out" | "speed" | "velocity">>, fps: number, file: (f: string) => string): string {
  const frames = shotFrames(shots, fps);
  // outpoint half a frame early drops the slack frames (no B-frames in the shot files); duration places the next shot.
  return files.map((f, i) => [`file '${file(f)}'`, `outpoint ${((frames[i]! - 0.5) / fps).toFixed(6)}`, `duration ${(frames[i]! / fps).toFixed(6)}`].join("\n")).join("\n");
}

/** The shot at output time `t` (the last one past the end), with its start. */
export function shotAt(edl: Pick<EDL, "shots">, starts: number[], t: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= t) lo = mid;
    else hi = mid - 1;
  }
  return Math.max(0, Math.min(edl.shots.length - 1, lo));
}

/** A Character intro's hold is drawn over: no beat jolts or flashes on the frame it freezes on. */
function held(shot: Shot, local: number): boolean {
  const h = shot.intro;
  return Boolean(h && local > h.at - 0.08 && local < h.at + h.hold + 0.04);
}

/** Beats inside shot `i`, on its own clock (music edits: zoom bumps and shakes land on them). */
export function beatsIn(edl: Pick<EDL, "shots" | "beats">, starts: number[], i: number): number[] {
  const a = starts[i]!;
  const b = a + shotDuration(edl.shots[i]!);
  return (edl.beats ?? [])
    .filter((x) => x > a + 0.06 && x < b - 0.06)
    .map((x) => x - a)
    .filter((x) => !held(edl.shots[i]!, x));
}

/** Every fourth beat inside shot `i`: the bars of the music (its grid starts on a downbeat). */
export function barsIn(edl: Pick<EDL, "shots" | "beats">, starts: number[], i: number): number[] {
  const a = starts[i]!;
  const b = a + shotDuration(edl.shots[i]!);
  return (edl.beats ?? [])
    .filter((x, k) => k % 4 === 0 && x > a + 0.04 && x < b - 0.08)
    .map((x) => x - a)
    .filter((x) => !held(edl.shots[i]!, x));
}

/** Speech zooms that touch shot `i`, on its own clock. */
export function zoomsIn(edl: Pick<EDL, "shots" | "zooms">, starts: number[], i: number): LocalZoom[] {
  const a = starts[i]!;
  const b = a + shotDuration(edl.shots[i]!);
  return (edl.zooms ?? []).filter((z) => z.start < b - 0.1 && z.end > a + 0.1).map((z) => ({ s: z.start - a, e: Math.min(z.end, b) - a, k: z.scale - 1, push: z.style === "push" }));
}

/** The next shot's transition, when this shot leaves on the other half of it (engine/motion.ts BeatFx.out). */
const leavesOn = (t: string | undefined): BeatFx["out"] => (t === "whip" || t === "zoom" ? t : undefined);

/**
 * What shapes shot `i`'s motion besides its own fields: beat bumps and shakes (only when the edit has them on, so a
 * trim further up, which moves every later beat, leaves those shots alone), bar flashes and speech zooms.
 */
export function shotBeats(edl: Pick<EDL, "shots" | "beats" | "zooms" | "beatPulse" | "fx">, starts: number[], i: number): { pulses: number[]; zooms: LocalZoom[]; beatFx: BeatFx } {
  const beatShaped = (edl.beatPulse ?? 0) > 0 || Boolean(edl.fx?.shake);
  return {
    pulses: beatShaped ? beatsIn(edl, starts, i) : [],
    zooms: zoomsIn(edl, starts, i),
    beatFx: { shake: edl.fx?.shake, flashes: edl.fx?.flash ? barsIn(edl, starts, i) : undefined, out: leavesOn(edl.shots[i + 1]?.transitionIn) },
  };
}

type FollowShot = Pick<Shot, "assetId" | "in" | "out" | "speed" | "velocity" | "intro"> & { key?: string };

/** When a shot first shows the footage `offset` seconds after its in point (seconds after it starts on screen). */
function timeAtFootage(shot: FollowShot, D: number, offset: number): number {
  if (!shot.velocity && !shot.intro) return offset / (shot.speed || 1);
  let lo = 0;
  let hi = D;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (footageAt(shot, D, mid) < offset) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * Graphics after the shots were trimmed, moved, split, duplicated or deleted: each stays on the footage it was on, so
 * a callout keeps its words. The hook stays at the opening, an end card at the end, and the progress bar spans the
 * video; a graphic whose footage was cut out goes with it. Footage found in more than one shot goes with the same
 * shot (`key`, in the editor) or else the nearest one. Pure, for the editor and the server alike.
 */
export function followShots<G extends Pick<Graphic, "type" | "start" | "end">>(graphics: G[], before: FollowShot[], after: FollowShot[]): G[] {
  if (!graphics.length || !before.length || !after.length) return graphics;
  // Only looks changed (an effect, a crop): the text stays exactly where it was.
  const timing = (s: FollowShot) => [s.assetId, s.in, s.out, s.speed || 1, Boolean(s.velocity), s.intro?.at ?? -1, s.intro?.hold ?? -1].join("|");
  if (before.length === after.length && before.every((s, i) => timing(s) === timing(after[i]!))) return graphics;
  const oldStarts = shotStarts(before);
  const oldEnd = oldStarts[oldStarts.length - 1]! + shotDuration(before[before.length - 1]!);
  const newStarts = shotStarts(after);
  const newEnd = newStarts[newStarts.length - 1]! + shotDuration(after[after.length - 1]!);
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const shotOf = (starts: number[], t: number) => {
    let i = 0;
    while (i + 1 < starts.length && starts[i + 1]! <= t) i++;
    return i;
  };
  /** Where the footage on screen at old time `t` is on the new timeline (null: cut out). */
  const place = (t: number): number | null => {
    if (t < 0 || t >= oldEnd) return null;
    const i = shotOf(oldStarts, t);
    const s = before[i]!;
    const x = s.in + footageAt(s, shotDuration(s), t - oldStarts[i]!);
    let best = -1;
    let score = Number.POSITIVE_INFINITY;
    after.forEach((n, j) => {
      if (n.assetId !== s.assetId || x < n.in - 1e-3 || x > n.out + 1e-3) return;
      const sc = (s.key !== undefined && n.key === s.key ? 0 : 1e6) + Math.abs(j - i);
      if (sc < score) {
        score = sc;
        best = j;
      }
    });
    if (best < 0) return null;
    const n = after[best]!;
    const D = shotDuration(n);
    return newStarts[best]! + Math.min(D, timeAtFootage(n, D, Math.max(0, x - n.in)));
  };
  const out: G[] = [];
  for (const g of graphics) {
    const len = Math.max(0.1, g.end - g.start);
    if (g.type === "progress") out.push({ ...g, start: 0, end: r3(newEnd) });
    else if (g.type === "hook") out.push(g);
    else if (g.type === "cta" && g.end >= oldEnd - 0.05) out.push({ ...g, start: r3(Math.max(0, newEnd - len)), end: r3(newEnd) });
    else {
      // The first moment in the graphic's first half whose footage is still there: the graphic keeps its lead-in to it.
      let start: number | null = null;
      for (let k = 0; k <= 4 && start === null; k++) {
        const probe = g.start + (len / 2) * (k / 4);
        const at = place(probe);
        if (at !== null) start = Math.max(0, at - (probe - g.start));
      }
      if (start !== null) out.push({ ...g, start: r3(start), end: r3(start + len) });
    }
  }
  return out;
}
