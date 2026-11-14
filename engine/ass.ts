import type { EDL } from "./types";

/** Shared helpers for ASS (Advanced SubStation) overlays rendered by libass in FFmpeg. */

/** #RRGGBB + alpha (0 = opaque, 255 = transparent) -> ASS &HAABBGGRR */
export function assColor(hex: string, alpha = 0): string {
  const h = hex.replace("#", "");
  return `&H${alpha.toString(16).padStart(2, "0")}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase();
}

/** Inline color override value: &HBBGGRR& */
export function inlineColor(hex: string): string {
  const h = hex.replace("#", "");
  return `&H${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}&`.toUpperCase();
}

export function assTime(sec: number): string {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  const c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

/** Strip characters that would break ASS markup, and emojis (the fonts can't draw them). */
export const escapeText = (t: string) =>
  t
    .replace(/\\/g, "＼")
    .replace(/[{}]/g, "")
    .replace(/\r?\n/g, " ")
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .trim();

export interface Canvas {
  w: number;
  h: number;
  /** Text scale relative to a 1080x1920 design. */
  text: number;
  /** Vertical margin scale relative to a 1920-tall design. */
  margin: number;
  portrait: boolean;
}

/** ASS canvas for the output aspect ratio. Everything is designed on 1080x1920 and scaled. */
export function canvasFor(edl: Pick<EDL, "width" | "height">): Canvas {
  if (edl.width > edl.height) return { w: 1920, h: 1080, text: 0.78, margin: 1080 / 1920, portrait: false };
  if (edl.width === edl.height) return { w: 1080, h: 1080, text: 0.9, margin: 1080 / 1920, portrait: false };
  return { w: 1080, h: 1920, text: 1, margin: 1, portrait: true };
}

export interface StyleSpec {
  name: string;
  font: string;
  size: number;
  color: string;
  colorAlpha?: number;
  outlineColor: string;
  outlineAlpha?: number;
  backColor?: string;
  backAlpha?: number;
  bold?: boolean;
  italic?: boolean;
  /** Opaque box behind the text (BorderStyle 3); `outline` is then the box padding. */
  box?: boolean;
  outline: number;
  shadow: number;
  alignment: number;
  marginL?: number;
  marginR?: number;
  marginV?: number;
  spacing?: number;
}

export function styleLine(s: StyleSpec): string {
  return [
    `Style: ${s.name}`,
    s.font,
    Math.round(s.size),
    assColor(s.color, s.colorAlpha ?? 0),
    assColor(s.color, s.colorAlpha ?? 0),
    assColor(s.outlineColor, s.outlineAlpha ?? 0),
    assColor(s.backColor ?? "#000000", s.backAlpha ?? 0x80),
    s.bold === false ? 0 : -1,
    s.italic ? -1 : 0,
    0,
    0,
    100,
    100,
    s.spacing ?? 0,
    0,
    s.box ? 3 : 1,
    Math.round(s.outline),
    Math.round(s.shadow),
    s.alignment,
    Math.round(s.marginL ?? 70),
    Math.round(s.marginR ?? 70),
    Math.round(s.marginV ?? 0),
    1,
  ].join(",");
}

export const STYLE_FORMAT =
  "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding";
export const EVENT_FORMAT = "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text";

export const dialogue = (layer: number, start: number, end: number, style: string, text: string) =>
  `Dialogue: ${layer},${assTime(start)},${assTime(end)},${style},,0,0,0,,${text}`;

/** Split text into lines of roughly `max` characters (ASS \N line breaks). */
export function wrap(text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}
