import { writeFile } from "node:fs/promises";
import { config } from "./config";
import { SR, dbToGain, encodeWav, panGains, resample, rng, type Stereo } from "./dsp";
import { aiSfxAvailable, aiSound } from "./sfx-ai";
import { CATEGORY, type Intensity, type SoundCategory } from "./sfx-catalog";
import { levelGain, pickSound, soundLibrary, soundPcm, type SoundFile } from "./sfx-library";

/**
 * The sound-effects mix: every effect the sound designer placed (engine/sound-design.ts), taken from the sound library
 * (engine/sfx-library.ts: ElevenLabs, SFX Kit or built-in), lined up on its sync point, levelled, lowered under speech,
 * and rendered into one stereo WAV that the final pass mixes under the music.
 */
export type { SoundCategory };
/** Kept for older callers: an effect kind is a sound category. */
export type SfxKind = SoundCategory;

export interface SfxEvent {
  /** When it should land on the output timeline (its sync point meets this time). */
  t: number;
  kind: SoundCategory;
  /** Linear gain on top of the category's level (1 = as designed). */
  gain?: number;
  intensity?: Intensity;
  /** -1 left … 1 right. Unset: whooshes drift across the stereo field, everything else sits in the centre. */
  pan?: number;
  /** Make this sound with AI from a description (ElevenLabs); `kind` is the fallback. */
  prompt?: string;
  /** Position in a sequence (list steps rise in order). */
  index?: number;
  /** For thinning crowded moments: 3 structure (cuts, hook, drop), 2 graphics and zooms, 1 decoration. */
  priority?: number;
  /** Length of the moment it should fill (risers, count-ups, typing). */
  span?: number;
  /** Why it's there (logs and the editor's sound list). */
  why?: string;
}

export interface SfxMixOptions {
  seed?: number;
  /** Where people speak (output seconds): effects whose body overlaps speech come down by their under-voice amount. */
  speech?: Array<[number, number]>;
  /** dB on the whole effects bus. */
  busDb?: number;
  /** Allow AI-made sounds for events with a prompt (needs ELEVENLABS_API_KEY). */
  ai?: boolean;
}

export interface SfxMixResult {
  written: boolean;
  /** What was used, in time order. */
  placed: Array<{ t: number; kind: SoundCategory; id: string; why?: string }>;
  /** AI sounds made for this edit (paid) and taken from the cache (free). */
  aiMade: number;
  aiCached: number;
  aiError?: string;
}

const MOVING = new Set<SoundCategory>(["whoosh", "swoosh", "whoosh-deep", "swipe", "zoom-in", "zoom-out"]);

function overlapsSpeech(speech: Array<[number, number]> | undefined, a: number, b: number) {
  return Boolean(speech?.some(([s, e]) => s < b && e > a));
}

/** Resolve AI prompts first (a few at a time), so the mix itself never waits on the network per event. */
async function aiSounds(events: SfxEvent[], allow: boolean, max: number): Promise<{ map: Map<string, SoundFile>; made: number; cached: number; error?: string }> {
  const map = new Map<string, SoundFile>();
  let made = 0;
  let cached = 0;
  let error: string | undefined;
  if (!allow) return { map, made, cached };
  const prompts = [...new Map(events.filter((e) => e.prompt).map((e) => [e.prompt!.trim().toLowerCase(), e])).values()].slice(0, max);
  const queue = [...prompts];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        try {
          const r = await aiSound(e.prompt!, e.kind, e.span && e.span > 0.6 ? e.span : undefined);
          if (!r) continue;
          map.set(e.prompt!.trim().toLowerCase(), r.sound);
          if (r.generated) made++;
          else cached++;
        } catch (err) {
          error = err instanceof Error ? err.message.slice(0, 200) : String(err);
        }
      }
    }),
  );
  return { map, made, cached, error };
}

/** Mix the events into a stereo 16-bit WAV of the edit's length. `written` is false when there was nothing to add. */
export async function writeSfxTrack(events: SfxEvent[], duration: number, file: string, o: SfxMixOptions = {}): Promise<SfxMixResult> {
  const result: SfxMixResult = { written: false, placed: [], aiMade: 0, aiCached: 0 };
  const list = events.filter((e) => e.t >= -0.5 && e.t < duration).sort((a, b) => a.t - b.t);
  if (!list.length) return result;
  const lib = await soundLibrary();
  const ai = await aiSounds(list, o.ai !== false && aiSfxAvailable(), config.sfxAiMax);
  result.aiMade = ai.made;
  result.aiCached = ai.cached;
  if (ai.error) result.aiError = ai.error;

  const random = rng(o.seed ?? 1);
  const total = Math.ceil(SR * duration);
  const mix: Stereo = { L: new Float32Array(total), R: new Float32Array(total) };
  const recent: string[] = [];
  const uses = new Map<string, number>();
  let drift = 1;

  for (const e of list) {
    const intensity = e.intensity ?? "medium";
    const sound = (e.prompt && ai.map.get(e.prompt.trim().toLowerCase())) || pickSound(lib, e.kind, { intensity, span: e.span, index: e.index, random, recent });
    if (!sound) continue;
    recent.push(sound.id);
    if (recent.length > 4) recent.shift();
    let pcm = await soundPcm(sound.file).catch(() => null);
    if (!pcm) continue;
    // The same sound again in one edit: nudge its speed a few percent (within what it allows) so it isn't a copy.
    const n = (uses.get(sound.id) ?? 0) + 1;
    uses.set(sound.id, n);
    let rate = 1;
    if (n > 1 && sound.rate[1] > sound.rate[0]) rate = Math.min(sound.rate[1], Math.max(sound.rate[0], 1 + (random() - 0.5) * 0.08));
    if (rate !== 1) pcm = resample(pcm, rate);

    const start = e.t - sound.sync / rate;
    const bodyEnd = start + Math.min(sound.duration / rate, 0.7);
    const under = overlapsSpeech(o.speech, Math.max(start, e.t - 0.05), bodyEnd) ? sound.underVoice : 0;
    const gainDb = levelGain(sound, e.kind, intensity) + (o.busDb ?? 0) + under + (e.gain !== undefined ? 20 * Math.log10(Math.max(1e-4, e.gain)) : 0);
    const g = dbToGain(gainDb);
    const moving = e.pan === undefined && MOVING.has(sound.category);
    if (moving) drift = -drift;
    const o0 = Math.round(start * SR);
    const len = pcm.L.length;
    for (let i = 0; i < len; i++) {
      const j = o0 + i;
      if (j < 0) continue;
      if (j >= total) break;
      let l = pcm.L[i]! * g;
      let r = pcm.R[i]! * g;
      const p = e.pan ?? (moving ? drift * (-0.35 + 0.7 * (i / len)) : 0);
      if (p !== 0) {
        const [gl, gr] = panGains(p);
        const m = (l + r) / 2;
        l = m * gl * Math.SQRT2;
        r = m * gr * Math.SQRT2;
      }
      mix.L[j]! += l;
      mix.R[j]! += r;
    }
    result.placed.push({ t: Math.round(e.t * 1000) / 1000, kind: e.kind, id: sound.id, why: e.why });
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

export { designSound, sfxEvents } from "./sound-design";
