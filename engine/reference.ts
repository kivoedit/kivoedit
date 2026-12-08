import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { createUserContent, GoogleGenAI, MediaResolution } from "@google/genai";
import { z } from "zod";
import { addUsage, generate, ThinkingLevel } from "./ai";
import { videoPart } from "./analyze-gemini";
import { askVision, contactSheets, frameTimes } from "./analyze-vision";
import { config } from "./config";
import { ffmpeg, hdrToSdr, probe } from "./ffmpeg";
import { PROXY_FPS } from "./ingest";
import { transcribe } from "./transcribe";
import {
  CAPTION_POSITIONS,
  CAPTION_STYLE_IDS,
  GRADE_IDS,
  TRANSITIONS,
  VIBES,
  type Aspect,
  type Asset,
  type CaptionPosition,
  type CaptionStyleId,
  type EditOptions,
  type Fx,
  type GradeId,
  type GraphicsLevel,
  type Transition,
  type Usage,
  type Vibe,
} from "./types";
import { detectVoice } from "./voice";
import { clamp, errorMessage, mean, median, round3 } from "./util";

/**
 * "Edit like this video": the user shows a video whose editing they like, and its style becomes the edit's settings:
 * the cut rhythm, speed ramps, flashes, shakes, cinema bars, colour, captions, titles, music feel, length and shape.
 * The reference itself never appears in the edit; only how it was edited is used.
 *
 * FFmpeg measures what can be measured exactly and for free, from tiny thumbnails of every frame: where the cuts are
 * (compared with a little shift allowed, so beat shakes and zoom pulses don't count as cuts), white flashes, speed
 * ramps (shots that race in and then slow down), the colour and black cinema bars; the audio says whether someone
 * talks and whether there is a soundtrack. An AI then tells what only a viewer can: the caption look and where it sits,
 * titles, emojis, zooms, transitions and the music genre. Gemini watches the video when it's set up; otherwise a
 * vision model reads contact sheets of frames. Without any AI the measurements alone still carry the rhythm, effects,
 * colour, length and shape.
 */

/** The start of a reference is enough to read its style, and keeps a long video quick to study. */
export const SAMPLE_SECONDS = 90;
/** Thumbnail size and rate the measurements use. */
const TW = 32;
const TH = 48;
const RATE = 30;
/** Smallest change across a boundary that counts as a cut (tuned on KivoEdit's own exports, whose cuts are known). */
const CUT_THRESHOLD = 0.32;
/** Shift (thumbnail pixels, about 6% of the frame) allowed when comparing frames: shakes and zoom pulses aren't cuts. */
const SHIFT = 2;

interface Thumb {
  /** Brightness of each pixel, then the same normalised (mean 0, unit spread) so flashes and exposure changes cancel. */
  y: Uint8Array;
  z: Float32Array;
  mean: number;
  /** Red minus blue (Cr - Cb, around 0), and magenta (Cr + Cb above neutral: purple/pink night light). */
  warmth: number;
  magenta: number;
  /** Red minus blue in the shadows and in the highlights: teal-and-orange grading cools one and warms the other. */
  shadowWarmth: number;
  highlightWarmth: number;
  saturation: number;
  /** Brightness of the darkest and brightest tenth. */
  low: number;
  high: number;
}

/** What FFmpeg measured. */
export interface ReferenceMeasure {
  duration: number;
  width: number;
  height: number;
  /** Seconds measured from the start (at most SAMPLE_SECONDS). */
  sampled: number;
  /** Cut times and white flashes, in seconds. */
  cuts: number[];
  flashes: number[];
  /** Typical (median) seconds per shot. */
  pace: number;
  /** Beat shakes: small jolts of the whole picture, per minute. */
  jolts: number;
  /** Share of the longer shots that race in and then slow down (the velocity-edit signature). */
  ramps: number;
  /** Black cinema bars at the top and bottom. */
  letterbox: boolean;
  colour: { brightness: number; saturation: number; warmth: number; magenta: number; contrast: number; shadows: number; highlights: number };
  /** The audio behaves like speech (FFmpeg's detector: music under a voice can fool it either way). */
  speechLike: boolean;
  /** Spoken words a minute from a transcript, when speech recognition is set up (undefined = not transcribed). */
  wordsPerMinute?: number;
  /** There is a soundtrack at all. */
  sound: boolean;
}

/** What a viewer (the AI) saw. Every field has a safe default, so a partial answer still helps. */
const LOOKS = ["natural", "teal", "film", "punch", "mono", "neon", "bright", "soft"] as const;
const GENRES = ["none", "phonk", "trap", "electronic", "pop", "lofi", "acoustic", "cinematic", "funny", "other"] as const;
const ViewSchema = z.object({
  summary: z.string().catch(""),
  kind: z.enum(["talking", "voiceover", "montage"]).catch("montage"),
  vibe: z.enum(VIBES).optional().catch(undefined),
  energy: z.enum(["calm", "medium", "high"]).optional().catch(undefined),
  captions: z.boolean().optional().catch(undefined),
  captionStyle: z.enum(CAPTION_STYLE_IDS).optional().catch(undefined),
  captionPosition: z.enum(CAPTION_POSITIONS).optional().catch(undefined),
  title: z.boolean().optional().catch(undefined),
  textOverlays: z.enum(["none", "few", "many"]).optional().catch(undefined),
  emojis: z.boolean().optional().catch(undefined),
  zooms: z.boolean().optional().catch(undefined),
  speedRamps: z.boolean().optional().catch(undefined),
  shake: z.boolean().optional().catch(undefined),
  flashes: z.boolean().optional().catch(undefined),
  transitions: z.array(z.string()).optional().catch(undefined),
  broll: z.boolean().optional().catch(undefined),
  look: z.enum(LOOKS).optional().catch(undefined),
  music: z.enum(GENRES).optional().catch(undefined),
});
export type ReferenceView = z.infer<typeof ViewSchema>;

/** The reference's style, ready to apply to an edit. null = couldn't tell, so the user's own setting stays. */
export interface ReferenceStyle {
  /** How it was read: watched by Gemini, frames read by the vision model, or measured only. */
  source: "gemini" | "vision" | "measured";
  duration: number;
  aspect: Aspect;
  /** Typical seconds per shot, and how many cuts were seen. */
  pace: number;
  cuts: number;
  /** A talking head: someone speaks to camera and the edit is built around their words (a voiceover isn't one). */
  talking: boolean;
  /** The style it reads as, used for footage without talking (talking footage keeps a talking edit). */
  vibe: Vibe;
  energy: "calm" | "medium" | "high";
  fx: Fx;
  transitions?: Transition[];
  captions: { on: boolean; style?: CaptionStyleId; position?: CaptionPosition } | null;
  graphics: GraphicsLevel | null;
  emojis: boolean | null;
  zooms: boolean | null;
  broll: boolean | null;
  /** none = someone talks with no music under it; auto = music.  */
  music: "auto" | "none";
  musicMood?: string;
}

/* ---------------- measuring ---------------- */

const percentile = (sorted: ArrayLike<number>, p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))]!;

/** Tiny thumbnails of every frame (30 a second) of the reference's start, with brightness and colour per frame. */
async function thumbnails(file: string, hdr: boolean, dir: string): Promise<Thumb[]> {
  const out = path.join(dir, "thumbs.raw");
  await ffmpeg(["-t", String(SAMPLE_SECONDS), "-i", path.resolve(file), "-an", "-sn", "-dn", "-vf", `${hdrToSdr(hdr)}fps=${RATE},scale=${TW}:${TH}:flags=area,format=yuv444p`, "-f", "rawvideo", out], {
    timeoutMs: 5 * 60_000,
  });
  const raw = await readFile(out);
  const plane = TW * TH;
  const frames: Thumb[] = [];
  for (let at = 0; at + plane * 3 <= raw.length; at += plane * 3) {
    const y = raw.subarray(at, at + plane);
    const u = raw.subarray(at + plane, at + plane * 2);
    const v = raw.subarray(at + plane * 2, at + plane * 3);
    let sum = 0;
    let warmth = 0;
    let magenta = 0;
    let saturation = 0;
    const tone = { dark: 0, darkN: 0, light: 0, lightN: 0 };
    for (let k = 0; k < plane; k++) {
      const w = v[k]! - u[k]!;
      sum += y[k]!;
      warmth += w;
      magenta += v[k]! + u[k]! - 256;
      saturation += Math.hypot(u[k]! - 128, v[k]! - 128);
      if (y[k]! < 70) {
        tone.dark += w;
        tone.darkN++;
      } else if (y[k]! > 140) {
        tone.light += w;
        tone.lightN++;
      }
    }
    const m = sum / plane;
    let spread = 0;
    for (let k = 0; k < plane; k++) spread += (y[k]! - m) ** 2;
    const sd = Math.sqrt(spread / plane);
    const z = new Float32Array(plane);
    for (let k = 0; k < plane; k++) z[k] = (y[k]! - m) / (sd + 6);
    const sorted = Uint8Array.from(y).sort();
    frames.push({
      y: Uint8Array.from(y),
      z,
      mean: m,
      warmth: warmth / plane,
      magenta: magenta / plane,
      shadowWarmth: tone.darkN > plane * 0.08 ? tone.dark / tone.darkN : NaN,
      highlightWarmth: tone.lightN > plane * 0.05 ? tone.light / tone.lightN : NaN,
      saturation: saturation / plane,
      low: percentile(sorted, 0.1),
      high: percentile(sorted, 0.9),
    });
  }
  return frames;
}

/** How different two frames look, allowing a small shift of one against the other (0 = identical). */
function frameDistance(a: Thumb, b: Thumb, shift = SHIFT): number {
  let best = Infinity;
  for (let dy = -shift; dy <= shift; dy++) {
    for (let dx = -shift; dx <= shift; dx++) {
      let sum = 0;
      let n = 0;
      for (let y = SHIFT; y < TH - SHIFT; y++) {
        for (let x = SHIFT; x < TW - SHIFT; x++) {
          sum += Math.abs(a.z[y * TW + x]! - b.z[(y + dy) * TW + x + dx]!);
          n++;
        }
      }
      best = Math.min(best, sum / n);
    }
  }
  return best;
}

/** White flashes: frames clearly brighter than the frames on BOTH sides (a cut into a bright scene stays bright). */
export function findFlashes(means: number[]): Array<{ from: number; to: number }> {
  const out: Array<{ from: number; to: number }> = [];
  for (let i = 0; i < means.length; i++) {
    const before = means.slice(Math.max(0, i - 8), Math.max(0, i - 2));
    const after = means.slice(i + 3, i + 9);
    if (before.length < 3 || after.length < 3) continue;
    const base = Math.max(median(before), median(after));
    if (means[i]! - base < 30 || (means[i]! < 110 && means[i]! < base * 1.6)) continue;
    const last = out[out.length - 1];
    if (last && i - last.to <= 3) last.to = i;
    else out.push({ from: i, to: i });
  }
  return out;
}

/**
 * Cut frames: the frames on either side of a boundary differ at every distance (one, three and five frames apart).
 * A shake or a zoom pulse moves the picture for a frame or two and comes back, so one of the pairs still matches.
 */
export function findCuts(frames: Thumb[], flashes: Array<{ from: number; to: number }>): number[] {
  const cuts: Array<{ i: number; score: number }> = [];
  for (let c = 3; c + 2 < frames.length; c++) {
    // Cheap test first: no change between neighbours means no cut.
    if (frameDistance(frames[c - 1]!, frames[c]!, 0) < CUT_THRESHOLD) continue;
    const score = Math.min(frameDistance(frames[c - 1]!, frames[c]!), frameDistance(frames[c - 2]!, frames[c + 1]!), frameDistance(frames[c - 3]!, frames[c + 2]!));
    if (score < CUT_THRESHOLD) continue;
    // A long white flash changes every pair; it's a cut only if the picture after the flash is a different one.
    const flash = flashes.find((f) => c >= f.from - 2 && c <= f.to + 2);
    if (flash && flash.from >= 1 && flash.to + 3 < frames.length && frameDistance(frames[flash.from - 1]!, frames[flash.to + 3]!) < CUT_THRESHOLD) continue;
    const last = cuts[cuts.length - 1];
    if (last && c - last.i < RATE * 0.2) {
      if (score > last.score) cuts[cuts.length - 1] = { i: c, score };
      continue;
    }
    cuts.push({ i: c, score });
  }
  return cuts.map((c) => c.i);
}

/** Frames where the whole picture jumps from the one before but matches once shifted back: a shake, not new content. */
function shiftedJumps(frames: Thumb[]): Uint8Array {
  const jumps = new Uint8Array(frames.length);
  for (let i = 1; i < frames.length; i++) {
    const still = frameDistance(frames[i - 1]!, frames[i]!, 0);
    if (still >= 0.3 && frameDistance(frames[i - 1]!, frames[i]!) < still * 0.55) jumps[i] = 1;
  }
  return jumps;
}

/** Beat shakes per minute: one per burst of jumps (a shake rings for a few frames), none at a cut. */
function countJolts(jumps: Uint8Array, cuts: number[]): number {
  let jolts = 0;
  let last = -99;
  for (let i = 1; i < jumps.length; i++) {
    if (!jumps[i] || cuts.some((c) => Math.abs(c - i) <= 2) || i - last < 4) continue;
    jolts++;
    last = i;
  }
  return jumps.length ? (jolts / jumps.length) * RATE * 60 : 0;
}

/** Mean of the lowest 70% of the values. */
const calm = (xs: number[]) => mean([...xs].sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(xs.length * 0.7))));

/**
 * Share of shots of about 0.7 s or more whose movement drops sharply after the start (raced in, then slow motion).
 * Flashes and shakes are left out of both halves: at a fast tempo a beat shake lands in the slow-motion half of every
 * two-beat shot and would hide the drop (and on still footage it would fake one).
 */
function rampShare(frames: Thumb[], cuts: number[], flashes: Array<{ from: number; to: number }>, jumps: Uint8Array): number {
  const motion = frames.map((f, i) => {
    if (!i) return 0;
    const p = frames[i - 1]!;
    let s = 0;
    for (let k = 0; k < f.y.length; k++) s += Math.abs(f.y[k]! - p.y[k]!);
    return s / f.y.length;
  });
  const bounds = [0, ...cuts, frames.length];
  let long = 0;
  let ramped = 0;
  for (let s = 0; s + 1 < bounds.length; s++) {
    const a = bounds[s]! + 2;
    const b = bounds[s + 1]! - 1;
    if (b - a < RATE * 0.6) continue;
    // A shake rings for about a fifth of a second after its jump.
    const usable = (i: number) => !flashes.some((f) => i >= f.from - 1 && i <= f.to + 6) && !jumps.subarray(Math.max(0, i - 4), i + 1).some(Boolean);
    const early = motion.slice(a, a + Math.round((b - a) * 0.3)).filter((_, k) => usable(a + k));
    const lateStart = b - Math.round((b - a) * 0.5);
    const late = motion.slice(lateStart, b).filter((_, k) => usable(lateStart + k));
    if (early.length < 3 || late.length < 3) continue;
    long++;
    // The quieter 70% of each half: a beat shake mid-shot jolts a few frames, and slow motion repeats frames (motion
    // 0, then a full step), neither of which may hide the drop.
    if (calm(early) > 3 && calm(early) > 2.2 * calm(late) + 1) ramped++;
  }
  return long >= 3 ? ramped / long : 0;
}

/** Black bars at the top and bottom of bright frames (thin ones: a wide video inside a tall frame isn't a look). */
function hasLetterbox(frames: Thumb[]): boolean {
  const bright = frames.filter((f) => f.mean > 45);
  if (bright.length < 10) return false;
  const rowMax = (f: Thumb, row: number) => {
    let m = 0;
    for (let x = 0; x < TW; x++) m = Math.max(m, f.y[row * TW + x]!);
    return m;
  };
  const barRows = (f: Thumb, from: number, step: number) => {
    let n = 0;
    for (let r = from; r >= 0 && r < TH && rowMax(f, r) < 32; r += step) n++;
    return n;
  };
  // Thin bars on both sides; dark footage can run into one of them, so only one side has to stay thin.
  const thin = (n: number) => n >= 2 && n <= 8;
  const withBars = bright.filter((f) => {
    const top = barRows(f, 0, 1);
    const bottom = barRows(f, TH - 1, -1);
    return top >= 2 && bottom >= 2 && (thin(top) || thin(bottom));
  });
  return withBars.length / bright.length >= 0.75;
}

/** Average loudness of the start (dB); -91 for silence or no audio. */
async function loudness(file: string): Promise<number> {
  try {
    const { stderr } = await ffmpeg(["-t", String(SAMPLE_SECONDS), "-i", path.resolve(file), "-vn", "-sn", "-dn", "-af", "volumedetect", "-f", "null", "-"], { timeoutMs: 2 * 60_000 });
    const m = stderr.match(/mean_volume:\s*(-?[\d.]+|-inf) dB/);
    return m && m[1] !== "-inf" ? Number(m[1]) : -91;
  } catch {
    return -91;
  }
}

/** Everything FFmpeg can tell about how the reference is edited. */
export async function measureReference(file: string, dir: string): Promise<ReferenceMeasure> {
  const info = await probe(file);
  if (info.duration < 1) throw new Error("the reference video is too short to read");
  await mkdir(dir, { recursive: true });
  const frames = await thumbnails(file, info.hdr, dir);
  if (frames.length < RATE) throw new Error("the reference video could not be read");
  const sampled = frames.length / RATE;
  const flashSpans = findFlashes(frames.map((f) => f.mean));
  const cutFrames = findCuts(frames, flashSpans);
  const bounds = [0, ...cutFrames, frames.length];
  const shots = bounds.slice(1).map((b, i) => (b - bounds[i]!) / RATE);
  // A long final or opening hold says little about the rhythm: the typical (median) shot does.
  const pace = cutFrames.length >= 2 ? median(shots) : sampled / (cutFrames.length + 1);
  const jumps = shiftedJumps(frames);

  const [voice, level] = await Promise.all([detectVoice({ path: path.resolve(file), duration: info.duration, hasAudio: info.hasAudio }).catch(() => null), info.hasAudio ? loudness(file) : Promise.resolve(-91)]);
  const sorted = (pick: (f: Thumb) => number) => frames.map(pick).sort((a, b) => a - b);
  return {
    duration: round3(info.duration),
    width: info.width,
    height: info.height,
    sampled: round3(sampled),
    cuts: cutFrames.map((i) => round3(i / RATE)),
    flashes: flashSpans.map((f) => round3(f.from / RATE)),
    pace: round3(clamp(pace, 0.25, 30)),
    jolts: Math.round(countJolts(jumps, cutFrames)),
    ramps: round3(rampShare(frames, cutFrames, flashSpans, jumps)),
    letterbox: hasLetterbox(frames),
    colour: {
      brightness: Math.round(median(sorted((f) => f.mean))),
      saturation: round3(median(sorted((f) => f.saturation))),
      warmth: round3(median(sorted((f) => f.warmth))),
      magenta: round3(median(sorted((f) => f.magenta))),
      contrast: Math.round(median(sorted((f) => f.high - f.low))),
      // Warmth of the shadows and of the highlights (teal-and-orange grading cools one and warms the other).
      shadows: round3(median(frames.map((f) => f.shadowWarmth).filter((w) => !Number.isNaN(w)))),
      highlights: round3(median(frames.map((f) => f.highlightWarmth).filter((w) => !Number.isNaN(w)))),
    },
    speechLike: Boolean(voice?.speechLike && voice.ratio > 0.35),
    sound: info.hasAudio && level > -45,
  };
}

/**
 * The grade the measured colour clearly shows: black and white, or dark magenta night colour. Average colour can't
 * tell a teal or film grade from footage that is simply cool or warm (tested on KivoEdit's own graded exports), so
 * those come from the AI's eyes only.
 */
export function gradeFromColour(c: ReferenceMeasure["colour"]): GradeId | undefined {
  if (c.saturation < 4) return "mono";
  if (c.brightness < 95 && c.magenta > 6 && c.saturation > 14) return "neon";
  return undefined;
}

/* ---------------- viewing (AI) ---------------- */

const VIEW_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One sentence on HOW the video is edited (pacing, effects, colour, text, music), not what it shows. Max 25 words." },
    kind: { type: "string", enum: ["talking", "voiceover", "montage"], description: "talking = a person on screen talks to the camera (talking head, podcast); voiceover = footage with a narrator's voice over it; montage = footage cut to music, nobody talking." },
    vibe: { type: "string", enum: [...VIBES], description: "Closest editing style: hype = fast beat cuts and punch; fitness = aggressive gym/sport cuts; aesthetic = slow, soft, dreamy; cinematic = long shots, film look; funny = meme timing; vlog = story in order; talking = talking head with jump cuts." },
    energy: { type: "string", enum: ["calm", "medium", "high"] },
    captions: { type: "boolean", description: "Spoken words appear on screen as captions." },
    captionStyle: {
      type: "string",
      enum: [...CAPTION_STYLE_IDS],
      description:
        "Closest caption look: bold = heavy white with the spoken word highlighted yellow; karaoke = colour sweeps word by word; minimal = small clean text; boxed = text on white cards; neon = glowing; classic = elegant italic serif; impact = tall condensed, one or two words at a time; cinema = spaced film subtitles; comic = comic-book; bubble = playful rounded; marker = hand-written; retro = warm 70s.",
    },
    captionPosition: { type: "string", enum: [...CAPTION_POSITIONS] },
    title: { type: "boolean", description: "A big title or hook text in the first seconds." },
    textOverlays: { type: "string", enum: ["none", "few", "many"], description: "On-screen text other than captions (labels, lists, numbers)." },
    emojis: { type: "boolean", description: "Emojis pop up on screen." },
    zooms: { type: "boolean", description: "Punch-in zooms on the speaker or the action." },
    speedRamps: { type: "boolean", description: "Clips race fast and then drop into slow motion (velocity edit)." },
    shake: { type: "boolean", description: "Camera-shake hits added on the beat." },
    flashes: { type: "boolean", description: "White flashes on cuts or beats." },
    transitions: { type: "array", items: { type: "string", enum: [...TRANSITIONS] }, description: "Transitions between shots: cut, flash, dip (through black), zoom, whip (fast pan blur), glitch, blur, leak (light leak)." },
    broll: { type: "boolean", description: "Cutaway footage over a speaker's voice." },
    look: { type: "string", enum: [...LOOKS], description: "teal = dark teal and orange; film = warm faded film, grain; punch = hard contrast, vivid; mono = black and white; neon = magenta and cyan night colour; bright = clean and vivid; soft = pale, low contrast; natural = ungraded." },
    music: { type: "string", enum: [...GENRES], description: "The soundtrack's genre (none = no music)." },
  },
  required: ["summary", "kind", "vibe", "energy", "captions", "title", "textOverlays", "emojis", "zooms", "speedRamps", "shake", "flashes", "transitions", "broll", "look", "music"],
};

function viewPrompt(m: ReferenceMeasure): string {
  return [
    "A creator wants their own footage edited exactly like this short video. Describe HOW it is edited, not what it shows.",
    `It is ${m.duration.toFixed(1)} s long${m.duration > m.sampled + 1 ? ` (you see the first ${Math.round(m.sampled)} s)` : ""}; measured: ${m.cuts.length} cuts, a shot every ${m.pace.toFixed(1)} s on average${m.flashes.length ? `, ${m.flashes.length} white flashes` : ""}.`,
    "Only report what you can see or hear; when unsure, answer false or none.",
  ].join("\n");
}

/** Make the sample the AI sees: the start of the reference, small, at the analysis frame rate, with its sound. */
async function makeSample(file: string, info: { hdr: boolean; hasAudio: boolean }, out: string): Promise<void> {
  await ffmpeg([
    "-t",
    String(SAMPLE_SECONDS),
    "-i",
    path.resolve(file),
    "-vf",
    `${hdrToSdr(info.hdr)}scale=540:540:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=${PROXY_FPS}`,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "30",
    ...(info.hasAudio ? ["-c:a", "aac", "-b:a", "48k", "-ac", "1"] : ["-an"]),
    "-movflags",
    "+faststart",
    out,
  ]);
}

/** Gemini watches the sample (several frames a second, so flashes, ramps and shakes are visible) and listens. */
async function viewWithGemini(sample: string, m: ReferenceMeasure, usage: Usage): Promise<ReferenceView> {
  const ai = new GoogleGenAI({ apiKey: config.geminiKey });
  const { part, cleanup } = await videoPart(ai, sample);
  try {
    const { res, provider } = await generate({
      model: config.geminiModel,
      contents: createUserContent([{ ...part, videoMetadata: { fps: m.sampled <= 45 ? 5 : 3 } }, viewPrompt(m)]),
      config: { responseMimeType: "application/json", responseJsonSchema: VIEW_SCHEMA, mediaResolution: MediaResolution.MEDIA_RESOLUTION_LOW, temperature: 0.2 },
      thinking: ThinkingLevel.LOW,
      timeoutMs: 60_000,
      maxAttempts: 2,
    });
    addUsage(usage, provider, res);
    if (!res.text) throw new Error("Gemini returned an empty answer");
    return ViewSchema.parse(JSON.parse(res.text));
  } finally {
    await cleanup?.();
  }
}

/** The vision model reads contact sheets of frames: no motion or sound, so it describes the text and the look. */
async function viewWithFrames(sample: string, info: { width: number; height: number; hasAudio: boolean }, m: ReferenceMeasure, dir: string, usage: Usage): Promise<ReferenceView> {
  const asset: Asset = { id: "ref", path: sample, name: "reference", sha256: "", duration: m.sampled, width: info.width, height: info.height, fps: PROXY_FPS, hasAudio: info.hasAudio, hdr: false };
  const times = frameTimes(Math.min(m.sampled, 24)).map((t) => round3((t * m.sampled) / Math.min(m.sampled, 24)));
  const sheets = await contactSheets(asset, sample, times, dir);
  if (!sheets.length) throw new Error("no frames could be read");
  const text = [
    viewPrompt(m),
    `The images are contact sheets of ${times.length} frames from it, in reading order (left to right, top to bottom).`,
    "Reply with JSON only, these keys:",
    `{"summary": "...", "kind": "talking|voiceover|montage", "vibe": "${VIBES.join("|")}", "captions": true|false, "captionStyle": "${CAPTION_STYLE_IDS.join("|")}", "captionPosition": "bottom|middle|top", "title": true|false, "textOverlays": "none|few|many", "emojis": true|false, "look": "${LOOKS.join("|")}"}`,
    "kind: talking = a person faces the camera and talks in most frames; voiceover = footage with captions but nobody talking to camera; montage = footage, no captions.",
    "captionStyle: bold = heavy white with one word highlighted yellow; karaoke = word-by-word colour; minimal = small clean; boxed = on white cards; impact = tall condensed 1-2 words; cinema = spaced film subtitles; classic = italic serif.",
  ].join("\n");
  const reply = await askVision(sheets.slice(0, 2), text, usage);
  const body = reply.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const a = body.indexOf("{");
  const b = body.lastIndexOf("}");
  if (a === -1 || b <= a) throw new Error("the vision model's answer had no JSON in it");
  // Frames can't show motion or sound: those stay unknown (the measurements decide them).
  const view = ViewSchema.parse(JSON.parse(body.slice(a, b + 1)));
  return { ...view, zooms: undefined, speedRamps: undefined, shake: undefined, flashes: undefined, transitions: undefined, broll: undefined, music: undefined, energy: undefined };
}

/* ---------------- the style ---------------- */

const nearestAspect = (w: number, h: number): Aspect => {
  const r = w / h;
  return r < 0.8 ? "9:16" : r > 1.25 ? "16:9" : "1:1";
};

const MOOD_OF: Partial<Record<(typeof GENRES)[number], string>> = { phonk: "phonk", trap: "trap", electronic: "electronic", pop: "pop", lofi: "lofi", acoustic: "acoustic", cinematic: "cinematic", funny: "funny" };

/** Measurements and (when there is one) the AI's view, turned into a style. Pure: tested in scripts/skills-check.ts. */
export function styleFrom(m: ReferenceMeasure, view: ReferenceView | null, source: ReferenceStyle["source"]): ReferenceStyle {
  // Speech: a transcript's word rate when there is one (FFmpeg's detector is easily fooled by music under a voice).
  const speech = m.wordsPerMinute !== undefined ? m.wordsPerMinute >= 60 : m.speechLike;
  // A talking head, not a voiceover: Gemini watches and listens; frames alone need the speech to agree; measurements
  // alone take speech over slow cutting (a narrated montage cuts fast).
  const talking = view && source === "gemini" ? view.kind === "talking" : view ? view.kind === "talking" && speech : speech && m.pace >= 1.8;
  const perMinute = (n: number) => (n / Math.max(1, m.sampled)) * 60;
  const energy = view?.energy ?? (m.pace < 1.1 || perMinute(m.flashes.length) > 8 ? "high" : m.pace > 2.4 ? "calm" : "medium");
  const look = view?.look;
  const grade: GradeId | undefined = m.colour.saturation < 4 ? "mono" : look && (GRADE_IDS as readonly string[]).includes(look) ? (look as GradeId) : look === "natural" || look === "bright" || look === "soft" ? undefined : gradeFromColour(m.colour);
  const montage: Vibe | undefined = view?.vibe && view.vibe !== "talking" ? view.vibe : undefined;
  const vibe: Vibe =
    montage ?? (energy === "high" ? "hype" : energy === "calm" ? (m.pace >= 2.2 && (m.letterbox || grade === "film" || grade === "teal") ? "cinematic" : "aesthetic") : talking ? "vlog" : m.pace < 1.6 ? "hype" : "vlog");
  // Flashes: several measured, or the viewer saw them and at least one was measured.
  const flash = m.flashes.length >= 3 || (Boolean(view?.flashes) && m.flashes.length >= 1);
  const fx: Fx = {
    // Ramps: a good share of the shots of a beat-cut edit, or the viewer saw them and some were measured.
    velocity: !talking && ((m.ramps >= 0.34 && m.cuts.length >= 5 && m.pace < 1.6) || Boolean(view?.speedRamps && m.ramps >= 0.15)),
    flash,
    shake: !talking && (m.jolts >= 18 || Boolean(view?.shake && m.jolts >= 6)),
    letterbox: m.letterbox,
    // The cut-out effects aren't read from a reference yet: its style has none of them.
    intro: false,
    outline: false,
    clones: false,
    ...(grade ? { grade } : {}),
  };
  const transitions = view?.transitions?.filter((t): t is Transition => (TRANSITIONS as readonly string[]).includes(t));
  const captions = view && (view.captions || talking) ? { on: Boolean(view.captions), ...(view.captions && view.captionStyle ? { style: view.captionStyle } : {}), ...(view.captions && view.captionPosition ? { position: view.captionPosition } : {}) } : null;
  const graphics: GraphicsLevel | null = view && view.textOverlays !== undefined ? (view.textOverlays === "many" ? "rich" : view.title || view.textOverlays === "few" ? "subtle" : "off") : null;
  const genre = view?.music;
  return {
    source,
    duration: m.duration,
    aspect: nearestAspect(m.width, m.height),
    pace: round3(clamp(m.pace, 0.3, 8)),
    cuts: m.cuts.length,
    talking,
    vibe,
    energy,
    fx,
    ...(transitions?.length ? { transitions: [...new Set<Transition>(["cut", ...transitions])] } : {}),
    captions,
    graphics,
    emojis: view?.emojis ?? null,
    zooms: view?.zooms ?? null,
    broll: talking && view?.broll !== undefined ? view.broll : null,
    // Only a talking head with no music under it means "no music": a silent or muted montage still gets music.
    music: talking && genre === "none" ? "none" : "auto",
    musicMood: (genre && MOOD_OF[genre]) ?? (energy === "high" && !talking ? "energetic" : energy === "calm" ? "chill" : undefined),
  };
}

const GRADE_WORDS: Record<GradeId, string> = { teal: "dark teal grade", film: "warm film grade", punch: "hard, vivid grade", mono: "black and white", neon: "neon night colour" };

/** The style in a few plain words, for the chat ("a cut every 0.9 s · speed ramps · white flashes · teal grade"). */
export function describeStyle(s: ReferenceStyle): string {
  const parts: string[] = [];
  parts.push(s.talking ? "talking, cut tight" : s.cuts ? `a cut every ${s.pace.toFixed(1)} s` : "long, unhurried shots");
  if (s.fx.velocity) parts.push("speed ramps");
  if (s.fx.flash) parts.push("white flashes on the beat");
  if (s.fx.shake) parts.push("camera shake");
  if (s.fx.letterbox) parts.push("cinema bars");
  if (s.fx.grade) parts.push(GRADE_WORDS[s.fx.grade]);
  if (s.captions?.on) parts.push(`${s.captions.style ? `${s.captions.style} ` : ""}captions${s.captions.position === "top" ? " at the top" : s.captions.position === "middle" ? " in the middle" : ""}`);
  else if (s.captions && !s.captions.on) parts.push("no captions");
  if (s.graphics === "off") parts.push("no titles");
  else if (s.graphics === "rich") parts.push("lots of on-screen text");
  if (s.emojis) parts.push("emojis");
  if (s.music === "none") parts.push("no music");
  else if (s.musicMood && !["energetic", "chill"].includes(s.musicMood)) parts.push(`${s.musicMood} music`);
  parts.push(`${Math.round(s.duration)} s long`);
  return parts.join(" · ");
}

/** Settings the user chose themselves: the reference doesn't override them. */
export interface ReferenceLocks {
  vibe?: boolean;
  length?: boolean;
  aspect?: boolean;
  captions?: boolean;
  music?: boolean;
  graphics?: boolean;
  animation?: boolean;
}

/** The edit's options with the reference's style applied, leaving what the user chose themselves alone. */
export function applyReference(o: EditOptions, s: ReferenceStyle, name: string, lock: ReferenceLocks = {}): EditOptions {
  const summary = describeStyle(s);
  const next: EditOptions = {
    ...o,
    // Talking footage still gets a talking edit (decided after watching it); otherwise this style is used.
    reference: { name: name.slice(0, 120), summary: summary.slice(0, 400), vibe: s.vibe },
    fx: { ...o.fx, ...s.fx },
    ...(s.transitions ? { transitions: s.transitions } : {}),
    ...(s.musicMood ? { musicMood: s.musicMood } : {}),
  };
  if (!o.keepCut) next.pace = s.pace;
  if (!lock.animation && !o.keepCut) next.animation = s.energy === "high" ? "max" : s.energy === "calm" ? "minimal" : o.animation;
  if (!lock.captions && s.captions) {
    next.captions = { ...o.captions, enabled: s.captions.on, ...(s.captions.style ? { style: s.captions.style } : {}), ...(s.captions.position ? { position: s.captions.position } : {}) };
    if (s.captions.style) next.captionsAuto = false;
  }
  if (!lock.graphics && s.graphics) next.graphics = s.graphics;
  if (s.emojis !== null) next.emojis = s.emojis;
  if (s.zooms !== null) next.zooms = s.zooms;
  if (s.broll !== null) next.broll = s.broll;
  if (!lock.music && s.music === "none" && !o.keepCut) next.music = "none";
  if (!lock.length && !o.keepCut) {
    next.length = o.shorts ? clamp(Math.round(s.duration), 20, 60) : clamp(Math.round(s.duration), 6, 90);
    next.autoLength = false;
  }
  if (!lock.aspect && !o.shorts) next.aspect = s.aspect;
  const brief = `Edit it like the user's reference video: ${summary}.`;
  next.brief = (o.brief ? `${brief} ${o.brief}` : brief).slice(0, 500);
  return next;
}

/** Measure the reference, have it watched when an AI is set up, and return its style. Never throws on the AI part. */
export async function analyzeReference(file: string, opts: { dir: string; usage: Usage; ai?: boolean }): Promise<{ style: ReferenceStyle; measure: ReferenceMeasure; warnings: string[] }> {
  await rm(opts.dir, { recursive: true, force: true });
  await mkdir(opts.dir, { recursive: true });
  const warnings: string[] = [];
  try {
    const measure = await measureReference(file, opts.dir);
    let view: ReferenceView | null = null;
    let source: ReferenceStyle["source"] = "measured";
    if (opts.ai !== false && (config.geminiKey || config.groqKey)) {
      const info = await probe(file);
      const sample = path.join(opts.dir, "sample.mp4");
      await makeSample(file, info, sample);
      if (config.geminiKey) {
        try {
          view = await viewWithGemini(sample, measure, opts.usage);
          source = "gemini";
        } catch (e) {
          warnings.push(`Gemini couldn't watch the reference: ${errorMessage(e).slice(0, 200)}`);
        }
      }
      if (!view && config.groqKey && config.visionModel !== "off") {
        try {
          const sheets = path.join(opts.dir, "sheets");
          await mkdir(sheets, { recursive: true });
          view = await viewWithFrames(sample, info, measure, sheets, opts.usage);
          source = "vision";
        } catch (e) {
          warnings.push(`The vision model couldn't read the reference: ${errorMessage(e).slice(0, 200)}`);
        }
      }
      // Without Gemini's ears, a transcript says how much is spoken (frames and FFmpeg can't tell a voice from music).
      if (source !== "gemini" && config.groqKey && info.hasAudio) {
        try {
          const asset: Asset = { id: "ref", path: sample, name: "reference", sha256: "", duration: measure.sampled, width: info.width, height: info.height, fps: PROXY_FPS, hasAudio: true, hdr: false };
          const words = await transcribe(asset, path.join(opts.dir, "speech.flac"), opts.usage);
          measure.wordsPerMinute = Math.round((words.length / Math.max(1, measure.sampled)) * 60);
        } catch (e) {
          warnings.push(`Couldn't transcribe the reference: ${errorMessage(e).slice(0, 200)}`);
        }
      }
    }
    return { style: styleFrom(measure, view, source), measure, warnings };
  } finally {
    await rm(opts.dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
