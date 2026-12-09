import { rng } from "./audio-math";
import { CATEGORY, INTENSITY_DB, type Intensity, type SoundCategory } from "./sfx-catalog";
import type { SfxEvent } from "./sfx";

/**
 * Which sound plays for each effect the sound designer placed (engine/sound-design.ts), where it lands, how loud and
 * how it pans. The server mixes the plan into a WAV (engine/sfx.ts); the editor's preview plays the very same plan
 * through WebAudio, so the preview picks the sounds the export will have. Pure: no Node imports.
 */

/** One sound in the library (engine/sfx-library.ts loads them from the pack, the SFX Kit and the built-in set). */
export interface SoundFile {
  id: string;
  category: SoundCategory;
  file: string;
  duration: number;
  /** Seconds into the file that meet the moment (the hit, the end of a build, the start of a sequence). */
  sync: number;
  /** Loudest 150 ms, K-weighted (LUFS). */
  lufs: number;
  /** dB to come down where the sound's body overlaps speech. */
  underVoice: number;
  intensity: Intensity;
  source: "pro" | "kit" | "builtin";
  /** Playback-rate range that still sounds right (tuned sounds are [1, 1]). */
  rate: [number, number];
  /** For build-ups: the length of moment it fits (its sync point for risers, its length for runs). */
  fits: number;
}

/** What picking needs from the library: the sounds of each category, best source only. */
export interface SoundIndex {
  byCategory: Map<SoundCategory, SoundFile[]>;
}

/** Categories whose sounds are played in order (list steps rise in pitch), not picked at random. */
export const ORDERED = new Set<SoundCategory>(["step"]);

export interface PickOptions {
  intensity?: Intensity;
  /** Length of moment to fit (risers, count-ups, typing). */
  span?: number;
  /** Position in a sequence (ORDERED categories). */
  index?: number;
  random: () => number;
  /** Sounds used recently, to avoid back-to-back repeats. */
  recent?: string[];
}

/** The sound for a category: right intensity, best fit for the moment, not the one just used. Falls back along CATEGORY[c].fallback. */
export function pickSound(lib: SoundIndex, category: SoundCategory, o: PickOptions): SoundFile | null {
  let cat: SoundCategory | undefined = category;
  for (let hops = 0; cat && hops < 5; hops++) {
    const list = lib.byCategory.get(cat);
    if (list?.length) {
      if (ORDERED.has(cat)) return list[(o.index ?? 0) % list.length]!;
      const want = o.intensity ?? "medium";
      const ranked = [...list].sort((a, b) => score(a) - score(b));
      function score(s: SoundFile) {
        const tier = s.intensity === want ? 0 : s.intensity === "medium" || want === "medium" ? 1 : 2.5;
        const fit = o.span ? Math.abs(Math.log(Math.max(0.05, s.fits) / Math.max(0.05, o.span))) * 2 : 0;
        const repeat = o.recent?.includes(s.id) ? 1.2 + (o.recent.indexOf(s.id) === o.recent.length - 1 ? 2 : 0) : 0;
        return tier + fit + repeat;
      }
      // Among the equally good ones, vary.
      const best = score(ranked[0]!);
      const pool = ranked.filter((s) => score(s) <= best + 0.35);
      return pool[Math.floor(o.random() * pool.length)]!;
    }
    cat = CATEGORY[cat].fallback;
  }
  return null;
}

/** Gain (dB) that brings a sound onto the kit's loudness scale for its category and intensity. */
export function levelGain(s: SoundFile, category: SoundCategory, intensity: Intensity = "medium"): number {
  // Kit sounds are already matched to each other; their intensity tiers are deliberate.
  if (s.source === "kit") return s.intensity === intensity ? 0 : Math.max(-4, Math.min(4, INTENSITY_DB[intensity] - INTENSITY_DB[s.intensity]));
  return CATEGORY[category].level + INTENSITY_DB[intensity] - s.lufs;
}

export interface SfxMixOptions {
  seed?: number;
  /** Where people speak (output seconds): effects whose body overlaps speech come down by their under-voice amount. */
  speech?: Array<[number, number]>;
  /** dB on the whole effects bus. */
  busDb?: number;
}

/** One sound laid on the timeline. */
export interface SfxPlacement {
  /** The moment it marks (its sync point meets this time). */
  t: number;
  kind: SoundCategory;
  id: string;
  file: string;
  why?: string;
  /** Where the file starts on the output timeline (seconds; before 0, its head is cut). */
  start: number;
  /** Playback rate (a sound used again is nudged a few percent so it isn't a copy). */
  rate: number;
  gainDb: number;
  /** A fixed pan (-1 left … 1 right), or a sweep across the sound (whooshes drift across the stereo field). */
  pan: number | { from: number; to: number };
}

const MOVING = new Set<SoundCategory>(["whoosh", "swoosh", "whoosh-deep", "swipe", "zoom-in", "zoom-out"]);

const overlapsSpeech = (speech: Array<[number, number]> | undefined, a: number, b: number) => Boolean(speech?.some(([s, e]) => s < b && e > a));

/** The sounds for an edit's effects, in time order. Same events, library and seed: the same plan. */
export function planSfx(events: SfxEvent[], duration: number, lib: SoundIndex, o: SfxMixOptions = {}): SfxPlacement[] {
  const list = events.filter((e) => e.t >= -0.5 && e.t < duration).sort((a, b) => a.t - b.t);
  const random = rng(o.seed ?? 1);
  const recent: string[] = [];
  const uses = new Map<string, number>();
  let drift = 1;
  const out: SfxPlacement[] = [];
  for (const e of list) {
    const intensity = e.intensity ?? "medium";
    const sound = pickSound(lib, e.kind, { intensity, span: e.span, index: e.index, random, recent });
    if (!sound) continue;
    recent.push(sound.id);
    if (recent.length > 4) recent.shift();
    const n = (uses.get(sound.id) ?? 0) + 1;
    uses.set(sound.id, n);
    let rate = 1;
    if (n > 1 && sound.rate[1] > sound.rate[0]) rate = Math.min(sound.rate[1], Math.max(sound.rate[0], 1 + (random() - 0.5) * 0.08));
    const start = e.t - sound.sync / rate;
    const bodyEnd = start + Math.min(sound.duration / rate, 0.7);
    const under = overlapsSpeech(o.speech, Math.max(start, e.t - 0.05), bodyEnd) ? sound.underVoice : 0;
    const gainDb = levelGain(sound, e.kind, intensity) + (o.busDb ?? 0) + under + (e.gain !== undefined ? 20 * Math.log10(Math.max(1e-4, e.gain)) : 0);
    const moving = e.pan === undefined && MOVING.has(sound.category);
    if (moving) drift = -drift;
    out.push({
      t: Math.round(e.t * 1000) / 1000,
      kind: e.kind,
      id: sound.id,
      file: sound.file,
      why: e.why,
      start,
      rate,
      gainDb,
      pan: e.pan ?? (moving ? { from: -0.35 * drift, to: 0.35 * drift } : 0),
    });
  }
  return out;
}
