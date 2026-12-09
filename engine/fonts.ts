/**
 * Fonts for captions and motion graphics. Pure (no file access), so the browser preview builds the same subtitle file
 * as the export.
 *
 * Bundled: open-license Google Fonts (OFL / Apache) in public/fonts. libass loads them through `fontsdir` on the
 * worker, and the editor's preview loads the same files, so both draw with the exact same font on every machine.
 * `npm run skills:check` fails if a file listed here is missing or its line height no longer matches LINE_HEIGHTS.
 *
 * Fallback by role when a style names no bundled font: Windows uses Arial Black / Segoe UI / Georgia, Linux (the
 * server, and the preview) uses fonts installed in the Docker image (fonts-montserrat, fonts-noto-core; Noto also
 * covers Devanagari for Hindi). Override with FONT_DISPLAY / FONT_SANS / FONT_SERIF.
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

/**
 * Each bundled font's full line height (hhea ascent − descent) over its em, read from the files (fontLineHeight in
 * scripts/skills-check.ts measures them again).
 */
export const LINE_HEIGHTS: Record<string, number> = {
  "Poppins Black": 1.4,
  "Poppins ExtraBold": 1.4,
  "Poppins SemiBold": 1.4,
  Anton: 1.50537109375,
  "Bebas Neue": 1.2,
  Bangers: 1.064,
  "Luckiest Guy": 1,
  "Permanent Marker": 1.4267578125,
  "Titan One": 1.145,
  "Archivo Black": 1.088,
  Inter: 1.2099609375,
  "Noto Sans Devanagari": 1.304,
};

/** process.env and process.platform where they exist (the worker); the browser reads as Linux, like the server. */
const env = (k: string): string | undefined => (typeof process !== "undefined" ? process.env?.[k] : undefined);
const onWindows = () => typeof process !== "undefined" && process.platform === "win32";

export function fontName(role: FontRole): string {
  const override = env(`FONT_${role.toUpperCase()}`);
  if (override) return override;
  return (onWindows() ? WINDOWS : LINUX)[role];
}

export function hasBundledFont(family: string | undefined): boolean {
  return Boolean(family && BUNDLED_FONTS[family]);
}

/** The bundled family when available, otherwise the platform font for the role. */
export function styleFont(family: string | undefined, role: FontRole): string {
  return hasBundledFont(family) ? family! : fontName(role);
}

/**
 * libass sizes text by the font's full line height (ascent + descent), CSS by its em box. Multiplying an ASS font
 * size by this makes the export match the browser preview: Poppins (1.4) otherwise renders about 30% smaller.
 * 1.2 when the font isn't bundled (typical for system fonts).
 */
export function assSizeFactor(family: string | undefined): number {
  return (family && LINE_HEIGHTS[family]) || 1.2;
}
