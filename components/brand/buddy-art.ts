/**
 * The style friends: one knitted friend for each designed style, and Kivo for "AI decides" (docs/DESIGN.md, "Mascots").
 * Each is Kivo knitted in its style's own yarn (components/brand/crew.ts, public/brand/crew), wearing the crew's navy
 * cap. The colours here tint the friend's card around it. Pure: no React, so the server can name who's on screen
 * (lib/job-live.ts).
 */

interface Buddy {
  name: string;
  /** The style it stands for: a look id (engine/design.ts), or "auto" for "AI decides". */
  style: string;
  /** What it does, for a tile or the progress screen ("Goldie gilds your best lines"). */
  does: string;
  /** Its yarn (as in crew.ts), a deeper shade and a pale tint for the card behind it. */
  main: string;
  deep: string;
  light: string;
}

/** In the order the styles are shown. */
export const STYLE_BUDDIES = {
  auto: { name: "Kivo", style: "auto", does: "watches your footage and picks the style", main: "#3461d1", deep: "#1d2440", light: "#c9d7fb" },
  bold: { name: "Bold", style: "headline", does: "puts one giant word behind you on every phrase", main: "#e8352b", deep: "#b81f17", light: "#ffd0cc" },
  gloss: { name: "Gloss", style: "chrome", does: "polishes chrome words and glass cards", main: "#b9c3d3", deep: "#7f8ba0", light: "#e9eef6" },
  goldie: { name: "Goldie", style: "gilded", does: "gilds your best lines in warm gold", main: "#e39b26", deep: "#b5760c", light: "#ffe6b3" },
  zap: { name: "Zap", style: "pulse", does: "keeps every word on the beat, in electric blue", main: "#3d4356", deep: "#23283a", light: "#cdeeff" },
  prism: { name: "Prism", style: "glass", does: "builds glass cards, search bars and toggles", main: "#b3a1f5", deep: "#7b5df0", light: "#e7e0ff" },
  ruby: { name: "Ruby", style: "velvet", does: "sets a wine-red studio with gold touches", main: "#a8243f", deep: "#74132a", light: "#f6cfd8" },
  doodle: { name: "Doodle", style: "notebook", does: "draws your story on paper, word by word", main: "#5fcf95", deep: "#2f9e66", light: "#d3f5e2" },
  rad: { name: "Rad", style: "poster", does: "prints a new 80s poster on every phrase", main: "#e04cc8", deep: "#a92a93", light: "#fad3f2" },
  atlas: { name: "Atlas", style: "archive", does: "builds a paper world, maps and charts from your voiceover", main: "#c8a172", deep: "#8c6a43", light: "#f3e6d3" },
} as const satisfies Record<string, Buddy>;

export type BuddyId = keyof typeof STYLE_BUDDIES;

export const BUDDY_IDS = Object.keys(STYLE_BUDDIES) as BuddyId[];

export const isBuddy = (v: unknown): v is BuddyId => typeof v === "string" && Object.prototype.hasOwnProperty.call(STYLE_BUDDIES, v);

/** The friend for a style (a look id, or "auto"), or null when the style has none. */
export function buddyFor(style: string | null | undefined): BuddyId | null {
  if (!style) return null;
  return BUDDY_IDS.find((b) => STYLE_BUDDIES[b].style === style) ?? null;
}
