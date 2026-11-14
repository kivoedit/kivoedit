/**
 * Caption/graphics fonts by role, resolved per platform so dev (Windows) and the server (Linux) both render well.
 * Linux uses open-license fonts installed in the Docker image (fonts-montserrat, fonts-noto-core — Noto also covers
 * Devanagari and most other scripts, so Hindi captions render). Override with FONT_DISPLAY / FONT_SANS / FONT_SERIF.
 */
export type FontRole = "display" | "sans" | "serif";

const WINDOWS: Record<FontRole, string> = { display: "Arial Black", sans: "Segoe UI", serif: "Georgia" };
const LINUX: Record<FontRole, string> = { display: "Montserrat Black", sans: "Noto Sans", serif: "Noto Serif" };

export function fontName(role: FontRole): string {
  const override = process.env[`FONT_${role.toUpperCase()}`];
  if (override) return override;
  return (process.platform === "win32" ? WINDOWS : LINUX)[role];
}
