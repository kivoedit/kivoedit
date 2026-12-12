/**
 * Kivo and friends, drawn in code (docs/DESIGN.md, "Mascots"). Each character is one SVG on a 200 x 220 box: a body
 * that breathes and hops (.rig), faces for every mood, and the extras moods show (notes, dots, sparks...). Only CSS
 * classes change at run time (components/brand/kivo-rig.ts), so a mascot costs a few KB and no script per frame.
 *
 * Three concepts were drawn for the founder to pick from: gummy (a jelly bean with a spark), clap (a film slate that
 * claps) and bot (a floating robot with glowing eyes). They share every mood, so a page can switch concepts freely.
 */

export type KivoKind = "gummy" | "clap" | "bot";
export type KivoMood = "idle" | "wave" | "listen" | "think" | "snip" | "paint" | "render" | "cheer" | "oops" | "sleep";
type Prop = "scissors" | "bubble" | "phones" | "brush";

export const KIVO_MOODS: readonly KivoMood[] = ["idle", "wave", "listen", "think", "snip", "paint", "render", "cheer", "oops", "sleep"];

/** Kivo leads; each friend stands for one part of an edit. */
export const KIVO_CREW = {
  kivo: { name: "Kivo", role: "the editor", main: "#0075fd", deep: "#0057c2", light: "#5cb0ff", prop: null },
  snip: { name: "Snip", role: "cuts", main: "#ff6a3d", deep: "#dc4a1f", light: "#ff9f7d", prop: "scissors" },
  cap: { name: "Cap", role: "captions", main: "#ffb400", deep: "#e09500", light: "#ffd66b", prop: "bubble" },
  beat: { name: "Beat", role: "sound", main: "#ff4f8b", deep: "#dd2c69", light: "#ff8db3", prop: "phones" },
  hue: { name: "Hue", role: "looks", main: "#8a6cff", deep: "#6a4ce4", light: "#b7a6ff", prop: "brush" },
} as const satisfies Record<string, { name: string; role: string; main: string; deep: string; light: string; prop: Prop | null }>;

export type KivoCharacter = keyof typeof KIVO_CREW;
type Colors = (typeof KIVO_CREW)[KivoCharacter];

export const KIVO_KIND_NAMES: Record<KivoKind, string> = { gummy: "Gummy", clap: "Clapper", bot: "Bot" };

export const INK = "#0c0c0c";

/** The mouths every mood uses. `hole` fills the open ones (light thread on a dark body needs a dark mouth). */
export function mouths(x: number, y: number, ink: string, hole = ink): string {
  return `<g class="mouth">
<path class="mo mo-smile" d="M${x - 7} ${y - 1}q7 7.5 14 0" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
<path class="mo mo-open" d="M${x - 9} ${y - 3}q9 16 18 0z" fill="${hole}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
<path class="mo mo-tongue" d="M${x - 4} ${y + 4.6}q4 2.4 8 0" stroke="#ff7aa8" stroke-width="3" fill="none" stroke-linecap="round"/>
<ellipse class="mo mo-o" cx="${x}" cy="${y + 1}" rx="3.6" ry="4.6" fill="${hole}" stroke="${ink}" stroke-width="${hole === ink ? 0 : 1.6}"/>
<path class="mo mo-flat" d="M${x - 6} ${y + 1.5}h12" stroke="${ink}" stroke-width="3.2" stroke-linecap="round"/>
<path class="mo mo-wavy" d="M${x - 9} ${y + 2}q2.25 -4 4.5 0t4.5 0 4.5 0 4.5 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</g>`;
}

export function altEyes(x1: number, x2: number, y: number, ink: string, w: number): string {
  const arc = (x: number) => `<path d="M${x - 8} ${y + 3}q8 -11 16 0" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const lid = (x: number) => `<path d="M${x - 8} ${y}q8 7 16 0" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const cross = (x: number, d: number) =>
    `<path d="M${x - 6 * d} ${y - 6}l${12 * d} 6l${-12 * d} 6" stroke="${ink}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g class="eye-alt eye-happy">${arc(x1)}${arc(x2)}</g><g class="eye-alt eye-sleep">${lid(x1)}${lid(x2)}</g><g class="eye-alt eye-x">${cross(x1, 1)}${cross(x2, -1)}</g>`;
}

function star(x: number, y: number, s: number): string {
  const k = s * 0.18;
  return `<path d="M${x} ${y - s}C${x + k} ${y - k} ${x + k} ${y - k} ${x + s} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + s}C${x - k} ${y + k} ${x - k} ${y + k} ${x - s} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - s}Z" fill="#ffc21a" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
}

/** What each mood adds around the character; hidden until its mood shows it. */
export function extras(c: { main: string; light: string }): string {
  return `<g class="x x-notes" fill="${INK}"><g class="n1"><path d="M160 74v-20l14 -4v18" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="156" cy="75" r="5"/><circle cx="170" cy="70" r="5"/></g><g class="n2"><path d="M30 70v-16" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M30 54q8 2 9 9" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="26" cy="71" r="5"/></g></g>
<g class="x x-dots" fill="${INK}"><circle cx="150" cy="58" r="4"/><circle cx="164" cy="44" r="5.5"/><circle cx="180" cy="28" r="7"/></g>
<g class="x x-sweat"><path d="M156 74c-6 9 -6 14 0 15c6 -1 6 -6 0 -15z" fill="#5cc8ff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></g>
<g class="x x-zzz" fill="${INK}" font-family="Inter, Segoe UI, sans-serif" font-weight="800"><text x="146" y="66" font-size="16">z</text><text x="160" y="50" font-size="20">z</text><text x="176" y="32" font-size="25">Z</text></g>
<g class="x x-ring"><circle cx="100" cy="122" r="94" fill="none" stroke="${c.main}" stroke-width="4" stroke-dasharray="10 14" stroke-linecap="round" opacity=".55"/><circle cx="100" cy="28" r="6" fill="${c.main}"/></g>
<g class="x x-scissors"><g class="blade blade-a"><path d="M172 128l30 -14" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="166" cy="132" r="7" fill="#fff" stroke="${INK}" stroke-width="3.4"/></g><g class="blade blade-b"><path d="M172 128l30 12" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="164" cy="122" r="7" fill="#fff" stroke="${INK}" stroke-width="3.4"/></g></g>
<g class="x x-brush"><path d="M160 150l26 -40" stroke="#b07a4a" stroke-width="6" stroke-linecap="round"/><path d="M183 115l9 -14l6 4l-9 14z" fill="${c.main}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M178 102q10 -12 22 -6" stroke="${c.light}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
<g class="x x-spark">${star(28, 62, 10)}${star(178, 70, 12)}${star(40, 150, 7)}${star(170, 168, 8)}${star(100, 18, 9)}</g>`;
}

/** The friend's tool, always on. */
function prop(kind: KivoKind, c: Colors): string {
  const top = kind === "clap" ? 42 : kind === "bot" ? 46 : 52;
  switch (c.prop) {
    case "scissors":
      return `<g><path d="M162 140l26 -16M162 140l26 10" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="157" cy="143" r="7" fill="#fff" stroke="${INK}" stroke-width="3.4"/><circle cx="154" cy="132" r="7" fill="#fff" stroke="${INK}" stroke-width="3.4"/></g>`;
    case "bubble":
      return `<g><path d="M138 18h44a10 10 0 0 1 10 10v18a10 10 0 0 1 -10 10h-24l-10 9v-9h-10a10 10 0 0 1 -10 -10v-18a10 10 0 0 1 10 -10z" fill="#fff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><text x="160" y="44" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-weight="800" font-size="17" fill="${INK}">Aa</text></g>`;
    case "phones":
      return `<g><path d="M40 ${top + 62}C40 ${top - 14} 160 ${top - 14} 160 ${top + 62}" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="28" y="${top + 50}" width="20" height="32" rx="9" fill="${c.deep}" stroke="${INK}" stroke-width="3"/><rect x="152" y="${top + 50}" width="20" height="32" rx="9" fill="${c.deep}" stroke="${INK}" stroke-width="3"/></g>`;
    case "brush":
      return `<g><path d="M158 154l24 -38" stroke="#b07a4a" stroke-width="6" stroke-linecap="round"/><path d="M179 121l9 -14l6 4l-9 14z" fill="${c.light}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="62" cy="142" r="4" fill="${c.light}" opacity=".9"/></g>`;
    default:
      return "";
  }
}

function gummy(c: Colors, id: string): string {
  const eye = (x: number) =>
    `<g class="eye"><g class="pupil"><ellipse cx="${x}" cy="114" rx="8.6" ry="11.2" fill="${INK}"/><circle cx="${x + 3}" cy="109.5" r="3.3" fill="#fff"/><circle cx="${x - 2.6}" cy="118.4" r="1.5" fill="#fff" opacity=".85"/></g></g>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".55" stop-color="${c.main}"/><stop offset="1" stop-color="${c.deep}"/></linearGradient></defs>
<ellipse class="shadow" cx="100" cy="207" rx="46" ry="7"/>
<g class="rig"><g class="breath">
<g class="arm arm-l"><ellipse cx="40" cy="142" rx="9" ry="15" fill="${c.deep}" transform="rotate(28 40 142)"/></g>
<g class="arm arm-r"><ellipse cx="160" cy="142" rx="9" ry="15" fill="${c.deep}" transform="rotate(-28 160 142)"/></g>
<ellipse cx="80" cy="198" rx="14" ry="8" fill="${c.deep}"/><ellipse cx="120" cy="198" rx="14" ry="8" fill="${c.deep}"/>
<path d="M107 14l-15 26h10l-6 18l18 -26h-10z" fill="#ffc21a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
<path d="M100 44C141 44 165 80 166 122C167 168 139 199 100 199C61 199 33 168 34 122C35 80 59 44 100 44Z" fill="url(#${id})"/>
<ellipse cx="72" cy="80" rx="17" ry="10" fill="#fff" opacity=".42" transform="rotate(-32 72 80)"/><circle cx="95" cy="61" r="4" fill="#fff" opacity=".5"/>
<g class="eyes">${eye(80)}${eye(120)}${altEyes(80, 120, 114, INK, 3.6)}</g>
<ellipse cx="63" cy="134" rx="9.5" ry="5.5" fill="#ff7aa8" opacity=".55"/><ellipse cx="137" cy="134" rx="9.5" ry="5.5" fill="#ff7aa8" opacity=".55"/>
${mouths(100, 136, INK)}
${prop("gummy", c)}
</g></g>${extras(c)}`;
}

function clap(c: Colors, id: string): string {
  const stripes = (y: number, h: number) => [0, 1, 2, 3, 4].map((i) => `<path d="M${52 + i * 22} ${y}h11l-9 ${h}h-11z" fill="#fff"/>`).join("");
  const eye = (x: number) =>
    `<g class="eye"><ellipse cx="${x}" cy="124" rx="13" ry="15" fill="#fff" stroke="${INK}" stroke-width="3"/><g class="pupil"><circle cx="${x + 1}" cy="126" r="7.2" fill="${INK}"/><circle cx="${x + 3.6}" cy="122.6" r="2.4" fill="#fff"/></g></g>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset=".5" stop-color="${c.main}"/><stop offset="1" stop-color="${c.deep}"/></linearGradient></defs>
<ellipse class="shadow" cx="100" cy="207" rx="50" ry="7"/>
<g class="rig"><g class="breath">
<g class="arm arm-l"><path d="M46 140q-18 8 -20 28" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="26" cy="170" r="8" fill="#fff" stroke="${INK}" stroke-width="3.4"/></g>
<g class="arm arm-r"><path d="M154 140q18 8 20 28" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="174" cy="170" r="8" fill="#fff" stroke="${INK}" stroke-width="3.4"/></g>
<rect x="70" y="182" width="16" height="20" rx="8" fill="${INK}"/><rect x="114" y="182" width="16" height="20" rx="8" fill="${INK}"/>
<rect x="42" y="72" width="116" height="120" rx="28" fill="url(#${id})" stroke="${INK}" stroke-width="3.4"/>
<path d="M58 88q12 -8 30 -6" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".45"/>
<rect x="44" y="60" width="112" height="16" rx="5" fill="${INK}"/>${stripes(62, 12)}
<g class="hinge"><rect x="44" y="40" width="112" height="16" rx="5" fill="${INK}"/>${stripes(42, 12)}<circle cx="48" cy="58" r="5" fill="#fff" stroke="${INK}" stroke-width="3"/></g>
<g class="eyes">${eye(80)}${eye(120)}${altEyes(80, 120, 124, INK, 3.6)}</g>
<ellipse cx="62" cy="148" rx="8.5" ry="5" fill="#ff7aa8" opacity=".6"/><ellipse cx="138" cy="148" rx="8.5" ry="5" fill="#ff7aa8" opacity=".6"/>
${mouths(100, 152, INK)}
${prop("clap", c)}
</g></g>${extras(c)}`;
}

function bot(c: Colors, id: string): string {
  const glow = c.prop ? c.light : "#56c1ff";
  const eye = (x: number) =>
    `<g class="eye"><g class="pupil"><rect x="${x - 7}" y="96" width="14" height="23" rx="7" fill="${glow}" opacity=".35" transform="translate(${x} 107.5) scale(1.25) translate(${-x} -107.5)"/><rect x="${x - 7}" y="96" width="14" height="23" rx="7" fill="${glow}"/><rect x="${x - 3}" y="99" width="4" height="7" rx="2" fill="#fff" opacity=".8"/></g></g>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e3e9f2"/></linearGradient><linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16244a"/><stop offset="1" stop-color="#0a1230"/></linearGradient></defs>
<ellipse class="shadow" cx="100" cy="207" rx="40" ry="6"/>
<g class="rig"><g class="breath">
<g class="arm arm-l"><circle cx="34" cy="160" r="11" fill="url(#${id})" stroke="${INK}" stroke-width="3"/></g>
<g class="arm arm-r"><circle cx="166" cy="160" r="11" fill="url(#${id})" stroke="${INK}" stroke-width="3"/></g>
<g class="ant"><path d="M100 44v-18" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle class="ant-glow" cx="100" cy="22" r="13" fill="#ffc21a" opacity=".35"/><circle cx="100" cy="22" r="7.5" fill="#ffc21a" stroke="${INK}" stroke-width="3"/></g>
<rect x="24" y="96" width="14" height="30" rx="7" fill="${c.main}" stroke="${INK}" stroke-width="3"/><rect x="162" y="96" width="14" height="30" rx="7" fill="${c.main}" stroke="${INK}" stroke-width="3"/>
<path d="M100 42C146 42 166 72 166 110C166 154 138 180 100 180C62 180 34 154 34 110C34 72 54 42 100 42Z" fill="url(#${id})" stroke="${INK}" stroke-width="3.4"/>
<rect x="52" y="78" width="96" height="62" rx="31" fill="url(#${id}v)"/>
<path d="M66 88q10 -6 24 -5" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".25"/>
<g class="eyes">${eye(82)}${eye(118)}${altEyes(82, 118, 108, glow, 4.4)}</g>
${mouths(100, 128, glow)}
<circle cx="100" cy="160" r="6" fill="${c.main}" stroke="${INK}" stroke-width="2.4"/>
${prop("bot", c)}
</g></g>${extras(c)}`;
}

const DRAW: Record<KivoKind, (c: Colors, id: string) => string> = { gummy, clap, bot };

/**
 * The inside of one character's <svg viewBox="0 0 200 220">. `id` must be unique on the page (it names the
 * character's gradients) and use only letters, digits, - and _.
 */
export function kivoSvg(kind: KivoKind, character: KivoCharacter, id: string): string {
  return DRAW[kind](KIVO_CREW[character], id);
}
