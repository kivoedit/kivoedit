/**
 * The sound-effect categories the editor thinks in. Every library (built-in, Freesound CC0, ElevenLabs) fills the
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
  /** Short prompt that makes this sound with a text-to-sound model (scripts/sfx-library.ts). */
  prompt: string;
  /** Typical length in seconds when generated. */
  seconds: number;
}

export const CATEGORY: Record<SoundCategory, CategoryInfo> = {
  whoosh: { align: "peak", level: -20.5, label: "whoosh for a cut or a fast move", prompt: "fast cinematic air whoosh passing by, clean transition sound effect", seconds: 1 },
  swoosh: { align: "peak", level: -21, label: "short bright swoosh for text or a quick move", prompt: "short bright swoosh, quick swipe transition for social video text", seconds: 0.6, fallback: "whoosh" },
  "whoosh-deep": { align: "peak", level: -20.5, label: "deep cinematic whoosh", prompt: "deep low cinematic whoosh with sub rumble, trailer transition", seconds: 1.6, fallback: "whoosh" },
  swipe: { align: "peak", level: -24.5, label: "tiny UI swipe", prompt: "tiny phone screen swipe sound, soft and airy", seconds: 0.5, fallback: "swoosh" },
  riser: { align: "peak", level: -21.5, label: "build-up riser that ends on a drop", prompt: "tension riser building up for 2 seconds, synth and noise, ends abruptly", seconds: 2.2 },
  swell: { align: "peak", level: -21.5, label: "reverse whoosh or cymbal swell into a cut", prompt: "reverse cymbal swell rising into a cut", seconds: 1.5, fallback: "riser" },
  impact: { align: "peak", level: -19, label: "punchy hit on a zoom or a big word", prompt: "punchy cinematic impact hit with deep low end, short tail", seconds: 1.5 },
  boom: { align: "peak", level: -22, label: "big deep boom", prompt: "huge deep cinematic boom, sub bass drop with long tail", seconds: 2.5, fallback: "impact" },
  "bass-drop": { align: "peak", level: -19.5, label: "808 bass drop", prompt: "808 bass drop, sliding sub bass hit for a beat drop", seconds: 2, fallback: "boom" },
  thump: { align: "peak", level: -22, label: "short thump or light hit", prompt: "short punchy kick drum thump", seconds: 0.5, fallback: "impact" },
  explosion: { align: "peak", level: -20, label: "explosion or thunder", prompt: "cinematic explosion with debris rumble", seconds: 3, fallback: "boom" },
  pop: { align: "peak", level: -22.5, label: "pop when something appears", prompt: "single clean mouth pop sound, cartoon pop for text appearing", seconds: 0.4 },
  bubble: { align: "peak", level: -22.5, label: "bubbly bloop", prompt: "cute bubble pop bloop", seconds: 0.4, fallback: "pop" },
  click: { align: "peak", level: -27, label: "mouse or button click", prompt: "computer mouse click, crisp and close", seconds: 0.3 },
  tick: { align: "peak", level: -27, label: "counter or clock tick", prompt: "single clock tick, wooden and crisp", seconds: 0.3, fallback: "click" },
  typing: { align: "start", level: -27, label: "keyboard typing", prompt: "fast typing on a laptop keyboard, a few seconds", seconds: 1.5, fallback: "click" },
  ding: { align: "peak", level: -23, label: "ding: correct, idea, done", prompt: "bright notification ding bell, single clean tone", seconds: 1.5 },
  chime: { align: "start", level: -23.5, label: "magic sparkle chime", prompt: "magical sparkle chime, twinkling bells", seconds: 2, fallback: "ding" },
  shine: { align: "start", level: -23.5, label: "shimmer for a reveal or a highlight", prompt: "shiny glint sparkle swish for a logo reveal", seconds: 1.2, fallback: "chime" },
  success: { align: "start", level: -22.5, label: "success / level-up jingle", prompt: "short positive success jingle, level up, three rising notes", seconds: 1.5, fallback: "ding" },
  error: { align: "start", level: -23.5, label: "wrong answer, error", prompt: "wrong answer buzzer, short game show error sound", seconds: 1, fallback: "thump" },
  notify: { align: "start", level: -22.5, label: "phone notification, message arriving", prompt: "smartphone message notification ping, two soft tones", seconds: 1, fallback: "ding" },
  coin: { align: "start", level: -24, label: "coins", prompt: "single coin pickup sound, metallic bling", seconds: 0.8, fallback: "ding" },
  cash: { align: "peak", level: -22, label: "cash register ka-ching", prompt: "cash register ka-ching with coins", seconds: 1.5, fallback: "coin" },
  shutter: { align: "start", level: -22.5, label: "camera shutter", prompt: "camera shutter click, DSLR photo", seconds: 0.5, fallback: "click" },
  glitch: { align: "start", level: -22, label: "digital glitch", prompt: "short digital glitch stutter, data corruption sound", seconds: 0.6, fallback: "swoosh" },
  laser: { align: "start", level: -22, label: "sci-fi blip or zap", prompt: "short sci-fi laser zap", seconds: 0.5, fallback: "glitch" },
  scratch: { align: "start", level: -23, label: "record scratch", prompt: "vinyl record scratch, DJ scratch stop", seconds: 0.8, fallback: "glitch" },
  boing: { align: "start", level: -24, label: "cartoon boing or spring", prompt: "cartoon spring boing", seconds: 0.8, fallback: "pop" },
  "slide-up": { align: "start", level: -24, label: "slide whistle up", prompt: "cartoon slide whistle going up", seconds: 0.8, fallback: "boing" },
  "slide-down": { align: "start", level: -23.5, label: "falling, slide whistle down", prompt: "cartoon slide whistle going down, falling", seconds: 0.8, fallback: "boing" },
  heartbeat: { align: "start", level: -22, label: "heartbeat", prompt: "single heartbeat, deep lub dub", seconds: 1, fallback: "thump" },
  drumroll: { align: "peak", level: -23, label: "drum roll into a reveal", prompt: "snare drum roll building up, 1.5 seconds", seconds: 1.6, fallback: "riser" },
  crash: { align: "peak", level: -23, label: "cymbal crash", prompt: "cymbal crash hit", seconds: 2.5, fallback: "impact" },
  applause: { align: "start", level: -24, label: "applause", prompt: "small crowd applause and cheering, short", seconds: 2.5, fallback: "success" },
  stamp: { align: "peak", level: -23, label: "stamp or book thud", prompt: "rubber stamp thud on paper", seconds: 0.5, fallback: "thump" },
  paper: { align: "start", level: -24.5, label: "paper or card handled", prompt: "paper cut-out landing, quick paper rustle", seconds: 0.6, fallback: "swipe" },
  scribble: { align: "start", level: -25, label: "marker writing", prompt: "marker pen scribbling on paper, quick", seconds: 0.8, fallback: "paper" },
  "zoom-in": { align: "peak", level: -22, label: "zoom arriving (punch-in)", prompt: "quick camera zoom in whoosh that lands", seconds: 0.6, fallback: "whoosh" },
  "zoom-out": { align: "start", level: -22, label: "zoom out", prompt: "quick zoom out whoosh", seconds: 0.6, fallback: "swoosh" },
  countup: { align: "start", level: -25, label: "number counting up", prompt: "digital counter ticking up quickly", seconds: 1.2, fallback: "tick" },
  "number-land": { align: "peak", level: -22, label: "a number landing", prompt: "short digital hit as a number lands", seconds: 0.3, fallback: "pop" },
  step: { align: "start", level: -26, label: "rising steps for list items (in order)", prompt: "single soft marimba note", seconds: 0.5, fallback: "ding" },
  clock: { align: "start", level: -25, label: "clock ticking, timer", prompt: "fast clock ticking", seconds: 2, fallback: "tick" },
  phone: { align: "start", level: -24, label: "phone vibrating or ringing", prompt: "phone vibrating on a table", seconds: 1, fallback: "notify" },
  celebrate: { align: "start", level: -21, label: "party popper, confetti", prompt: "party popper with confetti", seconds: 1, fallback: "success" },
  sting: { align: "start", level: -22.5, label: "short sting for an end card", prompt: "short bright logo sting", seconds: 1.5, fallback: "shine" },
  grow: { align: "start", level: -24, label: "something growing, a bar rising", prompt: "rising grow sound, bar chart growing", seconds: 0.7, fallback: "swoosh" },
  fall: { align: "start", level: -22, label: "dropping, falling, going down", prompt: "descending fall whoosh", seconds: 1, fallback: "slide-down" },
  tech: { align: "start", level: -22, label: "technology at work: scan, process, AI", prompt: "futuristic digital scan and data processing", seconds: 1, fallback: "glitch" },
  "power-up": { align: "start", level: -23, label: "power up, start, launch", prompt: "device powering up", seconds: 1.1, fallback: "riser" },
  lock: { align: "peak", level: -22.5, label: "lock, secure, secret", prompt: "heavy lock clicking shut", seconds: 0.5, fallback: "click" },
  splash: { align: "start", level: -23, label: "water splash", prompt: "small water splash", seconds: 0.7, fallback: "swoosh" },
  page: { align: "start", level: -25, label: "page turn, book", prompt: "book page turning", seconds: 0.6, fallback: "paper" },
  scissors: { align: "peak", level: -25, label: "scissors cut", prompt: "scissors cutting paper, single snip", seconds: 0.3, fallback: "click" },
  check: { align: "peak", level: -25, label: "pen tick on a checklist", prompt: "pen ticking a checkbox on paper", seconds: 0.3, fallback: "scribble" },
  highlight: { align: "start", level: -27, label: "highlighter stroke", prompt: "highlighter pen stroke", seconds: 0.4, fallback: "swipe" },
  appear: { align: "start", level: -23, label: "something materialising", prompt: "magical materialise appear sound", seconds: 1, fallback: "pop" },
};

export const isCategory = (v: unknown): v is SoundCategory => typeof v === "string" && (SOUND_CATEGORIES as readonly string[]).includes(v);
