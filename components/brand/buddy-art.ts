/**
 * The style crew: one knitted friend for each designed style, and Kivo in yarn for "AI decides" (docs/DESIGN.md,
 * "Mascots"). They share Kivo's 200 x 220 box, rig and moods (kivo-art.ts, kivo-rig.ts), drawn as plush toys: a knit
 * stitch texture, soft shading, felt cheeks, embroidered or felt-patch eyes, and the style's own hat or prop. Our own
 * characters, drawn for KivoEdit. Pure: no React, so the server can name who's on screen (lib/job-live.ts).
 */
import { altEyes, extras, INK, mouths } from "./kivo-art";

type Shape = "bean" | "bun" | "drop";
type Wear = "bolt" | "fedora" | "visor" | "crown" | "antenna" | "goggles" | "beret" | "pencil" | "sweatband" | "helmet";

interface Buddy {
  name: string;
  /** The style it stands for: a look id (engine/design.ts), or "auto" for "AI decides". */
  style: string;
  /** What it does, for a tile or the progress screen ("Goldie gilds your best lines"). */
  does: string;
  main: string;
  deep: string;
  light: string;
  shape: Shape;
  wear: Wear;
  /** Felt-patch eyes and light thread, for a dark body where black embroidery wouldn't show. */
  patch?: boolean;
  /** Round knitted ears. */
  ears?: boolean;
  /** The cheeks' felt (pink unless set). */
  cheek?: string;
}

/** In the order the styles are shown. Each body colour comes from its style's own palette. */
export const STYLE_BUDDIES = {
  auto: { name: "Kivo", style: "auto", does: "watches your footage and picks the style", main: "#0075fd", deep: "#0057c2", light: "#5cb0ff", shape: "bean", wear: "bolt" },
  bold: { name: "Bold", style: "headline", does: "puts one giant word behind you on every phrase", main: "#ff5a36", deep: "#d63a17", light: "#ff9672", shape: "bean", wear: "fedora" },
  gloss: { name: "Gloss", style: "chrome", does: "polishes chrome words and glass cards", main: "#a3b8d8", deep: "#728bb4", light: "#e2ebf8", shape: "bun", wear: "visor" },
  goldie: { name: "Goldie", style: "gilded", does: "gilds your best lines in warm gold", main: "#f0a93a", deep: "#c47f12", light: "#ffd68a", shape: "bun", wear: "crown" },
  zap: { name: "Zap", style: "pulse", does: "keeps every word on the beat, in electric blue", main: "#4b5368", deep: "#2f3547", light: "#7a84a0", shape: "drop", wear: "antenna", patch: true, cheek: "#3da2ff" },
  prism: { name: "Prism", style: "glass", does: "builds glass cards, search bars and toggles", main: "#9b7bff", deep: "#7454e4", light: "#cbbcff", shape: "bean", wear: "goggles", ears: true },
  ruby: { name: "Ruby", style: "velvet", does: "sets a wine-red studio with gold touches", main: "#c2334f", deep: "#8a1934", light: "#e8708a", shape: "bun", wear: "beret" },
  doodle: { name: "Doodle", style: "notebook", does: "draws your story on paper, word by word", main: "#6fd3a0", deep: "#3aa972", light: "#b1f1cf", shape: "bean", wear: "pencil", ears: true },
  rad: { name: "Rad", style: "poster", does: "prints a new 80s poster on every phrase", main: "#ff5aa8", deep: "#dd2f7c", light: "#ff9fcd", shape: "bun", wear: "sweatband" },
  atlas: { name: "Atlas", style: "archive", does: "builds a paper world, maps and charts from your voiceover", main: "#3b5d9c", deep: "#25406f", light: "#7191cb", shape: "bean", wear: "helmet", patch: true },
} as const satisfies Record<string, Buddy>;

export type BuddyId = keyof typeof STYLE_BUDDIES;

export const BUDDY_IDS = Object.keys(STYLE_BUDDIES) as BuddyId[];

export const isBuddy = (v: unknown): v is BuddyId => typeof v === "string" && Object.prototype.hasOwnProperty.call(STYLE_BUDDIES, v);

/** The friend for a style (a look id, or "auto"), or null when the style has none. */
export function buddyFor(style: string | null | undefined): BuddyId | null {
  if (!style) return null;
  return BUDDY_IDS.find((b) => STYLE_BUDDIES[b].style === style) ?? null;
}

/** Each body: its outline, where its head starts, and where its eyes sit. */
const SHAPES: Record<Shape, { d: string; top: number; eye: number; ex: number; arm: number }> = {
  bean: { d: "M100 46C142 46 166 82 167 124C168 170 140 200 100 200C60 200 32 170 33 124C34 82 58 46 100 46Z", top: 46, eye: 116, ex: 20, arm: 46 },
  bun: { d: "M100 60C150 60 172 94 172 134C172 175 142 200 100 200C58 200 28 175 28 134C28 94 50 60 100 60Z", top: 60, eye: 126, ex: 22, arm: 40 },
  drop: { d: "M100 40C122 50 166 82 166 128C166 172 138 200 100 200C62 200 34 172 34 128C34 82 78 50 100 40Z", top: 40, eye: 120, ex: 20, arm: 46 },
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** The wedges of a sunburst behind the head (Rad's poster). */
function sunburst(cx: number, cy: number, r: number): string {
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a0 = Math.PI + (i * Math.PI) / 12;
    const a1 = Math.PI + ((i + 1) * Math.PI) / 12;
    const p = (a: number) => `${r1(cx + r * Math.cos(a))} ${r1(cy + r * Math.sin(a))}`;
    out.push(`<path d="M${cx} ${cy}L${p(a0)}L${p(a1)}Z" fill="${i % 2 ? "#ff8a3d" : "#ffd23f"}"/>`);
  }
  return `<g opacity=".92">${out.join("")}</g>`;
}

/** What the friend wears: `back` is drawn behind the body, `front` over the face. */
function wear(b: Buddy, id: string, top: number, eye: number): { defs: string; back: string; front: string } {
  const t = (n: number) => r1(top + n);
  const e = (n: number) => r1(eye + n);
  switch (b.wear) {
    case "bolt":
      return { defs: "", back: `<path d="M107 ${t(-32)}l-15 26h10l-6 18l18 -26h-10z" fill="#ffc21a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`, front: "" };
    case "fedora":
      // A press fedora: the card in its band says it's the headline.
      return {
        defs: "",
        back: "",
        front: `<g transform="rotate(-9 100 ${top})"><ellipse cx="100" cy="${t(10)}" rx="60" ry="11.5" fill="#f4ead6" stroke="${INK}" stroke-width="2.6"/><path d="M66 ${t(9)}C63 ${t(-8)} 68 ${t(-27)} 84 ${t(-27)}C93 ${t(-27)} 95 ${t(-19)} 100 ${t(-19)}C105 ${t(-19)} 107 ${t(-27)} 116 ${t(-27)}C132 ${t(-27)} 137 ${t(-8)} 134 ${t(9)}Z" fill="#f4ead6" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M65.6 ${t(-3)}C88 ${t(2)} 112 ${t(2)} 134.4 ${t(-3)}L134.2 ${t(8)}C112 ${t(12)} 88 ${t(12)} 65.8 ${t(8)}Z" fill="#262626"/><g transform="rotate(10 119 ${t(-7)})"><rect x="111" y="${t(-17)}" width="16" height="19" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M114.5 ${t(-11)}h9M114.5 ${t(-6)}h6" stroke="${b.main}" stroke-width="2.2" stroke-linecap="round"/></g></g>`,
      };
    case "visor":
      // A glass visor over the eyes, warm on one side and cool on the other, like the look's glass.
      return {
        defs: `<linearGradient id="${id}v" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff8a3d" stop-opacity=".55"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".3"/><stop offset="1" stop-color="#4da3ff" stop-opacity=".55"/></linearGradient>`,
        back: "",
        front: `<path d="M36 ${e(-17)}C62 ${e(-31)} 138 ${e(-31)} 164 ${e(-17)}L162 ${e(9)}C136 ${e(21)} 64 ${e(21)} 38 ${e(9)}Z" fill="url(#${id}v)" stroke="#fff" stroke-opacity=".95" stroke-width="2.6" stroke-linejoin="round"/><path d="M36 ${e(-17)}C62 ${e(-31)} 138 ${e(-31)} 164 ${e(-17)}" stroke="${INK}" stroke-width="2" fill="none" opacity=".55"/><path d="M58 ${e(-15)}l10 22M69 ${e(-18)}l5 11" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><circle cx="37" cy="${e(-4)}" r="5.5" fill="#e4eaf3" stroke="${INK}" stroke-width="2.2"/><circle cx="163" cy="${e(-4)}" r="5.5" fill="#e4eaf3" stroke="${INK}" stroke-width="2.2"/>`,
      };
    case "crown":
      return {
        defs: `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a0"/><stop offset="1" stop-color="#ffc21a"/></linearGradient>`,
        back: "",
        front: `<g transform="rotate(-10 100 ${top})"><path d="M73 ${t(5)}L68 ${t(-25)}L86 ${t(-9)}L100 ${t(-31)}L114 ${t(-9)}L132 ${t(-25)}L127 ${t(5)}Z" fill="url(#${id}g)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><rect x="71" y="${t(-3)}" width="58" height="11" rx="3.5" fill="#ffcf3a" stroke="${INK}" stroke-width="2.4"/><circle cx="68" cy="${t(-25)}" r="4.2" fill="#ff5a7a" stroke="${INK}" stroke-width="2"/><circle cx="100" cy="${t(-31)}" r="4.8" fill="#5cc8ff" stroke="${INK}" stroke-width="2"/><circle cx="132" cy="${t(-25)}" r="4.2" fill="#ff5a7a" stroke="${INK}" stroke-width="2"/><circle cx="87" cy="${t(2.5)}" r="2.4" fill="#fff"/><circle cx="100" cy="${t(2.5)}" r="3" fill="#ff5a7a"/><circle cx="113" cy="${t(2.5)}" r="2.4" fill="#fff"/></g>`,
      };
    case "antenna":
      // A glowing bulb sending out pulses (it lights up while thinking and rendering, like the bot's).
      return {
        defs: "",
        back: "",
        front: `<g class="ant"><path d="M100 ${t(6)}V${t(-13)}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle class="ant-glow" cx="100" cy="${t(-21)}" r="15" fill="#3da2ff" opacity=".35"/><circle cx="100" cy="${t(-21)}" r="8" fill="#3da2ff" stroke="${INK}" stroke-width="3"/><circle cx="97.4" cy="${t(-23.6)}" r="2.4" fill="#fff" opacity=".9"/><path d="M84 ${t(-31)}q-7 10 0 20M116 ${t(-31)}q7 10 0 20" stroke="#3da2ff" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M75 ${t(-36)}q-11 15 0 30M125 ${t(-36)}q11 15 0 30" stroke="#3da2ff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/></g>`,
      };
    case "goggles":
      // Glass goggles pushed up on the forehead, neon lenses.
      return {
        defs: `<radialGradient id="${id}l" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fbe2ff"/><stop offset=".45" stop-color="#d48cff"/><stop offset="1" stop-color="#6d35e6"/></radialGradient>`,
        back: "",
        front: `<path d="M38 ${t(47)}C54 ${t(22)} 146 ${t(22)} 162 ${t(47)}" stroke="#2a1f45" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="81" cy="${t(30)}" r="14.5" fill="url(#${id}l)" stroke="${INK}" stroke-width="3"/><circle cx="119" cy="${t(30)}" r="14.5" fill="url(#${id}l)" stroke="${INK}" stroke-width="3"/><circle cx="81" cy="${t(30)}" r="10.5" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/><circle cx="119" cy="${t(30)}" r="10.5" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.6"/><path d="M95.5 ${t(29)}h9" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="M73 ${t(25)}q4 -5 10 -5M111 ${t(25)}q4 -5 10 -5" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" opacity=".9"/>`,
      };
    case "beret":
      // A velvet beret with a gold pin.
      return {
        defs: "",
        back: "",
        front: `<g transform="rotate(-8 100 ${top})"><path d="M50 ${t(8)}C46 ${t(-12)} 80 ${t(-26)} 112 ${t(-24)}C144 ${t(-22)} 162 ${t(-6)} 154 ${t(8)}C132 ${t(17)} 72 ${t(17)} 50 ${t(8)}Z" fill="#541026" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M66 ${t(-8)}C82 ${t(-18)} 108 ${t(-20)} 128 ${t(-14)}" stroke="#a8405f" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"/><path d="M111 ${t(-24)}q2 -8 8 -9" stroke="${INK}" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="140" cy="${t(3)}" r="5.4" fill="#f1c24b" stroke="${INK}" stroke-width="2"/><circle cx="138.6" cy="${t(1.6)}" r="1.7" fill="#fff"/></g>`,
      };
    case "pencil":
      // A pencil tucked over one ear.
      return {
        defs: "",
        back: "",
        front: `<g transform="translate(116 ${t(24)}) rotate(-38)"><rect x="-9" y="-5.5" width="10" height="11" rx="2.5" fill="#ff8fb0" stroke="${INK}" stroke-width="2.2"/><rect x="0" y="-5.5" width="6" height="11" fill="#d3d9e3" stroke="${INK}" stroke-width="2.2"/><rect x="6" y="-5.5" width="42" height="11" fill="#ffc93c" stroke="${INK}" stroke-width="2.2"/><path d="M7 0h40" stroke="#e09d14" stroke-width="1.6"/><path d="M48 -5.5L61 0L48 5.5Z" fill="#f3d3ab" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M57.2 -1.7L61 0L57.2 1.7Z" fill="#2b2b2b"/></g>`,
      };
    case "sweatband":
      // An 80s sweatband, and a sunburst rising behind.
      return {
        defs: "",
        back: sunburst(100, 150, 94),
        front: `<path d="M30 ${t(40)}C52 ${t(12)} 148 ${t(12)} 170 ${t(40)}L170 ${t(56)}C148 ${t(28)} 52 ${t(28)} 30 ${t(56)}Z" fill="#1fc8c2" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M31 ${t(48)}C53 ${t(20)} 147 ${t(20)} 169 ${t(48)}" stroke="#ffd23f" stroke-width="4" fill="none"/>`,
      };
    case "helmet":
      // An explorer's helmet, and a folded map with a route and a pin.
      return {
        defs: "",
        back: "",
        front: `<ellipse cx="100" cy="${t(14)}" rx="55" ry="9.5" fill="#cdb27a" stroke="${INK}" stroke-width="2.6"/><path d="M60 ${t(12)}C60 ${t(-26)} 140 ${t(-26)} 140 ${t(12)}Z" fill="#dcc48f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M80 ${t(-15)}C76 ${t(-5)} 75 ${t(1)} 75 ${t(5)}M120 ${t(-15)}C124 ${t(-5)} 125 ${t(1)} 125 ${t(5)}" stroke="#b89c62" stroke-width="2" fill="none"/><path d="M60.5 ${t(3)}C84 ${t(8)} 116 ${t(8)} 139.5 ${t(3)}L140 ${t(12)}C116 ${t(16)} 84 ${t(16)} 60 ${t(12)}Z" fill="#25406f"/><circle cx="100" cy="${t(-15)}" r="4" fill="#cdb27a" stroke="${INK}" stroke-width="2"/><g transform="rotate(-12 150 160)"><path d="M132 148l12 -4l12 4l12 -4v26l-12 4l-12 -4l-12 4z" fill="#f4ead2" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M144 144v26M156 148v26" stroke="#d8c9a6" stroke-width="1.6"/><path d="M136 166q8 -10 14 -4t14 -8" stroke="#3b5d9c" stroke-width="2" fill="none" stroke-dasharray="3 3" stroke-linecap="round"/><circle cx="163" cy="152" r="3.6" fill="#e8463c" stroke="${INK}" stroke-width="1.6"/></g>`,
      };
  }
}

/**
 * The inside of one friend's <svg viewBox="0 0 200 220">. `id` must be unique on the page (it names the gradients and
 * the stitch pattern) and use only letters, digits, - and _.
 */
export function buddySvg(buddy: BuddyId, id: string): string {
  const b: Buddy = STYLE_BUDDIES[buddy];
  const s = SHAPES[b.shape];
  const thread = b.patch ? "#fff6ea" : INK;
  const w = wear(b, id, s.top, s.eye);
  const x1 = 100 - s.ex;
  const x2 = 100 + s.ex;
  // One knitted piece: the yarn's colour, its stitches, then the soft shading that makes it round.
  const piece = (el: (fill: string, extra?: string) => string) => `${el(`url(#${id})`)}${el(`url(#${id}k)`, ' class="knit"')}${el(`url(#${id}s)`)}`;
  const ellipse = (cx: number, cy: number, rx: number, ry: number, rot = 0) => (fill: string, extra = "") =>
    `<ellipse${extra} cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ""}/>`;
  const body = (fill: string, extra = "") => `<path${extra} d="${s.d}" fill="${fill}"/>`;
  const eye = (x: number) =>
    b.patch
      ? `<g class="eye"><ellipse cx="${x}" cy="${s.eye}" rx="12.5" ry="14" fill="#fffaf2"/><ellipse cx="${x}" cy="${s.eye}" rx="12.5" ry="14" fill="none" stroke="${b.deep}" stroke-width="1.6" stroke-dasharray="2.2 2.6" opacity=".8"/><g class="pupil"><ellipse cx="${x + 1}" cy="${s.eye + 1.5}" rx="7" ry="8.6" fill="${INK}"/><circle cx="${x + 3.6}" cy="${s.eye - 2.4}" r="2.6" fill="#fff"/></g></g>`
      : `<g class="eye"><g class="pupil"><ellipse cx="${x}" cy="${s.eye}" rx="8" ry="10.4" fill="${INK}"/><circle cx="${x + 2.8}" cy="${s.eye - 4.2}" r="3" fill="#fff"/><circle cx="${x - 2.4}" cy="${s.eye + 3.8}" r="1.3" fill="#fff" opacity=".8"/></g></g>`;
  const cheek = b.cheek ?? "#ff7aa8";
  const cy = s.eye + 18;
  const cheeks = [100 - s.ex - 19, 100 + s.ex + 19]
    .map((x) => `<ellipse cx="${x}" cy="${cy}" rx="9.5" ry="6" fill="${cheek}" opacity="${b.cheek ? 0.55 : 0.6}"/><ellipse cx="${x}" cy="${cy}" rx="9.5" ry="6" fill="none" stroke="${cheek}" stroke-width="1.2" stroke-dasharray="1.6 2.2"/>`)
    .join("");
  const ears = b.ears
    ? [64, 136]
        .map((x) => `${piece(ellipse(x, s.top + 14, 15, 15))}<ellipse cx="${x}" cy="${s.top + 15}" rx="8" ry="8" fill="${b.light}" opacity=".9"/>`)
        .join("")
    : "";
  const ax = s.arm;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.light}"/><stop offset=".5" stop-color="${b.main}"/><stop offset="1" stop-color="${b.deep}"/></linearGradient>
<pattern id="${id}k" width="9" height="8" patternUnits="userSpaceOnUse"><path d="M4.5 7.9C2.1 6.6.5 3.5 1 .3c1.7 1 3.3 3.6 3.5 7.6z" fill="#fff" fill-opacity=".2" stroke="${b.deep}" stroke-opacity=".45" stroke-width=".8"/><path d="M4.5 7.9C6.9 6.6 8.5 3.5 8 .3c-1.7 1-3.3 3.6-3.5 7.6z" fill="#000" fill-opacity=".07" stroke="${b.deep}" stroke-opacity=".45" stroke-width=".8"/></pattern>
<radialGradient id="${id}s" cx=".42" cy=".36" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>
<radialGradient id="${id}h"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>${w.defs}</defs>
<ellipse class="shadow" cx="100" cy="207" rx="50" ry="7"/>
${w.back}
<g class="rig"><g class="breath">
${ears}
${piece(ellipse(80, 198, 15, 8.5))}${piece(ellipse(120, 198, 15, 8.5))}
${piece(body)}
<ellipse cx="${s.ex > 20 ? 72 : 76}" cy="${s.top + 34}" rx="30" ry="20" fill="url(#${id}h)" transform="rotate(-24 76 ${s.top + 34})"/>
<g class="arm arm-l">${piece(ellipse(ax, 158, 11, 16, 22))}</g>
<g class="arm arm-r">${piece(ellipse(200 - ax, 158, 11, 16, -22))}</g>
<g class="eyes">${eye(x1)}${eye(x2)}${altEyes(x1, x2, s.eye, thread, 3.6)}</g>
${cheeks}
${mouths(100, s.eye + 22, thread, b.patch ? "#1d1418" : INK)}
${w.front}
</g></g>${extras(b)}`;
}
