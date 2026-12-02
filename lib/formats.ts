import type { AnimationLevel, CaptionStyleId, DESIGNS, GraphicsLevel, Vibe } from "@/engine/types";

/**
 * Formats: pick what kind of video you want and KivoEdit sets everything else — style, length, pacing, captions,
 * graphics — plus a short brief for the AI. No typing needed; anything the user types is added on top.
 * `clip` is the showcase loop used as the card's thumbnail.
 */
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
  /** A designed look around the person (engine/design.ts): they're cut out so graphics can sit behind them. */
  design?: (typeof DESIGNS)[number];
}

export const FORMATS: Format[] = [
  { id: "auto", label: "AI decides", blurb: "KivoEdit watches and picks", clip: null, vibe: "auto", length: "auto", animation: "medium", graphics: "subtle", captions: "auto", mode: "edit", brief: "" },
  {
    id: "viral",
    label: "Viral reel",
    blurb: "Beat cuts, zoom hits, bold hook",
    clip: "party",
    vibe: "hype",
    length: 15,
    animation: "max",
    graphics: "rich",
    captions: "impact",
    mode: "edit",
    brief: "Viral short: a hook in the first second, fast cuts on the beat, zoom hits on the drops, end on the strongest shot.",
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
    brief: "Talking video: remove pauses and filler words, keep every sentence, add punch-ins and clear captions, hook at the start.",
  },
  {
    id: "depth",
    label: "Depth word",
    blurb: "Giant words behind your head",
    clip: "look-depth",
    vibe: "talking",
    length: "auto",
    animation: "medium",
    graphics: "subtle",
    captions: "bold",
    mode: "edit",
    design: "depth",
    brief: "Talking reel with giant words behind the speaker: remove pauses and filler words, keep every sentence, a one-word hook that names the topic, and a key word on every point as it's said.",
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
    brief: "Podcast clip: find the most engaging moment, start on a strong line, karaoke captions, show any numbers mentioned.",
  },
  {
    id: "gym",
    label: "Gym montage",
    blurb: "Hard cuts, slow-mo, neon grade",
    clip: "gym",
    vibe: "fitness",
    length: 15,
    animation: "max",
    graphics: "rich",
    captions: "impact",
    mode: "edit",
    brief: "Gym montage: heaviest lifts first, hard cuts on every beat, slow motion on the best rep, high energy.",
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
    brief: "Travel vlog: keep the trip in order, label the places, bright and warm, keep my voice if I talk.",
  },
  {
    id: "cinematic",
    label: "Cinematic",
    blurb: "Long shots, film look, title",
    clip: "golden",
    vibe: "cinematic",
    length: 20,
    animation: "medium",
    graphics: "subtle",
    captions: "cinema",
    mode: "edit",
    brief: "Cinematic edit: slow, steady shots, film look, a short title at the start, fade to the last shot.",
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
    brief: "Recipe video: show the steps in order, close-ups of the food, label each step, finish on the plated dish.",
  },
  { id: "polish", label: "Polish my edit", blurb: "Keep your cut, add captions", clip: "skate", vibe: "auto", length: "auto", animation: "medium", graphics: "subtle", captions: "auto", mode: "enhance", brief: "" },
];

export const formatById = (id: string | null | undefined) => FORMATS.find((f) => f.id === id) ?? FORMATS[0]!;
