/**
 * Kivo and the crew (docs/DESIGN.md, "Mascots"): Kivo is the founder's knitted character with the navy star cap, and
 * each friend is Kivo knitted in its own yarn (components/brand/crew.ts, public/brand/crew). A mood is what the
 * character is doing right now; components/brand/Kivo.tsx shows it with a little motion and an emoji beside them.
 * Pure data: the server names who's on screen with it (lib/job-status.ts).
 */

export type KivoMood = "idle" | "wave" | "listen" | "think" | "snip" | "paint" | "render" | "cheer" | "oops" | "sleep";

export const KIVO_MOODS: readonly KivoMood[] = ["idle", "wave", "listen", "think", "snip", "paint", "render", "cheer", "oops", "sleep"];

/** Kivo leads; each friend stands for one part of an edit. The colours are their yarn (crew.ts) and a pale tint. */
export const KIVO_CREW = {
  kivo: { name: "Kivo", role: "the editor", main: "#3461d1", deep: "#1d2440", light: "#c9d7fb" },
  snip: { name: "Snip", role: "cuts", main: "#ff7a3d", deep: "#d9541a", light: "#ffd8c4" },
  cap: { name: "Cap", role: "captions", main: "#ffd43b", deep: "#d9a900", light: "#fff0b3" },
  beat: { name: "Beat", role: "sound", main: "#ff4f8b", deep: "#d92a68", light: "#ffd0e0" },
  hue: { name: "Hue", role: "looks", main: "#8a5cd6", deep: "#6436b8", light: "#e4d6fb" },
} as const satisfies Record<string, { name: string; role: string; main: string; deep: string; light: string }>;

export type KivoCharacter = keyof typeof KIVO_CREW;
