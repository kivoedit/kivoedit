import { writeFile } from "node:fs/promises";
import { SR, dbToGain, encodeWav, panGains, resample, type Stereo } from "./dsp";
import { CATEGORY, type Intensity, type SoundCategory } from "./sfx-catalog";
import { soundLibrary, soundPcm } from "./sfx-library";
import { planSfx, type SfxMixOptions } from "./sfx-plan";

/**
 * The sound-effects mix: every effect the sound designer placed (engine/sound-design.ts), taken from the sound library
 * (engine/sfx-library.ts: SFX Kit or built-in), lined up on its sync point, levelled, lowered under speech,
 * and rendered into one stereo WAV that the final pass mixes under the music. Which sound, where, how loud and how it
 * pans comes from planSfx (engine/sfx-plan.ts), which the editor's preview plays too.
 */
export type { SoundCategory };
export type { SfxMixOptions };

export interface SfxEvent {
  /** When it should land on the output timeline (its sync point meets this time). */
  t: number;
  kind: SoundCategory;
  /** Linear gain on top of the category's level (1 = as designed). */
  gain?: number;
  intensity?: Intensity;
  /** -1 left … 1 right. Unset: whooshes drift across the stereo field, everything else sits in the centre. */
  pan?: number;
  /** Position in a sequence (list steps rise in order). */
  index?: number;
  /** For thinning crowded moments: 3 structure (cuts, hook, drop), 2 graphics and zooms, 1 decoration. */
  priority?: number;
  /** Length of the moment it should fill (risers, count-ups, typing). */
  span?: number;
  /** Why it's there (logs and the editor's sound list). */
  why?: string;
}

export interface SfxMixResult {
  written: boolean;
  /** What was used, in time order. */
  placed: Array<{ t: number; kind: SoundCategory; id: string; why?: string }>;
}

/** Mix the events into a stereo 16-bit WAV of the edit's length. `written` is false when there was nothing to add. */
export async function writeSfxTrack(events: SfxEvent[], duration: number, file: string, o: SfxMixOptions = {}): Promise<SfxMixResult> {
  const result: SfxMixResult = { written: false, placed: [] };
  if (!events.some((e) => e.t >= -0.5 && e.t < duration)) return result;
  const plan = planSfx(events, duration, await soundLibrary(), o);
  if (!plan.length) return result;

  const total = Math.ceil(SR * duration);
  const mix: Stereo = { L: new Float32Array(total), R: new Float32Array(total) };
  for (const p of plan) {
    let pcm = await soundPcm(p.file).catch(() => null);
    if (!pcm) continue;
    if (p.rate !== 1) pcm = resample(pcm, p.rate);
    const g = dbToGain(p.gainDb);
    const o0 = Math.round(p.start * SR);
    const len = pcm.L.length;
    for (let i = 0; i < len; i++) {
      const j = o0 + i;
      if (j < 0) continue;
      if (j >= total) break;
      let l = pcm.L[i]! * g;
      let r = pcm.R[i]! * g;
      const pan = typeof p.pan === "number" ? p.pan : p.pan.from + (p.pan.to - p.pan.from) * (i / len);
      if (pan !== 0) {
        const [gl, gr] = panGains(pan);
        const m = (l + r) / 2;
        l = m * gl * Math.SQRT2;
        r = m * gr * Math.SQRT2;
      }
      mix.L[j]! += l;
      mix.R[j]! += r;
    }
    result.placed.push({ t: p.t, kind: p.kind, id: p.id, why: p.why });
  }
  if (!result.placed.length) return result;

  // A soft ceiling: stacked hits never clip; the master limiter after the music mix does the rest.
  for (let i = 0; i < total; i++) {
    for (const ch of [mix.L, mix.R]) {
      const x = ch[i]!;
      const a = Math.abs(x);
      if (a > 0.7) ch[i] = Math.sign(x) * (0.7 + 0.29 * Math.tanh((a - 0.7) / 0.29));
    }
  }
  await writeFile(file, encodeWav(mix));
  result.written = true;
  return result;
}

/** Every category the designer may ask for, with what it is: shown to the AI planner and listed by the MCP server. */
export const soundMenu = () => Object.entries(CATEGORY).map(([id, c]) => ({ id: id as SoundCategory, label: c.label }));

export { designSound } from "./sound-design";
