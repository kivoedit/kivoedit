/**
 * The knitted crew: Kivo is the founder's character (assets/brand/kivo-source.png), and every friend is Kivo knitted in
 * yarn of its own colour (public/brand/crew, built by scripts/build-mascots.ts). The navy cap with the gold star is the
 * crew's uniform. Pure data: the server, the build script and the pages all read it.
 */
import type { KivoMood } from "./kivo-art";

export interface Yarn {
  /** The body's yarn (unset: Kivo as drawn, cobalt blue). */
  yarn?: string;
  /** The embroidered stars, where gold wouldn't show on the yarn (unset: gold as drawn). */
  stars?: string;
  /** Faces the other way, so a row of friends doesn't look copied. */
  flip?: boolean;
}

/** Kivo and the crew (the parts of an edit), then one friend per designed style (components/brand/buddy-art.ts). */
export const CREW_YARN = {
  kivo: {},
  snip: { yarn: "#ff7a3d", stars: "#ffffff" },
  cap: { yarn: "#ffd43b", stars: "#ffffff", flip: true },
  beat: { yarn: "#ff4f8b" },
  hue: { yarn: "#8a5cd6", flip: true },
  bold: { yarn: "#e8352b", stars: "#ffffff" },
  gloss: { yarn: "#b9c3d3", stars: "#5f7fc0", flip: true },
  goldie: { yarn: "#e39b26", stars: "#fff3c4" },
  zap: { yarn: "#3d4356", stars: "#3fc1ff", flip: true },
  prism: { yarn: "#b3a1f5", stars: "#ffffff" },
  ruby: { yarn: "#a8243f", flip: true },
  doodle: { yarn: "#5fcf95", stars: "#ffffff" },
  rad: { yarn: "#e04cc8", stars: "#ffe14d", flip: true },
  atlas: { yarn: "#c8a172", stars: "#ffffff" },
} as const satisfies Record<string, Yarn>;

export type CrewId = keyof typeof CREW_YARN;
export const CREW_IDS = Object.keys(CREW_YARN) as CrewId[];

/** Each character's emoji: beside its name on cards and chips, so a style reads at a glance. */
export const CREW_EMOJI: Record<CrewId | "auto", string> = {
  kivo: "⭐",
  auto: "⭐",
  snip: "✂️",
  cap: "💬",
  beat: "🎧",
  hue: "🎨",
  bold: "📣",
  gloss: "💎",
  goldie: "✨",
  zap: "⚡",
  prism: "🔮",
  ruby: "🌹",
  doodle: "✏️",
  rad: "📼",
  atlas: "🗺️",
};

/** The emoji a mood pops up beside the character (nothing while idle). */
export const MOOD_EMOJI: Record<KivoMood, string | null> = {
  idle: null,
  wave: "👋",
  listen: "🎧",
  think: "🤔",
  snip: "✂️",
  paint: "🎨",
  render: "🎬",
  cheer: "🎉",
  oops: "💦",
  sleep: "💤",
};

/** The character's picture: "auto" (AI decides) is Kivo. Small marks (70 CSS px or less) load the 140 px file. */
export function crewImage(character: string, small = false) {
  const id = character === "auto" || !(character in CREW_YARN) ? "kivo" : character;
  return {
    src: `/brand/crew/${id}${small ? "-sm" : ""}.webp`,
    srcSet: `/brand/crew/${id}-sm.webp 140w, /brand/crew/${id}.webp 360w`,
  };
}
