import { existsSync, readdirSync } from "node:fs";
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
