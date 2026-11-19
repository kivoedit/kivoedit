import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";

/**
 * Fonts for captions and motion graphics.
 *
 * Bundled: open-license Google Fonts (OFL / Apache) in public/fonts. libass loads them through `fontsdir`, and the
 * website loads the same files with @font-face, so the preview and the export use the exact same font on every
 * machine (Windows dev and the Linux server).
 *
 * Fallback by role when a bundled font is missing: Windows uses Arial Black / Segoe UI / Georgia, Linux uses fonts
 * installed in the Docker image (fonts-montserrat, fonts-noto-core — Noto also covers Devanagari for Hindi).
 * Override with FONT_DISPLAY / FONT_SANS / FONT_SERIF.
 */
export type FontRole = "display" | "sans" | "serif";

const WINDOWS: Record<FontRole, string> = { display: "Arial Black", sans: "Segoe UI", serif: "Georgia" };
const LINUX: Record<FontRole, string> = { display: "Montserrat Black", sans: "Noto Sans", serif: "Noto Serif" };

/** Family name (as stored in the font file) → file in public/fonts. */
export const BUNDLED_FONTS: Record<string, string> = {
  "Poppins Black": "Poppins-Black.ttf",
  "Poppins ExtraBold": "Poppins-ExtraBold.ttf",
  "Poppins SemiBold": "Poppins-SemiBold.ttf",
  Anton: "Anton-Regular.ttf",
  "Bebas Neue": "BebasNeue-Regular.ttf",
  Bangers: "Bangers-Regular.ttf",
  "Luckiest Guy": "LuckiestGuy-Regular.ttf",
  "Permanent Marker": "PermanentMarker-Regular.ttf",
  "Titan One": "TitanOne-Regular.ttf",
  "Archivo Black": "ArchivoBlack-Regular.ttf",
  Inter: "Inter-Variable.ttf",
  "Noto Sans Devanagari": "NotoSansDevanagari-Variable.ttf",
};

export function fontName(role: FontRole): string {
  const override = process.env[`FONT_${role.toUpperCase()}`];
  if (override) return override;
  return (process.platform === "win32" ? WINDOWS : LINUX)[role];
}

let files: Set<string> | null = null;
export function hasBundledFont(family: string | undefined): boolean {
  if (!family) return false;
  const file = BUNDLED_FONTS[family];
  if (!file) return false;
  files ??= new Set(existsSync(config.fontsDir) ? readdirSync(config.fontsDir) : []);
  return files.has(file);
}

/** The bundled family when available, otherwise the platform font for the role. */
export function styleFont(family: string | undefined, role: FontRole): string {
  return hasBundledFont(family) ? family! : fontName(role);
}

const lineHeights = new Map<string, number>();

/**
 * libass sizes text by the font's full line height (ascent + descent), CSS by its em box. Multiplying an ASS font
 * size by this makes the export match the browser preview: Poppins (1.4) otherwise renders about 30% smaller.
 * Read from the bundled file's hhea table; 1.2 when the font isn't bundled (typical for system fonts).
 */
export function assSizeFactor(family: string | undefined): number {
  if (!family || !hasBundledFont(family)) return 1.2;
  const cached = lineHeights.get(family);
  if (cached) return cached;
  let factor = 1.2;
  try {
    const b = readFileSync(path.join(config.fontsDir, BUNDLED_FONTS[family]!));
    const tables = new Map<string, number>();
    for (let i = 0, n = b.readUInt16BE(4); i < n; i++) tables.set(b.toString("ascii", 12 + i * 16, 16 + i * 16), b.readUInt32BE(20 + i * 16));
    const head = tables.get("head");
    const hhea = tables.get("hhea");
    if (head !== undefined && hhea !== undefined) {
      const upm = b.readUInt16BE(head + 18);
      const ratio = (b.readInt16BE(hhea + 4) - b.readInt16BE(hhea + 6)) / upm;
      if (ratio > 0.8 && ratio < 2.2) factor = ratio;
    }
  } catch {
    /* unreadable file: keep the default */
  }
  lineHeights.set(family, factor);
  return factor;
}
