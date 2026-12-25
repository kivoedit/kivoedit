import { z } from "zod";
import type { QcReport } from "./qc";

export const VIBES = ["hype", "aesthetic", "cinematic", "funny", "vlog", "fitness", "talking"] as const;
export const ANIMATION_LEVELS = ["minimal", "medium", "max"] as const;
export const LENGTHS = [15, 30, 45, 60, 90] as const;
export const CAPTION_STYLE_IDS = ["bold", "karaoke", "minimal", "boxed", "neon", "classic", "impact", "cinema", "comic", "bubble", "marker", "retro"] as const;
export const MUSIC_MODES = ["auto", "none", "original"] as const;
/**
 * The 9 styles (engine/design.ts), each with its own editing skill for the director (engine/editor-skills/<look>.md):
 * graphics layered around the person, who is cut out of the frame so words can sit behind the head (Notebook puts the
 * footage in cards on a page instead). Archive has no person: it draws a whole story film from a voiceover (a paper
 * world that builds itself, maps, charts and huge serif words). Looks retired since (Depth word, Slam word, Gold word,
 * Halo, Studio, Explainer, Ribbon, Collage) parse to none on saved edits.
 */
export const DESIGNS = ["headline", "chrome", "poster", "notebook", "gilded", "velvet", "pulse", "glass", "archive"] as const;
export const EFFECTS = ["none", "zoom_in", "zoom_out", "punch_in", "shake", "pan_left", "pan_right"] as const;
export const TRANSITIONS = ["cut", "flash", "dip", "zoom", "whip", "glitch", "blur", "leak"] as const;
export const ASPECTS = ["9:16", "1:1", "16:9"] as const;
export const GRAPHICS_LEVELS = ["off", "subtle", "rich"] as const;
export const GRAPHIC_TYPES = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"] as const;
/**
 * How a look may draw a graphic when it has more than one way (engine/design.ts); a look without that way, and the
 * classic graphics layer, draw the type as usual. scene: a full-screen cutaway, the text as a stacked headline (value: a
 * big number). chip: a small glass notification card. crowd: a group of people, one lit up, joined by lines (one among
 * many, an audience, a network; value: a count). steps: a step slider moving through the items as they're said. chart:
 * a line rising to the value (falling when the value starts with "-"). page: a 3D app page flying over the screen,
 * the text as its headline (Gilded). phone: a glass phone card behind the speaker, the text on it (Velvet). orb: a gold
 * orb with the items orbiting it as they're said (Velvet).
 * versus: two cards side by side, one per item (a comparison). search: a search bar typing the words (a question,
 * something looked up). toggle: a switch flipping on (a choice, a yes or no). stack: numbered cards stacking up as the
 * items are said. click: a cursor clicking a button with the words.
 * map: a map with a pin on each place and a route between them. timeline: a timeline bar to the year. pie: a pie
 * chart of the share. height: a height chart of the figures (Archive).
 */
export const GRAPHIC_VARIANTS = ["scene", "chip", "crowd", "steps", "chart", "versus", "search", "page", "phone", "orb", "toggle", "stack", "click", "map", "timeline", "pie", "height"] as const;
export const CAPTION_POSITIONS = ["bottom", "middle", "top"] as const;
/** Languages captions can be translated into (engine/translate.ts): the ones the caption fonts can draw. */
export const CAPTION_LANGUAGES = ["en", "es", "pt", "fr", "de", "it", "id", "hi"] as const;
export type CaptionLanguage = (typeof CAPTION_LANGUAGES)[number];
export const LANGUAGE_NAMES: Record<CaptionLanguage, string> = { en: "English", es: "Spanish", pt: "Portuguese", fr: "French", de: "German", it: "Italian", id: "Indonesian", hi: "Hindi" };
export type CaptionPosition = (typeof CAPTION_POSITIONS)[number];
/** Colour grades a template can ask for instead of its style's own (engine/presets.ts GRADES). */
export const GRADE_IDS = ["teal", "film", "punch", "mono", "neon"] as const;
export type GradeId = (typeof GRADE_IDS)[number];

/**
 * Velocity ramp (montage shots without their own sound): the shot races in at high speed, then drops into slow motion
 * for the rest of it, so every cut lands like a hit. Speeds over fractions of the shot's OUTPUT time.
 */
export const VELOCITY: ReadonlyArray<{ frac: number; speed: number }> = [
  { frac: 0.28, speed: 2.6 },
  { frac: 0.14, speed: 1.2 },
  { frac: 0.58, speed: 0.42 },
];
/** Seconds of footage a velocity shot uses per second on screen. */
export const VELOCITY_GAIN = VELOCITY.reduce((s, p) => s + p.frac * p.speed, 0);

/** The editing effects a template turns on (engine/finalize.ts and engine/render.ts carry them out). */
export const FxSchema = z.object({
  /** Velocity ramps on the montage shots. */
  velocity: z.boolean().default(false),
  /** A white flash on every bar of the music. */
  flash: z.boolean().default(false),
  /** A camera shake on every beat. */
  shake: z.boolean().default(false),
  /** Black cinema bars at the top and bottom. */
  letterbox: z.boolean().default(false),
  /** Character intro: the opening shot freezes on a beat, the subject is cut out with a white outline over a dark copy of the frame, and the title slams in. */
  intro: z.boolean().default(false),
  /** Beat outline: a glowing outline around the person that flashes on every beat. */
  outline: z.boolean().default(false),
  /** Clone trail: copies of the person trail behind them on the drop. */
  clones: z.boolean().default(false),
  /** A colour grade instead of the style's own. */
  grade: z.enum(GRADE_IDS).optional().catch(undefined),
});
export type Fx = z.infer<typeof FxSchema>;
export const NO_FX: Fx = { velocity: false, flash: false, shake: false, letterbox: false, intro: false, outline: false, clones: false };
/** The template effects a person can switch on and off (the editor's Style tab, an agent's kivoedit_restyle). */
export const FX_KEYS = ["velocity", "flash", "shake", "letterbox", "intro", "outline", "clones"] as const satisfies ReadonlyArray<keyof Fx>;
export type FxKey = (typeof FX_KEYS)[number];
/** Each effect in a few words. `beats`: it follows the music's beats, so it needs library music. */
export const FX_INFO: Record<FxKey, { label: string; blurb: string; beats?: boolean }> = {
  velocity: { label: "Speed ramps", blurb: "Shots race in, then slow down" },
  flash: { label: "Beat flashes", blurb: "A white flash on every bar of the music", beats: true },
  shake: { label: "Beat shake", blurb: "The camera shakes on every beat", beats: true },
  letterbox: { label: "Cinema bars", blurb: "Black bars at the top and bottom" },
  intro: { label: "Character intro", blurb: "The first shot freezes, you're cut out and the title slams in" },
  outline: { label: "Beat outline", blurb: "A glowing outline around you that flashes on the beat" },
  clones: { label: "Clone trail", blurb: "Copies of you trail behind on the drop" },
};
/** Colour grades by name, with a swatch (shadows, highlights) for pickers. */
export const GRADE_INFO: Record<GradeId, { label: string; swatch: [string, string] }> = {
  teal: { label: "Teal & orange", swatch: ["#0f4c5c", "#f4a259"] },
  film: { label: "Film", swatch: ["#3d3a32", "#e8d9b5"] },
  punch: { label: "Punchy", swatch: ["#b5179e", "#ffd60a"] },
  mono: { label: "Black & white", swatch: ["#111111", "#eeeeee"] },
  neon: { label: "Neon", swatch: ["#3a0ca3", "#4cc9f0"] },
};

/** A caption word the user corrected (or removed with text ""), keyed by where it is spoken in the source clip. */
export const CaptionEditSchema = z.object({ assetId: z.string().max(16), start: z.number().min(0), text: z.string().max(60) });
export type CaptionEdit = z.infer<typeof CaptionEditSchema>;

export const CaptionsSchema = z.object({
  enabled: z.boolean(),
  style: z.enum(CAPTION_STYLE_IDS),
  position: z.enum(CAPTION_POSITIONS).default("bottom"),
  /** Size multiplier on the style's own size. */
  size: z.number().min(0.6).max(1.6).default(1),
  /** Show the captions translated into this language (unset = the language spoken). */
  language: z.enum(CAPTION_LANGUAGES).optional().catch(undefined),
});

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
/** Internal template brief limit: generous for rich skill guidance, bounded for cost/abuse. */
export const BRIEF_MAX = 10000;
/** User-facing prompt limit. */
export const PROMPT_MAX = 5000;

export const EditOptionsSchema = z.object({
  vibe: z.enum(VIBES),
  /** Let KivoEdit pick the vibe after watching the footage (speech-heavy -> vlog/talking, else hype). */
  autoVibe: z.boolean().default(false),
  /** Target length in seconds. */
  length: z.number().min(5).max(180),
  /** Let KivoEdit pick the length from the amount of usable footage. */
  autoLength: z.boolean().default(false),
  animation: z.enum(ANIMATION_LEVELS),
  captions: CaptionsSchema,
  /** Caption words the user fixed by hand; they survive later changes to the edit. */
  captionEdits: z.array(CaptionEditSchema).max(3000).default([]),
  /** auto = library track matched to the vibe, none = silence + speech, original = keep clip audio. */
  music: z.enum(MUSIC_MODES),
  graphics: z.enum(GRAPHICS_LEVELS).default("subtle"),
  /** Apply the style's colour grade (vivid, cinematic, soft…). */
  colorGrade: z.boolean().default(true),
  sfx: z.boolean().default(true),
  note: z.string().max(PROMPT_MAX).optional(),
  /** The chosen format's style brief ("Gym montage: hard cuts on every beat..."): guidance, never text to show. */
  brief: z.string().max(BRIEF_MAX).optional(),
  /** A designed look around the person (none = the classic graphics). Retired looks on saved edits become none. */
  design: z.enum(["none", ...DESIGNS]).default("none").catch("none"),
  resolution: z.enum(["720p", "1080p"]).default("1080p"),
  aspect: z.enum(ASPECTS).default("9:16"),
  watermark: z.boolean().default(false),
  /** Change the seed to get a different edit of the same footage ("Regenerate"). */
  seed: z.number().int().default(1),
  /** Separate seed for the music pick, so "new music" doesn't reshuffle the whole edit. */
  musicSeed: z.number().int().default(1),
  /** The user didn't pick a caption style: it follows the style (vibe), including one KivoEdit picks automatically. */
  captionsAuto: z.boolean().default(false),
  /** Enhance mode: keep the user's cut (order and timing) and only add captions, zooms, graphics and audio polish. */
  keepCut: z.boolean().default(false),
  /** One Short cut from a longer video: a single self-contained moment (each Short of a batch avoids the others' footage through `exclude`). */
  shorts: z.boolean().default(false),
  /** Title style override (otherwise the style's own look decides). */
  hookStyle: z.enum(["box", "poster", "cinema", "marker", "comic"]).optional(),
  /** Stock B-roll cut over the speaker when they name something you can see (needs a Pexels/Pixabay key or BROLL_DIR). */
  broll: z.boolean().default(true),
  /** 3D emojis popping above the captions on words that have one. */
  emojis: z.boolean().default(true),
  /** Zooms that land on key words in talking videos. */
  zooms: z.boolean().default(true),
  /** A template's editing effects: velocity ramps, beat flashes and shakes, cinema bars, its own grade. */
  fx: FxSchema.default(NO_FX),
  /** A template's music feel ("phonk"): tracks with that mood are picked first. */
  musicMood: z.string().max(24).optional(),
  /** "Edit like this video": typical seconds per shot of the user's reference; montage shots follow it instead of the style's own pacing. */
  pace: z.number().min(0.3).max(8).optional(),
  /** The transitions the reference uses: the edit picks only from these (plain cuts always allowed). */
  transitions: z.array(z.enum(TRANSITIONS)).max(8).optional(),
  /** The reference video the style came from (engine/reference.ts), in words; vibe = its style for footage nobody talks in. */
  reference: z.object({ name: z.string().max(120), summary: z.string().max(400), vibe: z.enum(VIBES).optional() }).optional(),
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
  /** A voiceover alone (an audio file): its picture is ingest's plain paper, so only Archive has anything to show. */
  voice?: boolean;
}

export interface Word {
  text: string;
  start: number;
  end: number;
}

/** One usable moment inside a clip, produced by the analyzer (the vision model over FFmpeg measurements, or those alone). */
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
  /** How well this moment works as the opening shot (clear subject + action from the first frame). Older analyses lack it. */
  hookScore: z.number().min(0).max(1).optional(),
});
export type SegmentData = z.infer<typeof SegmentSchema>;
export interface Segment extends SegmentData {
  id: string;
  assetId: string;
}

export interface ClipAnalysis {
  assetId: string;
  sha256: string;
  /** vision = a vision model read contact sheets of frames, over FFmpeg's measurements; heuristic = the measurements only. */
  source: "vision" | "heuristic";
  /** The vision model that viewed the clip (source "vision", from this run; not kept in the cache). */
  viewer?: string;
  summary: string;
  hasSpeech: boolean;
  segments: Segment[];
  words: Word[];
  /** Spoken phrases found from the audio alone, used when there is no transcript (keeps speech whole). */
  phrases?: Array<{ start: number; end: number }>;
  /** Breath points inside those phrases (safe cut points for long takes). */
  breaths?: number[];
}

/** A caption word on the output timeline, with where it came from (so the user can correct it). */
export interface TimelineWord extends Word {
  assetId: string;
  /** Start time of the word in the source clip. */
  src: number;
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
  /**
   * How a clip that isn't the output's shape fills the frame (unset = crop): crop around the subject, or show the
   * whole shot over a blurred copy of itself (wide scenery, groups, screens filmed sideways).
   */
  fit: z.enum(["crop", "blur"]).optional(),
  /** Smooth out camera shake: a switch per shot (the editor, the chat or an agent); never set automatically. */
  stabilize: z.boolean().optional(),
  /** Velocity ramp (VELOCITY): races in, then slow motion. The shot then uses VELOCITY_GAIN x its length in footage. */
  velocity: z.boolean().optional(),
  /**
   * Character intro: `at` seconds into the shot the picture freezes for `hold` seconds (the subject cut out with a white
   * outline over a dark black-and-white copy of the frame, the title slamming in), then plays on from where it froze.
   * The hold is part of the shot's time on screen, so the last `hold` seconds of its footage are never shown.
   */
  intro: z.object({ at: z.number().min(0.1).max(10), hold: z.number().min(0.5).max(4) }).optional(),
  /**
   * Follow the speaker (engine/track.ts): where the person is, 0..1 across the way the crop moves (x for a wide clip in
   * a tall frame, y for a tall clip in a wide one), at moments of the source clip (seconds), smoothed like a camera
   * operator would move. The crop follows it (engine/motion.ts: framingAt); unset, it stays at cx/cy.
   */
  track: z.array(z.tuple([z.number(), z.number().min(0).max(1)])).max(120).optional(),
});
export type Shot = z.infer<typeof ShotSchema>;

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
  /** How the look draws it, if it can (GRAPHIC_VARIANTS); unset, the look picks. */
  variant: z.enum(GRAPHIC_VARIANTS).optional(),
});
export type Graphic = z.infer<typeof GraphicSchema>;
export type GraphicVariant = (typeof GRAPHIC_VARIANTS)[number];

/** A speech-driven zoom inside a shot (output seconds): it eases or snaps in, holds, and eases back out. */
export const ZoomSchema = z.object({
  start: z.number(),
  end: z.number(),
  /** 1.08 = a gentle push, 1.25 = a hard punch. */
  scale: z.number().min(1).max(1.6),
  /** punch = snaps in fast (on a key word), push = slow move in (building a point). */
  style: z.enum(["punch", "push"]).default("punch"),
  /** What it lands on (a word or phrase), for the editor and the sound designer. */
  word: z.string().max(60).optional(),
});
export type Zoom = z.infer<typeof ZoomSchema>;

/** An emoji that pops above the captions on a word (Fluent Emoji 3D, MIT; engine/emoji.ts). */
export const EmojiPopSchema = z.object({ start: z.number(), end: z.number(), emoji: z.string().max(40), word: z.string().max(60).optional() });
export type EmojiPop = z.infer<typeof EmojiPopSchema>;

/** A B-roll cutaway over the speaker (their voice keeps playing): stock footage found for what's being said. */
export const BrollSchema = z.object({
  start: z.number(),
  end: z.number(),
  /** What was searched for. */
  query: z.string().max(80),
  /** Where it came from: pexels, pixabay, local (the user's folder). */
  source: z.string().max(20).optional(),
  /** Cached file on the worker (set when the footage is fetched). */
  file: z.string().max(400).optional(),
  /** The footage in storage, for the editor's live preview (worker/clip-facts.ts uploads it with the version). */
  key: z.string().max(400).optional(),
  /** The page to credit (Pexels and Pixabay ask for a credit where results are shown). */
  credit: z.string().max(160).optional(),
  url: z.string().max(400).optional(),
  /** full = covers the frame; card = a rounded card over the top half, the speaker stays visible below. */
  layout: z.enum(["full", "card"]).default("full"),
  /** The spoken word it starts on ("a1@12.34": clip and second in it), so it follows that word through later edits. */
  anchor: z.string().max(40).optional(),
});
export type Broll = z.infer<typeof BrollSchema>;

/** A sound the planner (or the user) asked for at a moment, beyond the automatic ones. */
export const SoundCueSchema = z.object({ t: z.number(), kind: z.string().max(24).optional(), prompt: z.string().max(200).optional(), word: z.string().max(60).optional() });
export type SoundCue = z.infer<typeof SoundCueSchema>;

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
  graphics: Graphic[];
  /** Accent color for motion graphics (#RRGGBB). */
  accent: string;
  sfx: boolean;
  music: MusicChoice | null;
  originalAudioVolume: number;
  captions: { enabled: boolean; style: CaptionStyleId; position?: CaptionPosition; size?: number; language?: CaptionLanguage };
  watermark: boolean;
  planner: "ai" | "rules";
  title: string;
  /** A talking edit (someone speaking to camera): centre graphics move off the face. */
  talking?: boolean;
  /** Caption words as rendered (output timeline), for the transcript editor. */
  words?: TimelineWord[];
  /** The source clips this edit was cut from (engine ids a1, a2… in upload order). */
  sources?: Array<{ id: string; name: string; duration: number; width: number; height: number; hasAudio: boolean; fps?: number }>;
  /** One frame per shot, side by side, for the timeline (storage key; set by the worker). */
  strip?: { key: string; count: number; w: number; h: number };
  /** Last change was made by hand in the timeline editor. */
  manual?: boolean;
  /** FFmpeg colour-grade filters for the whole edit ("" = none). */
  grade?: string;
  /** How the hook graphic is drawn. */
  hookStyle?: "box" | "poster" | "cinema" | "marker" | "comic";
  /** A designed look drawn around the person (engine/design.ts); unset = the classic graphics. */
  design?: (typeof DESIGNS)[number];
  /** Beat times on the output timeline (music only) and how hard the picture pulses on them (0 = off). */
  beats?: number[];
  beatPulse?: number;
  /**
   * Template effects drawn at render time: a flash on every bar, a shake on every beat, cinema bars, a glowing outline
   * around the person on every beat, copies of the person trailing behind them on the drop (`neon` = the colour of the
   * outline and the trail). The Character intro is on its shot (Shot.intro).
   */
  fx?: { flash?: boolean; shake?: boolean; letterbox?: boolean; outline?: boolean; clones?: boolean; neon?: string };
  /** What the quality check found in the rendered file (set after the render). */
  qc?: QcReport;
  /** The style it was cut in (sets the sound palette). */
  vibe?: Vibe;
  /** Speech-driven zooms (talking edits). */
  zooms?: Zoom[];
  /** Emojis popping above the captions. */
  emojis?: EmojiPop[];
  /** B-roll cutaways. */
  broll?: Broll[];
  /** Extra sounds asked for by the planner or the user (the automatic ones are designed at render time). */
  sounds?: SoundCue[];
  /** Key words drawn in the highlight colour in the captions (lower case). */
  keywords?: string[];
  /**
   * What the AI planner picked from the transcript, in any language: the words to colour and the emoji moments, each
   * anchored to a spoken word ("clip@second" in the source, like Broll.anchor) so the picks follow it through later
   * cuts. The finishing layer uses them instead of its English word lists (engine/finish.ts: planFinish).
   */
  picks?: { keywords: string[]; emojis: Array<{ at: string; emoji: string }> };
  /** Which finishing touches are switched on (B-roll, emojis, zooms), whether or not any landed this time. */
  finish?: { broll: boolean; emojis: boolean; zooms: boolean };
  /** The sound effects the last render placed (for the editor and agents). */
  sfxLog?: Array<{ t: number; kind: string; id: string; why?: string }>;
}

/** A change made by hand in the timeline editor (or by an agent over MCP). Every field is optional. */
export const ManualEditSchema = z.object({
  /** The full new shot list, in playback order. */
  shots: z.array(ShotSchema).min(1).max(300).optional(),
  /** The full new list of motion graphics / text. */
  graphics: z.array(GraphicSchema).max(40).optional(),
  captions: CaptionsSchema.partial().optional(),
  captionEdits: z.array(CaptionEditSchema).max(3000).optional(),
  music: z.object({ enabled: z.boolean().optional(), volume: z.number().min(0).max(1.5).optional(), reroll: z.boolean().optional() }).optional(),
  originalAudioVolume: z.number().min(0).max(2).optional(),
  sfx: z.boolean().optional(),
  /** Finishing touches on or off (turning B-roll on searches for footage again). */
  finish: z.object({ broll: z.boolean(), emojis: z.boolean(), zooms: z.boolean() }).partial().optional(),
  aspect: z.enum(ASPECTS).optional(),
  /** What changed, in a few words (shown in the chat and version list). */
  summary: z.string().max(200).optional(),
});
export type ManualEdit = z.infer<typeof ManualEditSchema>;

export interface Usage {
  /** Groq tokens: planning and viewing when Claude isn't set up or didn't answer. */
  groqInputTokens: number;
  groqOutputTokens: number;
  /** Claude tokens, and their price: each model has its own rate, so every call is priced as it's made. */
  claudeInputTokens: number;
  claudeOutputTokens: number;
  claudeUsd: number;
  whisperSeconds: number;
  /** Which model answered each AI step, e.g. "plan claude-haiku-5-5", "view a1 openai/gpt-oss-120b". */
  ai: string[];
}

export const newUsage = (): Usage => ({ groqInputTokens: 0, groqOutputTokens: 0, claudeInputTokens: 0, claudeOutputTokens: 0, claudeUsd: 0, whisperSeconds: 0, ai: [] });

/** Two jobs' usage together (a stored report from before Claude has no Claude fields: they count as zero). */
export function addUsages(a: Partial<Usage>, b: Partial<Usage>): Usage {
  const n = (k: Exclude<keyof Usage, "ai">) => (a[k] ?? 0) + (b[k] ?? 0);
  return {
    groqInputTokens: n("groqInputTokens"),
    groqOutputTokens: n("groqOutputTokens"),
    claudeInputTokens: n("claudeInputTokens"),
    claudeOutputTokens: n("claudeOutputTokens"),
    claudeUsd: n("claudeUsd"),
    whisperSeconds: n("whisperSeconds"),
    ai: [...(a.ai ?? []), ...(b.ai ?? [])],
  };
}

/** Seconds of footage a shot uses per second on screen: its speed, times VELOCITY_GAIN when it has a velocity ramp. */
export const footageRate = (s: { speed: number; velocity?: boolean }) => (s.speed || 1) * (s.velocity ? VELOCITY_GAIN : 1);

export const shotDuration = (s: Pick<Shot, "in" | "out" | "speed"> & { velocity?: boolean }) => (s.out - s.in) / footageRate(s);

/**
 * Length of a shot list on the output timeline: the sum of (out - in) / speed over the shots, measured the way the
 * renderer will play them (in/out in either order, velocity ramps included). Used to cap hand edits before they render.
 */
export const timelineSeconds = (shots: ReadonlyArray<Pick<Shot, "in" | "out" | "speed"> & { velocity?: boolean }>) =>
  shots.reduce((sum, s) => sum + Math.abs(shotDuration({ ...s, speed: Math.min(2, Math.max(0.5, s.speed || 1)) })), 0);

/**
 * Longest timeline a hand edit may render, on every plan: 180 s, the longest edit the engine makes. A version that
 * already runs a little longer (talking edits end on a whole sentence) stays editable, as long as it doesn't grow.
 */
export const HAND_EDIT_MAX_SECONDS = 180;
export const handEditMaxSeconds = (baseSeconds = 0) => Math.max(HAND_EDIT_MAX_SECONDS, Math.ceil(baseSeconds || 0));
