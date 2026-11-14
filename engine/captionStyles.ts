import type { FontRole } from "./fonts";
import type { CaptionStyleId } from "./types";

/**
 * Caption looks. Shared by the renderer (ASS) and, later, the web preview — keep one source of truth.
 * Sizes are for a 1080x1920 canvas; libass scales them for 720p.
 * `font` is a role (display / sans / serif) resolved per platform in engine/fonts.ts.
 */
export interface CaptionStyle {
  id: CaptionStyleId;
  label: string;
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
}

export const CAPTION_STYLES: Record<CaptionStyleId, CaptionStyle> = {
  bold: {
    id: "bold",
    label: "Bold Pop",
    font: "display",
    size: 104,
    bold: true,
    italic: false,
    color: "#FFFFFF",
    highlight: "#FFD60A",
    outlineColor: "#000000",
    outline: 8,
    shadow: 3,
    boxed: false,
    uppercase: true,
    wordsPerChunk: 3,
    marginV: 600,
    pop: true,
    glow: 0,
  },
  karaoke: {
    id: "karaoke",
    label: "Karaoke",
    font: "display",
    size: 96,
    bold: true,
    italic: false,
    color: "#FFFFFF",
    highlight: "#3DFF8B",
    outlineColor: "#000000",
    outline: 7,
    shadow: 2,
    boxed: false,
    uppercase: false,
    wordsPerChunk: 4,
    marginV: 600,
    pop: false,
    glow: 0,
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    font: "sans",
    size: 72,
    bold: true,
    italic: false,
    color: "#FFFFFF",
    highlight: "#FFFFFF",
    outlineColor: "#000000",
    outline: 0,
    shadow: 4,
    boxed: false,
    uppercase: false,
    wordsPerChunk: 5,
    marginV: 560,
    pop: false,
    glow: 2,
  },
  boxed: {
    id: "boxed",
    label: "Boxed",
    font: "display",
    size: 80,
    bold: true,
    italic: false,
    color: "#111111",
    highlight: "#FF2D55",
    outlineColor: "#FFFFFF",
    outline: 16,
    shadow: 0,
    boxed: true,
    uppercase: false,
    wordsPerChunk: 3,
    marginV: 600,
    pop: true,
    glow: 0,
  },
  neon: {
    id: "neon",
    label: "Neon",
    font: "display",
    size: 96,
    bold: true,
    italic: false,
    color: "#FFFFFF",
    highlight: "#00E5FF",
    outlineColor: "#00B8D4",
    outline: 4,
    shadow: 0,
    boxed: false,
    uppercase: true,
    wordsPerChunk: 3,
    marginV: 600,
    pop: true,
    glow: 6,
  },
  classic: {
    id: "classic",
    label: "Classic",
    font: "serif",
    size: 74,
    bold: true,
    italic: true,
    color: "#FFFFFF",
    highlight: "#FFFFFF",
    outlineColor: "#000000",
    outline: 3,
    shadow: 2,
    boxed: false,
    uppercase: false,
    wordsPerChunk: 6,
    marginV: 520,
    pop: false,
    glow: 0,
  },
};
