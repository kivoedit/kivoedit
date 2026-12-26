import type { FontRole } from "./fonts";
import type { CaptionStyleId } from "./types";

/**
 * Caption looks. One source of truth for the renderer (ASS) and the web previews.
 * Sizes are for a 1080x1920 canvas; libass scales them for other sizes.
 * `family` is a bundled open-license font (public/fonts, see engine/fonts.ts); `font` is the fallback role used when
 * the bundled file is missing. `weight` is the CSS weight of that family file (used by the web preview).
 */
export interface CaptionStyle {
  id: CaptionStyleId;
  label: string;
  /** One-line description for pickers. */
  blurb: string;
  family?: string;
  weight: number;
  font: FontRole;
  size: number;
  bold: boolean;
  italic: boolean;
  /** #RRGGBB */
  color: string;
  /** Color of the word being spoken. Same as `color` = no highlight. */
  highlight: string;
  outlineColor: string;
  outline: number;
  shadow: number;
  /** Opaque box behind the text instead of an outline. */
  boxed: boolean;
  uppercase: boolean;
  wordsPerChunk: number;
  /** Distance from the bottom edge (px on the 1920 canvas). */
  marginV: number;
  /** Scale-in "pop" when a new chunk appears. */
  pop: boolean;
  /** Soft glow (libass \blur). */
  glow: number;
  /** Extra letter spacing (ASS units). */
  spacing?: number;
  /** Colour for key words (numbers, names, the point of the sentence); unset = the style keeps every word plain. */
  keyword?: string;
}

const base = { italic: false, shadow: 0, boxed: false, uppercase: false, marginV: 210, pop: false, glow: 0 } as const;

export const CAPTION_STYLES: Record<CaptionStyleId, CaptionStyle> = {
  bold: { ...base, id: "bold", label: "Bold Pop", blurb: "Heavy, yellow word highlight", family: "Poppins Black", weight: 900, font: "display", size: 104, bold: true, color: "#FFFFFF", highlight: "#FFD60A", outlineColor: "#000000", outline: 8, shadow: 3, uppercase: true, wordsPerChunk: 3, pop: true, keyword: "#3DFF8B" },
  karaoke: { ...base, id: "karaoke", label: "Karaoke", blurb: "Green follows every word", family: "Poppins ExtraBold", weight: 800, font: "display", size: 96, bold: true, color: "#FFFFFF", highlight: "#3DFF8B", outlineColor: "#000000", outline: 7, shadow: 2, wordsPerChunk: 3, keyword: "#FFD60A" },
  minimal: { ...base, id: "minimal", label: "Minimal", blurb: "Clean and quiet", family: "Poppins ExtraBold", weight: 800, font: "sans", size: 88, bold: true, color: "#FFFFFF", highlight: "#FFFFFF", outlineColor: "#000000", outline: 6, shadow: 3, wordsPerChunk: 3, marginV: 210, glow: 2 },
  boxed: { ...base, id: "boxed", label: "Boxed", blurb: "Text on white cards", family: "Poppins ExtraBold", weight: 800, font: "display", size: 80, bold: true, color: "#111111", highlight: "#FF2D55", outlineColor: "#FFFFFF", outline: 16, boxed: true, wordsPerChunk: 3, pop: true, keyword: "#0A84FF" },
  neon: { ...base, id: "neon", label: "Neon", blurb: "Glowing cyan, night energy", family: "Archivo Black", weight: 400, font: "display", size: 92, bold: true, color: "#FFFFFF", highlight: "#00E5FF", outlineColor: "#00B8D4", outline: 4, uppercase: true, wordsPerChunk: 3, pop: true, glow: 6, keyword: "#FF4FD8" },
  classic: { ...base, id: "classic", label: "Classic", blurb: "Elegant italic serif", font: "serif", weight: 800, size: 88, bold: true, italic: true, color: "#FFFFFF", highlight: "#FFFFFF", outlineColor: "#000000", outline: 6, shadow: 3, wordsPerChunk: 3, marginV: 210 },
  impact: { ...base, id: "impact", label: "Impact", blurb: "Tall, loud, two words at a time", family: "Anton", weight: 400, font: "display", size: 124, bold: false, color: "#FFFFFF", highlight: "#FFE100", outlineColor: "#000000", outline: 7, shadow: 4, uppercase: true, wordsPerChunk: 2, pop: true, keyword: "#FF5A4E" },
  cinema: { ...base, id: "cinema", label: "Cinema", blurb: "Spaced titles, film look", family: "Bebas Neue", weight: 400, font: "display", size: 118, bold: true, color: "#FFFFFF", highlight: "#FFFFFF", outlineColor: "#000000", outline: 5, shadow: 4, uppercase: true, wordsPerChunk: 3, marginV: 210, spacing: 4 },
  comic: { ...base, id: "comic", label: "Comic", blurb: "Yellow comic-book punch", family: "Bangers", weight: 400, font: "display", size: 116, bold: false, color: "#FFE500", highlight: "#FFFFFF", outlineColor: "#000000", outline: 9, shadow: 5, uppercase: true, wordsPerChunk: 3, pop: true, spacing: 2, keyword: "#FF3B30" },
  bubble: { ...base, id: "bubble", label: "Bubble", blurb: "Playful, pink highlight", family: "Luckiest Guy", weight: 400, font: "display", size: 100, bold: false, color: "#FFFFFF", highlight: "#FF4FB4", outlineColor: "#000000", outline: 9, shadow: 4, wordsPerChunk: 3, pop: true, keyword: "#3DE8FF" },
  marker: { ...base, id: "marker", label: "Marker", blurb: "Hand-written, personal", family: "Permanent Marker", weight: 400, font: "display", size: 96, bold: false, color: "#FFFFFF", highlight: "#D4E33A", outlineColor: "#000000", outline: 6, shadow: 3, wordsPerChunk: 3, keyword: "#FF9F1A" },
  retro: { ...base, id: "retro", label: "Retro", blurb: "Warm 70s, orange pop", family: "Titan One", weight: 400, font: "display", size: 98, bold: false, color: "#FFF4D6", highlight: "#FF7A1A", outlineColor: "#2B1600", outline: 8, shadow: 4, wordsPerChunk: 3, pop: true, keyword: "#4FD1C5" },
};
