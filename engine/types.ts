import { z } from "zod";

export const VIBES = ["hype", "aesthetic", "cinematic", "funny", "vlog", "fitness", "talking"] as const;
export const ANIMATION_LEVELS = ["minimal", "medium", "max"] as const;
export const LENGTHS = [15, 30, 45, 60, 90] as const;
export const CAPTION_STYLE_IDS = ["bold", "karaoke", "minimal", "boxed", "neon", "classic", "impact", "cinema", "comic", "bubble", "marker", "retro"] as const;
export const MUSIC_MODES = ["auto", "none", "original"] as const;
export const EFFECTS = ["none", "zoom_in", "zoom_out", "punch_in", "shake", "pan_left", "pan_right"] as const;
export const TRANSITIONS = ["cut", "flash", "dip", "zoom", "whip"] as const;
export const ASPECTS = ["9:16", "1:1", "16:9"] as const;
export const GRAPHICS_LEVELS = ["off", "subtle", "rich"] as const;
export const GRAPHIC_TYPES = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"] as const;

export type Vibe = (typeof VIBES)[number];
export type AnimationLevel = (typeof ANIMATION_LEVELS)[number];
export type CaptionStyleId = (typeof CAPTION_STYLE_IDS)[number];
export type MusicMode = (typeof MUSIC_MODES)[number];
export type Effect = (typeof EFFECTS)[number];
export type Transition = (typeof TRANSITIONS)[number];
export type Aspect = (typeof ASPECTS)[number];
export type GraphicsLevel = (typeof GRAPHICS_LEVELS)[number];
export type GraphicType = (typeof GRAPHIC_TYPES)[number];

/** What the user picks (or what the prompt implies). */
export const EditOptionsSchema = z.object({
  vibe: z.enum(VIBES),
  /** Let Volt pick the vibe after watching the footage (speech-heavy -> vlog/talking, else hype). */
  autoVibe: z.boolean().default(false),
  /** Target length in seconds. */
  length: z.number().min(5).max(180),
  /** Let Volt pick the length from the amount of usable footage. */
  autoLength: z.boolean().default(false),
  animation: z.enum(ANIMATION_LEVELS),
  captions: z.object({ enabled: z.boolean(), style: z.enum(CAPTION_STYLE_IDS) }),
  /** auto = library track matched to the vibe, none = silence + speech, original = keep clip audio. */
  music: z.enum(MUSIC_MODES),
  graphics: z.enum(GRAPHICS_LEVELS).default("subtle"),
  sfx: z.boolean().default(true),
  note: z.string().max(1000).optional(),
  resolution: z.enum(["720p", "1080p"]).default("1080p"),
  aspect: z.enum(ASPECTS).default("9:16"),
  watermark: z.boolean().default(false),
  /** Change the seed to get a different edit of the same footage ("Regenerate"). */
  seed: z.number().int().default(1),
  /** Separate seed for the music pick, so "new music" doesn't reshuffle the whole edit. */
  musicSeed: z.number().int().default(1),
  /** The user didn't pick a caption style: it follows the style (vibe), including one Volt picks automatically. */
  captionsAuto: z.boolean().default(false),
  /** Enhance mode: keep the user's cut (order and timing) and only add captions, zooms, graphics and audio polish. */
  keepCut: z.boolean().default(false),
  /** Footage ranges the user removed. */
  exclude: z.array(z.object({ assetId: z.string(), start: z.number(), end: z.number() })).default([]),
});
export type EditOptions = z.infer<typeof EditOptionsSchema>;
export type EditOptionsInput = z.input<typeof EditOptionsSchema>;

export interface Asset {
  id: string;
  path: string;
  name: string;
  sha256: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  hdr: boolean;
}

export interface Word {
  text: string;
  start: number;
  end: number;
}

/** One usable moment inside a clip, produced by the analyzer (Gemini or heuristic). */
export const SegmentSchema = z.object({
  start: z.number(),
  end: z.number(),
  description: z.string(),
  tags: z.array(z.string()),
  interest: z.number().min(0).max(1),
  quality: z.number().min(0).max(1),
  motion: z.enum(["low", "medium", "high"]),
  subjectX: z.number().min(0).max(1),
  subjectY: z.number().min(0).max(1),
  hasSpeech: z.boolean(),
  bestMoment: z.number(),
});
export type SegmentData = z.infer<typeof SegmentSchema>;
export interface Segment extends SegmentData {
  id: string;
  assetId: string;
}

export interface ClipAnalysis {
  assetId: string;
  sha256: string;
  source: "gemini" | "heuristic";
  summary: string;
  hasSpeech: boolean;
  segments: Segment[];
  words: Word[];
}

/** A shot on the output timeline. Duration on the timeline = (out - in) / speed. */
export const ShotSchema = z.object({
  assetId: z.string(),
  in: z.number(),
  out: z.number(),
  speed: z.number().min(0.5).max(2).default(1),
  /** Crop center (0..1) used when the source is not the output aspect ratio. */
  cx: z.number().min(0).max(1).default(0.5),
  cy: z.number().min(0).max(1).default(0.5),
  effect: z.enum(EFFECTS).default("none"),
  strength: z.number().min(0).max(1).default(0.5),
  transitionIn: z.enum(TRANSITIONS).default("cut"),
  keepAudio: z.boolean().default(false),
});
export type Shot = z.infer<typeof ShotSchema>;

export interface TextOverlay {
  text: string;
  start: number;
  end: number;
}

/** A motion graphic on the output timeline, rendered as animated ASS (libass) over the video. */
export const GraphicSchema = z.object({
  type: z.enum(GRAPHIC_TYPES),
  start: z.number(),
  end: z.number(),
  /** hook / callout / emphasis / cta text, number label, or list title. */
  text: z.string().max(90).default(""),
  /** number: the value to count up to, e.g. "10K", "$5,000", "73%". */
  value: z.string().max(24).optional(),
  /** list: up to 5 short items. */
  items: z.array(z.string().max(48)).max(5).optional(),
});
export type Graphic = z.infer<typeof GraphicSchema>;

export interface MusicChoice {
  trackId: string;
  file: string;
  /** Where in the track the edit starts (seconds). */
  start: number;
  volume: number;
  duck: boolean;
  bpm: number;
}

/** Edit Decision List: the full recipe for a render. The AI writes it, code validates it, FFmpeg renders it. */
export interface EDL {
  version: 1;
  width: number;
  height: number;
  fps: number;
  duration: number;
  shots: Shot[];
  /** Legacy on-screen texts (rendered as hook graphics). */
  texts: TextOverlay[];
  graphics: Graphic[];
  /** Accent color for motion graphics (#RRGGBB). */
  accent: string;
  sfx: boolean;
  music: MusicChoice | null;
  originalAudioVolume: number;
  captions: { enabled: boolean; style: CaptionStyleId };
  watermark: boolean;
  planner: "ai" | "rules";
  title: string;
}

export interface Usage {
  geminiInputTokens: number;
  geminiOutputTokens: number;
  whisperSeconds: number;
}

export const newUsage = (): Usage => ({ geminiInputTokens: 0, geminiOutputTokens: 0, whisperSeconds: 0 });

export const shotDuration = (s: Pick<Shot, "in" | "out" | "speed">) => (s.out - s.in) / s.speed;
