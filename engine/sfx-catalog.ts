/**
 * The sound-effect categories the editor thinks in. Every library (built-in, SFX Kit, our own pack) fills the
 * same categories, so the sound designer (engine/sound-design.ts) never cares where a sound came from.
 *
 * align: how a sound is laid on the timeline. "peak" puts its loudest moment on the event time (a whoosh peaks on the
 * cut, a riser ends on it); "start" starts it there (typing, applause, a jingle).
 * level: loudness of the sound's body in dBFS RMS before the master (speech sits around -20).
 */
export const SOUND_CATEGORIES = [
  "whoosh",
  "swoosh",
  "whoosh-deep",
  "swipe",
  "riser",
  "swell",
  "impact",
  "boom",
  "bass-drop",
  "thump",
  "explosion",
  "pop",
  "bubble",
  "click",
  "tick",
  "typing",
  "ding",
  "chime",
  "shine",
  "success",
  "error",
  "notify",
  "coin",
  "cash",
  "shutter",
  "glitch",
  "laser",
  "scratch",
  "boing",
  "slide-up",
  "slide-down",
  "heartbeat",
  "drumroll",
  "crash",
  "applause",
  "stamp",
  "paper",
  "scribble",
  "zoom-in",
  "zoom-out",
  "countup",
  "number-land",
  "step",
  "clock",
  "phone",
  "celebrate",
  "sting",
  "grow",
  "fall",
  "tech",
  "power-up",
  "lock",
  "splash",
  "page",
  "scissors",
  "check",
  "highlight",
  "appear",
] as const;
export type SoundCategory = (typeof SOUND_CATEGORIES)[number];

export type Intensity = "soft" | "medium" | "hard";
/** How much louder or quieter each intensity plays (the SFX Kit spaces its tiers about this far apart). */
export const INTENSITY_DB: Record<Intensity, number> = { soft: -3.5, medium: 0, hard: 3.5 };

export interface CategoryInfo {
  align: "peak" | "start";
  /**
   * Target loudness of a medium sound in this category: its loudest 150 ms, K-weighted (LUFS), on the SFX Kit's scale
   * (a medium effect about -20.5, a few dB under a voice mixed to -16 LUFS). Sounds from other sources are levelled to it.
   */
  level: number;
  /** What it is, for people and for the AI sound designer. */
  label: string;
  /** Used when a library has nothing in this category. */
  fallback?: SoundCategory;
}

export const CATEGORY: Record<SoundCategory, CategoryInfo> = {
  whoosh: { align: "peak", level: -20.5, label: "whoosh for a cut or a fast move" },
  swoosh: { align: "peak", level: -21, label: "short bright swoosh for text or a quick move", fallback: "whoosh" },
  "whoosh-deep": { align: "peak", level: -20.5, label: "deep cinematic whoosh", fallback: "whoosh" },
  swipe: { align: "peak", level: -24.5, label: "tiny UI swipe", fallback: "swoosh" },
  riser: { align: "peak", level: -21.5, label: "build-up riser that ends on a drop" },
  swell: { align: "peak", level: -21.5, label: "reverse whoosh or cymbal swell into a cut", fallback: "riser" },
  impact: { align: "peak", level: -19, label: "punchy hit on a zoom or a big word" },
  boom: { align: "peak", level: -22, label: "big deep boom", fallback: "impact" },
  "bass-drop": { align: "peak", level: -19.5, label: "808 bass drop", fallback: "boom" },
  thump: { align: "peak", level: -22, label: "short thump or light hit", fallback: "impact" },
  explosion: { align: "peak", level: -20, label: "explosion or thunder", fallback: "boom" },
  pop: { align: "peak", level: -22.5, label: "pop when something appears" },
  bubble: { align: "peak", level: -22.5, label: "bubbly bloop", fallback: "pop" },
  click: { align: "peak", level: -27, label: "mouse or button click" },
  tick: { align: "peak", level: -27, label: "counter or clock tick", fallback: "click" },
  typing: { align: "start", level: -27, label: "keyboard typing", fallback: "click" },
  ding: { align: "peak", level: -23, label: "ding: correct, idea, done" },
  chime: { align: "start", level: -23.5, label: "magic sparkle chime", fallback: "ding" },
  shine: { align: "start", level: -23.5, label: "shimmer for a reveal or a highlight", fallback: "chime" },
  success: { align: "start", level: -22.5, label: "success / level-up jingle", fallback: "ding" },
  error: { align: "start", level: -23.5, label: "wrong answer, error", fallback: "thump" },
  notify: { align: "start", level: -22.5, label: "phone notification, message arriving", fallback: "ding" },
  coin: { align: "start", level: -24, label: "coins", fallback: "ding" },
  cash: { align: "peak", level: -22, label: "cash register ka-ching", fallback: "coin" },
  shutter: { align: "start", level: -22.5, label: "camera shutter", fallback: "click" },
  glitch: { align: "start", level: -22, label: "digital glitch", fallback: "swoosh" },
  laser: { align: "start", level: -22, label: "sci-fi blip or zap", fallback: "glitch" },
  scratch: { align: "start", level: -23, label: "record scratch", fallback: "glitch" },
  boing: { align: "start", level: -24, label: "cartoon boing or spring", fallback: "pop" },
  "slide-up": { align: "start", level: -24, label: "slide whistle up", fallback: "boing" },
  "slide-down": { align: "start", level: -23.5, label: "falling, slide whistle down", fallback: "boing" },
  heartbeat: { align: "start", level: -22, label: "heartbeat", fallback: "thump" },
  drumroll: { align: "peak", level: -23, label: "drum roll into a reveal", fallback: "riser" },
  crash: { align: "peak", level: -23, label: "cymbal crash", fallback: "impact" },
  applause: { align: "start", level: -24, label: "applause", fallback: "success" },
  stamp: { align: "peak", level: -23, label: "stamp or book thud", fallback: "thump" },
  paper: { align: "start", level: -24.5, label: "paper or card handled", fallback: "swipe" },
  scribble: { align: "start", level: -25, label: "marker writing", fallback: "paper" },
  "zoom-in": { align: "peak", level: -22, label: "zoom arriving (punch-in)", fallback: "whoosh" },
  "zoom-out": { align: "start", level: -22, label: "zoom out", fallback: "swoosh" },
  countup: { align: "start", level: -25, label: "number counting up", fallback: "tick" },
  "number-land": { align: "peak", level: -22, label: "a number landing", fallback: "pop" },
  step: { align: "start", level: -26, label: "rising steps for list items (in order)", fallback: "ding" },
  clock: { align: "start", level: -25, label: "clock ticking, timer", fallback: "tick" },
  phone: { align: "start", level: -24, label: "phone vibrating or ringing", fallback: "notify" },
  celebrate: { align: "start", level: -21, label: "party popper, confetti", fallback: "success" },
  sting: { align: "start", level: -22.5, label: "short sting for an end card", fallback: "shine" },
  grow: { align: "start", level: -24, label: "something growing, a bar rising", fallback: "swoosh" },
  fall: { align: "start", level: -22, label: "dropping, falling, going down", fallback: "slide-down" },
  tech: { align: "start", level: -22, label: "technology at work: scan, process, AI", fallback: "glitch" },
  "power-up": { align: "start", level: -23, label: "power up, start, launch", fallback: "riser" },
  lock: { align: "peak", level: -22.5, label: "lock, secure, secret", fallback: "click" },
  splash: { align: "start", level: -23, label: "water splash", fallback: "swoosh" },
  page: { align: "start", level: -25, label: "page turn, book", fallback: "paper" },
  scissors: { align: "peak", level: -25, label: "scissors cut", fallback: "click" },
  check: { align: "peak", level: -25, label: "pen tick on a checklist", fallback: "scribble" },
  highlight: { align: "start", level: -27, label: "highlighter stroke", fallback: "swipe" },
  appear: { align: "start", level: -23, label: "something materialising", fallback: "pop" },
};

export const isCategory = (v: unknown): v is SoundCategory => typeof v === "string" && (SOUND_CATEGORIES as readonly string[]).includes(v);
