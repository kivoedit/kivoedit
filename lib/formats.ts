import type { AnimationLevel, CaptionStyleId, DESIGNS, Fx, GraphicsLevel, Vibe } from "@/engine/types";

/**
 * Templates (called formats in code): pick what kind of video you want and KivoEdit sets everything else — pacing,
 * length, effects, grade, captions, graphics, music feel — plus a short brief for the AI. No typing needed; anything
 * the user types is added on top. `clip` is the showcase loop used as the card's preview.
 *
 * Viral edits work on footage with no one talking (cars, sport, gym, parties): cut to the beat of the music with
 * velocity ramps, flashes and shakes. Creator templates cut someone talking to camera.
 */
export type TemplateCategory = "edits" | "lifestyle" | "creator";

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory; label: string }> = [
  { id: "edits", label: "Viral edits" },
  { id: "lifestyle", label: "Lifestyle" },
  { id: "creator", label: "Creator" },
];

export interface Format {
  id: string;
  label: string;
  blurb: string;
  clip: string | null;
  vibe: Vibe | "auto";
  length: number | "auto";
  animation: AnimationLevel;
  graphics: GraphicsLevel;
  captions: CaptionStyleId | "auto";
  mode: "edit" | "enhance";
  brief: string;
  /** Where the template sits in the gallery (unset: not shown as a card). */
  category?: TemplateCategory;
  /** Editing effects the template turns on (engine/finalize.ts, engine/render.ts). */
  fx?: Partial<Fx>;
  /** Music feel: tracks with this mood are picked first ("phonk" for car and gym edits). */
  musicMood?: string;
  /** Sound effects on or off when the card is picked (unset: left as they are). The looks time their own sounds. */
  sfx?: boolean;
  /** A designed look around the person (engine/design.ts): they're cut out so graphics can sit behind them. */
  design?: (typeof DESIGNS)[number];
  /** What the card says for captions when the look shows the words itself (Headline); `captions` still sets the style. */
  captionNote?: string;
}

export const FORMATS: Format[] = [
  { id: "auto", label: "AI decides", blurb: "KivoEdit watches and picks", clip: null, vibe: "auto", length: "auto", animation: "medium", graphics: "subtle", captions: "auto", mode: "edit", brief: "" },
  {
    id: "car",
    label: "Car edit",
    blurb: "Car intro, speed ramps, flashes",
    clip: "car-edit",
    vibe: "hype",
    length: 15,
    animation: "max",
    graphics: "subtle",
    captions: "impact",
    mode: "edit",
    category: "edits",
    fx: { velocity: true, flash: true, shake: true, intro: true, grade: "teal" },
    musicMood: "car",
    brief: "Car edit: open on a clean shot of the whole car (it freezes there for the intro), hard cuts on the beat, rolling shots and close-ups (wheels, lights, badge, interior), the model name as a short hook, end on the best hero shot.",
  },
  {
    id: "velocity",
    label: "Velocity edit",
    blurb: "Races in, slow-mo, clone trail",
    clip: "velocity",
    vibe: "hype",
    length: 15,
    animation: "max",
    graphics: "subtle",
    captions: "impact",
    mode: "edit",
    category: "edits",
    fx: { velocity: true, shake: true, intro: true, clones: true },
    musicMood: "phonk",
    brief: "Velocity edit: every shot races in and drops into slow motion on the beat; pick the most dynamic moments (jumps, turns, tricks, impacts).",
  },
  {
    id: "viral",
    label: "Beat drop",
    blurb: "Beat outline, clones, flashes",
    clip: "party",
    vibe: "hype",
    length: 15,
    animation: "max",
    graphics: "rich",
    captions: "impact",
    mode: "edit",
    category: "edits",
    fx: { flash: true, shake: true, outline: true, clones: true },
    brief: "Viral short: a hook in the first second, fast cuts on the beat, zoom hits and flashes on the drops, end on the strongest shot.",
  },
  {
    id: "gym",
    label: "Gym edit",
    blurb: "Intro, speed ramps, red grade",
    clip: "gym",
    vibe: "fitness",
    length: 15,
    animation: "max",
    graphics: "rich",
    captions: "impact",
    mode: "edit",
    category: "edits",
    fx: { velocity: true, flash: true, intro: true, outline: true, grade: "punch" },
    musicMood: "phonk",
    brief: "Gym edit: open on the lifter clearly in frame (it freezes there for the intro), heaviest lifts first, hard cuts on every beat, slow motion on the best rep, high energy.",
  },
  {
    id: "cinematic",
    label: "Film look",
    blurb: "Cinema bars, grain, warm grade",
    clip: "golden",
    vibe: "cinematic",
    length: 20,
    animation: "medium",
    graphics: "subtle",
    captions: "cinema",
    mode: "edit",
    category: "lifestyle",
    fx: { letterbox: true, grade: "film" },
    brief: "Film look: long, steady shots, slow transitions, a short title at the start, fade on the last shot.",
  },
  {
    id: "travel",
    label: "Travel vlog",
    blurb: "Story order, place labels",
    clip: "travel",
    vibe: "vlog",
    length: 30,
    animation: "medium",
    graphics: "subtle",
    captions: "minimal",
    mode: "edit",
    category: "lifestyle",
    brief: "Travel vlog: keep the trip in order, label the places, bright and warm, keep my voice if I talk.",
  },
  {
    id: "aesthetic",
    label: "Aesthetic / GRWM",
    blurb: "Soft, dreamy, slow zooms",
    clip: "grwm",
    vibe: "aesthetic",
    length: 20,
    animation: "medium",
    graphics: "subtle",
    captions: "classic",
    mode: "edit",
    category: "lifestyle",
    brief: "Aesthetic edit: soft pacing, gentle zooms, calm and dreamy, minimal text.",
  },
  {
    id: "food",
    label: "Recipe / food",
    blurb: "Steps in order, close-ups",
    clip: "cooking",
    vibe: "vlog",
    length: 20,
    animation: "medium",
    graphics: "rich",
    captions: "boxed",
    mode: "edit",
    category: "lifestyle",
    brief: "Recipe video: show the steps in order, close-ups of the food, label each step, finish on the plated dish.",
  },
  {
    id: "talking",
    label: "Talking head",
    blurb: "Pauses cut, captions, punch-ins",
    clip: "storytime",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "subtle",
    captions: "bold",
    mode: "edit",
    category: "creator",
    brief: "Talking video: remove pauses and filler words, keep every sentence, add punch-ins and clear captions, hook at the start.",
  },
  {
    id: "podcast",
    label: "Podcast clip",
    blurb: "Best moment, karaoke captions",
    clip: "podcast",
    vibe: "talking",
    length: 45,
    animation: "medium",
    graphics: "subtle",
    captions: "karaoke",
    mode: "edit",
    category: "creator",
    brief: "Podcast clip: find the most engaging moment, start on a strong line, karaoke captions, show any numbers mentioned.",
  },
  {
    id: "headline",
    label: "Headline",
    blurb: "A giant word behind you on every phrase",
    clip: "look-headline",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "subtle",
    captions: "impact",
    captionNote: "Every word, in the look",
    mode: "edit",
    category: "creator",
    design: "headline",
    musicMood: "energetic",
    sfx: true,
    brief: "Tight talking reel with a giant word behind the speaker on every phrase: remove pauses and filler words, keep every sentence, keep it moving, and mark the key word or number of each point as it's said.",
  },
  {
    id: "chrome",
    label: "Chrome",
    blurb: "A chrome word behind you, glass graphics, small captions",
    clip: "look-chrome",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "classic",
    captionNote: "Small captions, in the look",
    mode: "edit",
    category: "creator",
    design: "chrome",
    musicMood: "energetic",
    sfx: true,
    brief: "Layered talking reel: a chrome word behind the speaker on the hook and the key phrases, small captions low with one accent word in italic serif, glass chips for facts, a crowd, steps or a chart when the words call for one, and a full-screen scene only for the one or two biggest lines and the closing call to action; tight cut, no pauses or filler.",
  },
  {
    id: "depth",
    label: "Text behind you",
    blurb: "Giant words behind your head",
    clip: "look-depth",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "subtle",
    captions: "bold",
    mode: "edit",
    category: "creator",
    design: "depth",
    brief: "Talking reel with giant words behind the speaker: remove pauses and filler words, keep every sentence, a one-word hook that names the topic, and a key word on every point as it's said.",
  },
  {
    id: "slam",
    label: "Slam word",
    blurb: "Giant words slam in behind you",
    clip: "look-slam",
    vibe: "talking",
    length: "auto",
    animation: "max",
    graphics: "subtle",
    captions: "impact",
    mode: "edit",
    category: "creator",
    design: "slam",
    musicMood: "hype",
    sfx: true,
    brief: "Punchy talking reel with giant words slamming in behind the speaker: remove pauses and filler words, keep every sentence, a one-word hook that names the topic, and one hard key word on each point as it's said.",
  },
  {
    id: "gold",
    label: "Gold word",
    blurb: "A gold word behind you, karaoke captions",
    clip: "look-gold",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "subtle",
    captions: "karaoke",
    mode: "edit",
    category: "creator",
    design: "gold",
    musicMood: "cinematic",
    sfx: true,
    brief: "Premium talking reel with a gold word behind the speaker: remove pauses and filler words, keep every sentence, a one-word hook that names the topic, and the key word of each point in gold as it's said.",
  },
  {
    id: "halo",
    label: "Halo",
    blurb: "Glowing ring, glass chips and cards",
    clip: "look-halo",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "neon",
    mode: "edit",
    category: "creator",
    design: "halo",
    musicMood: "electronic",
    sfx: true,
    brief: "Premium talking reel with a glowing ring behind the speaker: remove pauses and filler words, a short hook, and a label, number or list on every key point as it's said.",
  },
  {
    id: "studio",
    label: "Studio",
    blurb: "Studio sets, gold titles, glass cards",
    clip: "look-studio",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "karaoke",
    mode: "edit",
    category: "creator",
    design: "studio",
    musicMood: "upbeat",
    sfx: true,
    brief: "Talking reel in a studio set that changes with each section: remove pauses and filler words, an elegant hook title, a heading for each point, and a card or number on every key phrase.",
  },
  {
    id: "explainer",
    label: "Explainer",
    blurb: "Paper, marker titles, sticky notes",
    clip: "look-explainer",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "marker",
    mode: "edit",
    category: "creator",
    design: "explainer",
    musicMood: "quirky",
    sfx: true,
    brief: "Explainer reel on paper: remove pauses and filler words, a marker heading for the topic and for each point, and a sticky note or number on every key phrase.",
  },
  {
    id: "ribbon",
    label: "Ribbon",
    blurb: "Scrolling ribbons, bold slabs",
    clip: "look-ribbon",
    vibe: "talking",
    length: "auto",
    animation: "max",
    graphics: "rich",
    captions: "impact",
    mode: "edit",
    category: "creator",
    design: "ribbon",
    musicMood: "energetic",
    sfx: true,
    brief: "High-energy talking reel with ribbons behind the speaker: remove pauses and filler words, a punchy hook, a bold word on every key phrase and an emphasis word on the strongest moments.",
  },
  {
    id: "collage",
    label: "Collage",
    blurb: "Paper cut-out, ransom titles, stamps",
    clip: "look-collage",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "retro",
    mode: "edit",
    category: "creator",
    design: "collage",
    musicMood: "lofi",
    sfx: true,
    brief: "Retro collage talking reel: remove pauses and filler words, a cut-out title for the topic and for each point, and a paper label or stamp on every key phrase.",
  },
  { id: "polish", label: "Add captions", blurb: "Keep your cut, add captions and zooms", clip: "skate", vibe: "auto", length: "auto", animation: "medium", graphics: "subtle", captions: "auto", mode: "enhance", brief: "" },
];

export const formatById = (id: string | null | undefined) => FORMATS.find((f) => f.id === id) ?? FORMATS[0]!;

const GRADE_NAMES: Record<NonNullable<Fx["grade"]>, string> = { teal: "teal grade", film: "film grade", punch: "red grade", mono: "black and white", neon: "neon grade" };

/** The template's effects in plain words ("Speed ramps, flashes, shake, teal grade"), or its blurb when it has none. */
export function effectsOf(f: Format): string {
  const fx = f.fx ?? {};
  const parts = [
    fx.intro && "character intro",
    fx.velocity && "speed ramps",
    fx.flash && "flashes",
    fx.shake && "beat shake",
    fx.outline && "beat outline",
    fx.clones && "clone trail",
    fx.letterbox && "cinema bars",
    fx.grade && GRADE_NAMES[fx.grade],
  ].filter(Boolean) as string[];
  if (!parts.length) return f.blurb;
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The templates shown as cards (the gallery, the landing, the templates page). */
export const TEMPLATES = FORMATS.filter((f) => f.category);
