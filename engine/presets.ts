import type { AnimationLevel, CaptionStyleId, EditOptions, Effect, GradeId, Transition, Vibe } from "./types";

type Weights<K extends string> = Partial<Record<K, number>>;

/**
 * A vibe is pure data: pacing, which effects/transitions are allowed and how often, music mood.
 * Tuning the editing style = editing this file, not the AI prompt.
 */
export interface VibePreset {
  id: Vibe;
  label: string;
  description: string;
  /** Allowed shot lengths in beats when music is present (first = most common). */
  shotBeats: number[];
  /** Shot length range in seconds when there is no beat grid. */
  shotSeconds: [number, number];
  /** story = keep clips in recorded order (vlogs); best = strongest moments first. */
  order: "story" | "best";
  musicMoods: string[];
  defaultCaption: CaptionStyleId;
  /** Keep speech moments whole and audible. */
  keepSpeech: boolean;
  originalAudioVolume: number;
  musicVolume: number;
  transitions: Record<AnimationLevel, Weights<Transition>>;
  effects: Record<AnimationLevel, Weights<Effect>>;
  /** Accent color for motion graphics. */
  accent: string;
  /** Talking-head mode: cut out pauses and filler words, alternate punch-ins to hide the jump cuts. */
  jumpCuts?: boolean;
  /** A reference video's typical seconds per shot ("Edit like this video"): shot lengths follow it (shotBeatsFor). */
  pace?: number;
  /** Fewest beats a shot may last (velocity ramps need two to show). */
  minBeats?: number;
}

export const VIBE_PRESETS: Record<Vibe, VibePreset> = {
  hype: {
    id: "hype",
    accent: "#BECE16",
    label: "Hype",
    description: "Fast cuts on the beat, punchy zooms, flashes",
    shotBeats: [1, 2, 1, 2, 4],
    shotSeconds: [0.5, 1.3],
    order: "best",
    musicMoods: ["energetic", "hype", "electronic", "trap", "phonk"],
    defaultCaption: "bold",
    keepSpeech: false,
    originalAudioVolume: 0.35,
    musicVolume: 0.9,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 6, flash: 2, zoom: 2, glitch: 1 },
      max: { cut: 3, flash: 3, zoom: 3, whip: 2, glitch: 2, blur: 1 },
    },
    effects: {
      minimal: { none: 3, punch_in: 1 },
      medium: { zoom_in: 3, punch_in: 2, none: 1 },
      max: { punch_in: 3, shake: 3, zoom_in: 2, zoom_out: 1 },
    },
  },
  aesthetic: {
    id: "aesthetic",
    accent: "#F3E9DC",
    label: "Aesthetic",
    description: "Slow, smooth, dreamy pacing with soft moves",
    shotBeats: [4, 2, 4, 8],
    shotSeconds: [1.6, 3.2],
    order: "best",
    musicMoods: ["chill", "lofi", "dreamy", "ambient"],
    defaultCaption: "minimal",
    keepSpeech: false,
    originalAudioVolume: 0.25,
    musicVolume: 0.85,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 5, dip: 2, blur: 2, leak: 1 },
      max: { cut: 3, dip: 3, zoom: 1, blur: 2, leak: 2 },
    },
    effects: {
      minimal: { none: 2, zoom_in: 1 },
      medium: { zoom_in: 3, zoom_out: 2, pan_left: 1, pan_right: 1 },
      max: { zoom_in: 3, zoom_out: 2, pan_left: 2, pan_right: 2 },
    },
  },
  cinematic: {
    id: "cinematic",
    accent: "#E3B868",
    label: "Cinematic",
    description: "Longer shots, slow push-ins, fades to black",
    shotBeats: [4, 8, 4],
    shotSeconds: [2.2, 4.2],
    order: "best",
    musicMoods: ["cinematic", "epic", "ambient"],
    defaultCaption: "classic",
    keepSpeech: false,
    originalAudioVolume: 0.3,
    musicVolume: 0.9,
    transitions: {
      minimal: { cut: 3, dip: 1 },
      medium: { cut: 3, dip: 2, leak: 1 },
      max: { cut: 2, dip: 2, zoom: 1, leak: 2, blur: 1 },
    },
    effects: {
      minimal: { zoom_in: 1, none: 1 },
      medium: { zoom_in: 2, zoom_out: 2, pan_left: 1, pan_right: 1 },
      max: { zoom_in: 2, zoom_out: 2, pan_left: 2, pan_right: 2, punch_in: 1 },
    },
  },
  funny: {
    id: "funny",
    accent: "#FFD60A",
    label: "Funny",
    description: "Snappy timing, sudden punch-ins, meme energy",
    shotBeats: [2, 1, 2, 4],
    shotSeconds: [0.8, 2.2],
    order: "best",
    musicMoods: ["quirky", "funny", "upbeat"],
    defaultCaption: "boxed",
    keepSpeech: true,
    originalAudioVolume: 1,
    musicVolume: 0.6,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 5, zoom: 2 },
      max: { cut: 3, zoom: 3, whip: 2, glitch: 1 },
    },
    effects: {
      minimal: { none: 3, punch_in: 1 },
      medium: { none: 2, punch_in: 3 },
      max: { punch_in: 3, shake: 2, zoom_in: 1 },
    },
  },
  vlog: {
    id: "vlog",
    accent: "#FFFFFF",
    label: "Vlog / Storytime",
    description: "Keeps your story in order, speech stays clear",
    shotBeats: [2, 4, 2],
    shotSeconds: [1.5, 3.5],
    order: "story",
    musicMoods: ["upbeat", "acoustic", "chill", "pop"],
    defaultCaption: "karaoke",
    keepSpeech: true,
    originalAudioVolume: 1,
    musicVolume: 0.55,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 6, zoom: 1, flash: 1, leak: 1 },
      max: { cut: 4, zoom: 2, whip: 2, flash: 1, leak: 1, blur: 1 },
    },
    effects: {
      minimal: { none: 3, zoom_in: 1 },
      medium: { none: 2, zoom_in: 2, punch_in: 1 },
      max: { zoom_in: 2, punch_in: 2, zoom_out: 1, shake: 1 },
    },
  },
  fitness: {
    id: "fitness",
    accent: "#BECE16",
    label: "Fitness",
    description: "Aggressive beat cuts, shakes and impact zooms",
    shotBeats: [1, 2, 1, 2],
    shotSeconds: [0.6, 1.5],
    order: "best",
    musicMoods: ["energetic", "workout", "phonk", "trap"],
    defaultCaption: "bold",
    keepSpeech: false,
    originalAudioVolume: 0.3,
    musicVolume: 0.95,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 5, flash: 3, zoom: 1 },
      max: { cut: 3, flash: 3, zoom: 2, whip: 2, glitch: 2 },
    },
    effects: {
      minimal: { none: 2, punch_in: 1 },
      medium: { punch_in: 3, zoom_in: 2, shake: 1 },
      max: { shake: 3, punch_in: 3, zoom_in: 1 },
    },
  },
  talking: {
    id: "talking",
    accent: "#BECE16",
    label: "Talking head",
    description: "Cuts pauses and filler words, punch-in jump cuts",
    shotBeats: [4, 2, 8],
    shotSeconds: [2, 6],
    order: "story",
    musicMoods: ["chill", "lofi", "ambient", "upbeat"],
    defaultCaption: "bold",
    keepSpeech: true,
    jumpCuts: true,
    originalAudioVolume: 1,
    musicVolume: 0.22,
    transitions: {
      minimal: { cut: 1 },
      medium: { cut: 1 },
      max: { cut: 8, zoom: 1 },
    },
    effects: {
      minimal: { none: 1 },
      medium: { none: 1, punch_in: 1 },
      max: { punch_in: 2, zoom_in: 1, none: 1 },
    },
  },
};

/** Effects/transitions a level may never exceed, regardless of what the AI asks for. */
export function allowedEffects(preset: VibePreset, level: AnimationLevel): Effect[] {
  const set = new Set<Effect>(["none", ...(Object.keys(preset.effects[level]) as Effect[])]);
  return [...set];
}

export function allowedTransitions(preset: VibePreset, level: AnimationLevel): Transition[] {
  const set = new Set<Transition>(["cut", ...(Object.keys(preset.transitions[level]) as Transition[])]);
  return [...set];
}

/**
 * How a style's on-screen hook is drawn: poster (handwritten kicker over a huge condensed headline — the creator
 * look), accent box, wide cinematic title, handwritten, or comic.
 */
export type HookStyle = "box" | "poster" | "cinema" | "marker" | "comic";

/**
 * The finished look of each style: colour grade (FFmpeg filters on the whole edit, before text is drawn),
 * hook typography, how hard the picture "hits" on the beat, and the accent colour for graphics.
 * Grades are deliberately vivid for short-form feeds, never crushed or orange-faced.
 */
/**
 * The style as this edit plays it. A reference video's pace sets the shot lengths (except a talking head, which cuts
 * on the speech), its transitions replace the style's own, and velocity ramps need shots of two beats or more, or the
 * ramp never shows.
 */
export function presetFor(o: Pick<EditOptions, "vibe" | "fx"> & Partial<Pick<EditOptions, "pace" | "transitions">>): VibePreset {
  let p = VIBE_PRESETS[o.vibe];
  if (o.pace && !p.jumpCuts) {
    const lo = Math.round(o.pace * 0.75 * 100) / 100;
    p = { ...p, pace: o.pace, shotSeconds: [Math.max(0.4, lo), Math.max(0.8, Math.round(o.pace * 1.35 * 100) / 100)] };
  }
  if (o.fx?.velocity) p = { ...p, shotBeats: [2, 2, 4, 2], minBeats: 2, shotSeconds: [Math.max(1.2, p.pace ? p.shotSeconds[0] : 1.2), Math.max(2.4, p.pace ? p.shotSeconds[1] : 2.4)] };
  if (o.transitions?.length) p = { ...p, transitions: onlyTransitions(o.transitions) };
  return p;
}

/** Transition weights that use only these (plus plain cuts, which stay the most common). */
function onlyTransitions(list: Transition[]): VibePreset["transitions"] {
  const extra = [...new Set(list)].filter((t) => t !== "cut");
  const some: Weights<Transition> = extra.length ? { cut: 3, ...Object.fromEntries(extra.map((t) => [t, 2])) } : { cut: 1 };
  return { minimal: { cut: 1 }, medium: some, max: extra.length ? { cut: 2, ...Object.fromEntries(extra.map((t) => [t, 2])) } : { cut: 1 } };
}

/**
 * Shot lengths in beats for music at this beat length: the style's own, or the reference's pace in whole beats (a
 * little shorter and longer around it, the way an editor varies the rhythm).
 */
export function shotBeatsFor(preset: VibePreset, beatInterval: number): number[] {
  if (!preset.pace || !(beatInterval > 0)) return preset.shotBeats;
  const base = preset.pace / beatInterval;
  const beats = (x: number) => Math.max(preset.minBeats ?? 1, Math.round(x));
  return [beats(base), beats(base * 0.75), beats(base), beats(base * 1.35)];
}

/**
 * Grades a template can ask for instead of its style's own: teal (dark teal and orange, car and night edits), film
 * (warm, soft, grain), punch (hard contrast, deep reds: gym and sport), mono (black and white with grain), neon (cool
 * magenta and cyan night colour).
 *
 * Shadow and highlight tints use colorcorrect, which works on the video's own YUV planes (about 1 ms a 1080x1920 frame).
 * They were fitted by least squares to the colorbalance settings the grades first had, which convert every frame to RGB
 * and cost ~40 ms a frame on one core: most of a 2-CPU server's final pass. Side by side the two look the same.
 */
export const GRADES: Record<GradeId, string> = {
  teal: "eq=contrast=1.18:saturation=1.12:gamma=0.94:brightness=-0.03,colorcorrect=rl=-0.007:bl=0.036:rh=0.027:bh=-0.06,unsharp=5:5:0.5:5:5:0,vignette=angle=PI/4.5",
  film: "eq=contrast=1.06:saturation=0.85:gamma=1.02,colorcorrect=rl=0.01:bl=-0.007:rh=0.014:bh=-0.033,noise=alls=7:allf=t,vignette=angle=PI/4",
  punch: "eq=contrast=1.22:saturation=1.3:gamma=0.95,colorcorrect=rl=0.02:bl=-0.002:rh=-0.008:bh=0.004,unsharp=5:5:0.6:5:5:0,vignette=angle=PI/5",
  mono: "hue=s=0,eq=contrast=1.25:gamma=0.95,unsharp=5:5:0.5:5:5:0,noise=alls=6:allf=t,vignette=angle=PI/4.5",
  neon: "eq=contrast=1.12:saturation=1.35:gamma=0.96,colorcorrect=rl=0.02:bl=0.028:rh=-0.028:bh=0.02,vignette=angle=PI/5",
};

export const LOOKS: Record<Vibe, { grade: string; hook: HookStyle; beatPulse: number; accent: string }> = {
  hype: { grade: "eq=contrast=1.12:saturation=1.38:gamma=0.98,unsharp=5:5:0.45:5:5:0,vignette=angle=PI/6", hook: "poster", beatPulse: 0.055, accent: "#FFE135" },
  fitness: { grade: "eq=contrast=1.16:saturation=1.28:gamma=0.97,colorcorrect=rl=0.009:bl=-0.003:rh=0.007:bh=-0.01,unsharp=5:5:0.5:5:5:0,vignette=angle=PI/5.5", hook: "poster", beatPulse: 0.06, accent: "#C6FF3D" },
  funny: { grade: "eq=contrast=1.06:saturation=1.32:brightness=0.015", hook: "comic", beatPulse: 0.035, accent: "#FFD60A" },
  vlog: { grade: "eq=contrast=1.05:saturation=1.18:brightness=0.01,colorcorrect=rl=0.001:bl=0.003:rh=0.01:bh=-0.011", hook: "poster", beatPulse: 0, accent: "#FFFFFF" },
  talking: { grade: "eq=contrast=1.05:saturation=1.1,unsharp=3:3:0.35:3:3:0", hook: "poster", beatPulse: 0, accent: "#FFE135" },
  aesthetic: { grade: "eq=contrast=0.94:saturation=0.86:brightness=0.035:gamma=1.04,colorcorrect=rl=0:bl=0.001:rh=0.015:bh=-0.022", hook: "cinema", beatPulse: 0, accent: "#F3E9DC" },
  cinematic: { grade: "eq=contrast=1.1:saturation=0.9:gamma=0.98,colorcorrect=rl=-0.006:bl=0.021:rh=0.023:bh=-0.046,noise=alls=5:allf=t,vignette=angle=PI/4.5", hook: "cinema", beatPulse: 0, accent: "#E3B868" },
};

/**
 * The grades as they were before colorcorrect (colorbalance, an RGB round trip per frame): an edit made then renders,
 * and previews, with today's fitted equivalent. Anything else is left as it is.
 */
const BEFORE_COLORCORRECT: Record<string, string> = {
  "eq=contrast=1.18:saturation=1.12:gamma=0.94:brightness=-0.03,colorbalance=rs=-0.08:gs=-0.02:bs=0.1:rh=0.08:gh=0.02:bh=-0.08,unsharp=5:5:0.5:5:5:0,vignette=angle=PI/4.5": GRADES.teal,
  "eq=contrast=1.06:saturation=0.85:gamma=1.02,colorbalance=rs=0.04:bs=-0.05:rh=0.06:gh=0.02:bh=-0.06,noise=alls=7:allf=t,vignette=angle=PI/4": GRADES.film,
  "eq=contrast=1.22:saturation=1.3:gamma=0.95,colorbalance=rs=0.06:gs=-0.02:bs=-0.04,unsharp=5:5:0.6:5:5:0,vignette=angle=PI/5": GRADES.punch,
  "eq=contrast=1.12:saturation=1.35:gamma=0.96,colorbalance=rs=0.05:gs=-0.06:bs=0.1:rh=-0.04:bh=0.08,vignette=angle=PI/5": GRADES.neon,
  "eq=contrast=1.16:saturation=1.28:gamma=0.97,colorbalance=rs=0.03:bs=-0.04:rh=0.03:bh=-0.03,unsharp=5:5:0.5:5:5:0,vignette=angle=PI/5.5": LOOKS.fitness.grade,
  "eq=contrast=1.05:saturation=1.18:brightness=0.01,colorbalance=rh=0.02:bh=-0.02": LOOKS.vlog.grade,
  "eq=contrast=0.94:saturation=0.86:brightness=0.035:gamma=1.04,colorbalance=rh=0.05:gh=0.02:bh=-0.03": LOOKS.aesthetic.grade,
  "eq=contrast=1.1:saturation=0.9:gamma=0.98,colorbalance=rs=-0.04:bs=0.07:rh=0.07:gh=0.02:bh=-0.06,noise=alls=5:allf=t,vignette=angle=PI/4.5": LOOKS.cinematic.grade,
};
export const modernGrade = (grade: string | undefined): string | undefined => (grade && BEFORE_COLORCORRECT[grade]) || grade;
