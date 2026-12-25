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
  { id: "edits", label: "Faceless" },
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
  { id: "auto", label: "AI decides", blurb: "KivoEdit watches and picks", clip: null, vibe: "auto", length: "auto", animation: "max", graphics: "rich", captions: "karaoke", mode: "edit", sfx: true, brief: "AI DECIDES POWER V3: watch first, detect video type (talking, product, explainer, luxury, story, car/bike phonk, gaming, travel/vlog, podcast, documentary, ad, fitness, food), then choose the best skill for that type - never default to orange Headline. Every new video gets a NEW plan: topic-specific concept, varied layout/palette/motion/caption/music inside the chosen skill identity, anti-repeat against the previous edit. Five layers per thought, supporting graphic (diagram/chart/icon/evidence/annotation/product beat) every 2-3 thoughts, subtle animations throughout, bottom karaoke captions, no duplicate outline echo hero, hero max 86% width in every state, no caption repeating the hero word, exit on cut/whip never crossfade ghost. All-rounder: car/bike/phonk = beat-sync cuts, speed ramps, shake/flash on drops; gaming = kill moments, zooms, SFX; product/ad = hook in 2s, proof, CTA; travel = story flow, maps, titles; podcast = tight cuts, data plates; documentary = evidence, maps, timeline." },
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
    id: "notebook",
    label: "Notebook",
    blurb: "You in tilted cards on a paper page, big type built word by word",
    clip: "look-notebook",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "boxed",
    captionNote: "Big type on the page, in the look",
    mode: "edit",
    category: "creator",
    design: "notebook",
    musicMood: "chill",
    sfx: true,
    brief: "Explainer on a cream paper page, made for interviews and talking clips: the speaker in a small tilted card that moves round the page, every phrase built word by word beside it in big black type with its key word in a terracotta italic serif, underlined, circled or highlighted by hand; a label with a drawn arrow and a circle on the speaker for names and facts, a search bar for a question, a counter or a chart for a number, stacked cards for a list, two cards for a comparison, and a full page of type only for the one or two biggest lines and the closing call to action; tight cut, no pauses or filler.",
  },
  {
    id: "gilded",
    label: "Gilded",
    blurb: "A cream word behind you, gold scenes, a 3D page",
    clip: "look-gilded",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "cinema",
    captionNote: "Small captions, in the look",
    mode: "edit",
    category: "creator",
    design: "gilded",
    fx: { grade: "film" },
    musicMood: "cinematic",
    sfx: true,
    brief: "Black-and-gold talking reel cut like a film's title sequence: a cream word behind the speaker on nearly every thought (a figure counts up on a dial), small spaced captions low with one word in gold italic, gold-rimmed glass chips for facts, a deck of cards for a list, a 3D app page flying over for a product, tool or app, and a full-screen gold scene every 5 to 8 seconds for the biggest line, a big figure and the closing call to action; tight cut, no pauses or filler.",
  },
  {
    id: "velvet",
    label: "Velvet",
    blurb: "A wine-red studio, a glass phone card, gold script",
    clip: "look-velvet",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "bold",
    captionNote: "Bold captions, in the look",
    mode: "edit",
    category: "creator",
    design: "velvet",
    musicMood: "chill",
    sfx: true,
    brief: "Premium talking reel in a wine-red velvet studio: the hook on a glass phone card behind the speaker, bold white captions low with one word in gold script, gold badges beside the head for facts, a falling red trend line (or a rising gold one) for a figure that moves, a gold orb with the items orbiting it for a list, a heavy white word behind the head on the strongest lines and one to close; tight cut, no pauses or filler.",
  },
  {
    id: "poster",
    label: "Poster",
    blurb: "A new retro poster behind you on every phrase",
    clip: "look-poster",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "cinema",
    captionNote: "Tiny caps captions, in the look",
    mode: "edit",
    category: "creator",
    design: "poster",
    musicMood: "electronic",
    sfx: true,
    brief: "Retro poster talking reel: a new 1980s poster behind the speaker on every phrase, one chunky headline word per phrase behind the head, tiny caps captions low with one accent word, a script line on a torn paper strip for a fact or a quote, a figure counting up on a starburst for a number, numbered cards for a list, and a full-screen poster only for the one or two biggest lines and the closing call to action; film grain, vignette and letterbox bars; tight cut, no pauses or filler.",
  },
  {
    id: "pulse",
    label: "Pulse",
    blurb: "A glowing blue word behind you, captions on every word",
    clip: "look-pulse",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "neon",
    captionNote: "Every word, in the look",
    mode: "edit",
    category: "creator",
    design: "pulse",
    musicMood: "electronic",
    sfx: true,
    brief: "Fast talking reel with a glowing blue word scrolling behind the speaker on every phrase: remove pauses and filler words, keep every sentence, and mark the key word or number of each point as it's said (it becomes the word behind the head and the boxed word in the captions); a search bar typing a question, a toggle for a yes-or-no choice, numbered rows for a list, a counter or a pulse chart for a number, a small live pill for a fact, and a full-screen scene only for the one or two biggest lines and the closing call to action.",
  },
  {
    id: "glass",
    label: "Glass",
    blurb: "A neon ribbon and an italic word behind you, frosted cards",
    clip: "look-glass",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "minimal",
    captionNote: "Small captions, in the look",
    mode: "edit",
    category: "creator",
    design: "glass",
    musicMood: "chill",
    sfx: true,
    brief: "Calm, premium talking reel with a neon ribbon behind the speaker: remove pauses and filler words, a big italic word behind the head on the hook and the strongest lines, small captions with the key word in italic serif, a frosted card for each point, numbered cards for a list, a checklist for steps, a search bar for a question, a toggle for a choice, a cursor clicking a button for an action, a count-up or a chart for a number, and a full-screen scene only for the one or two biggest lines and the closing call to action.",
  },
  {
    // No one on screen: a voiceover alone (an audio file, or a video whose picture is ignored) becomes the film.
    id: "archive",
    label: "Archive",
    blurb: "A story film from your voiceover: a paper city, maps, charts and huge serif words",
    clip: "look-archive",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "rich",
    captions: "cinema",
    captionNote: "No captions: the big words tell the story",
    mode: "edit",
    category: "edits",
    design: "archive",
    musicMood: "cinematic",
    sfx: true,
    brief: "Story film made from a voiceover, with no one on screen: cut the voiceover tight (no pauses, filler or retakes); every phrase gets one huge navy serif word or a number counting up, the words said before it on a paper label and the words after it in italic, and no captions. Behind the words a paper world acts out what is said: a city that builds itself layer by layer with the things each line is about appearing in it, an old map with a pin for every place named and a route between places, a timeline for a year, a pie chart for a share, a height chart for a rise or a comparison, and dusk over the city on a dark line.",
  },
  { id: "polish", label: "Add captions", blurb: "Keep your cut, add captions and zooms", clip: null, vibe: "auto", length: "auto", animation: "medium", graphics: "subtle", captions: "auto", mode: "enhance", brief: "" },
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
