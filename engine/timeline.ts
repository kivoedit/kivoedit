import type { BeatFx, LocalZoom } from "./motion";
import { shotDuration, type EDL, type Shot } from "./types";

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

/**
 * What shapes shot `i`'s motion besides its own fields: beat bumps and shakes (only when the edit has them on, so a
 * trim further up, which moves every later beat, leaves those shots alone), bar flashes and speech zooms.
 */
export function shotBeats(edl: Pick<EDL, "shots" | "beats" | "zooms" | "beatPulse" | "fx">, starts: number[], i: number): { pulses: number[]; zooms: LocalZoom[]; beatFx: BeatFx } {
  const beatShaped = (edl.beatPulse ?? 0) > 0 || Boolean(edl.fx?.shake);
  return {
    pulses: beatShaped ? beatsIn(edl, starts, i) : [],
    zooms: zoomsIn(edl, starts, i),
    beatFx: { shake: edl.fx?.shake, flashes: edl.fx?.flash ? barsIn(edl, starts, i) : undefined },
  };
}
