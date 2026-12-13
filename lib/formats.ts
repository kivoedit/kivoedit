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
