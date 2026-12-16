import { canvasFor } from "./ass";
import { CAPTION_STYLES } from "./captionStyles";
import { planEmojis } from "./emoji";
import { shotDuration, type Broll, type EDL, type EditOptions, type TimelineWord, type Zoom } from "./types";

/**
 * The finishing layer that makes a talking video feel edited by a pro: key words drawn in a highlight colour, zooms
 * that land on them, 3D emojis popping up, and B-roll cutaways when the speaker names something you can see. All of
 * it is planned from the words as they play in the cut, so it follows the cut through every later change. Pure: the
 * editor's preview plans it the same way (engine/enhance.ts adds the footage search on the worker).
 */

const POWER = new Set(
  (
    "never always secret secrets best worst only every free fast faster easy simple huge insane crazy million millions billion billions money mistake mistakes " +
    "truth stop nobody everyone everything nothing biggest instantly guaranteed proven exactly literally seriously important double triple zero hundred thousand " +
    "rich broke success failure fail win won lose lost love hate fear dream goal goals results proof hack hacks trick tricks rule rules"
  ).split(" "),
);
const COMMON = new Set(
  (
    "the a an and or but to of in on for with my your i you we is are was were this that it how what why when do did be so just at by from all get got me our its it's not no " +
    "about because people really actually going something things thing think know want make made like they them their there here then than been have has had would could " +
    "should will can into over more most much many very also even still only other another every first second third last next before after while where which who whom " +
    "being doing does done say said says tell told see saw look looks looking come came take took give gave keep kept let lets put need needs feel felt try tried"
  ).split(" "),
);

const clean = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^\p{L}\p{N}$₹]+|[^\p{L}\p{M}\p{N}%]+$/gu, "");
const keyOf = (w: TimelineWord) => `${w.assetId}@${Math.round(w.src * 1000) / 1000}`;
/** Words in a script the English lists can't judge (Devanagari, Arabic, CJK and the like): weighed by length alone. */
const LATIN = /^[\p{Script=Latin}\p{N}\p{M}$₹€£%'.,-]*$/u;

/** How much a word deserves to stand out (0 = not at all). `long`: the length that counts as long in this transcript. */
function wordWeight(w: TimelineWord, labels: Set<string>, long = 8): number {
  const c = clean(w.text);
  if (!c || COMMON.has(c)) return 0;
  if (/\d/.test(c) || /^[$₹€£]/.test(c)) return 3;
  if (labels.has(c)) return 2.5;
  if (POWER.has(c)) return 2;
  if (c.length >= long) return 1.2;
  if (/^[A-Z][a-z]/.test(w.text.trim()) && c.length >= 4) return 1;
  return 0;
}

/**
 * Key words: about one per caption phrase that has one worth it, drawn in the style's highlight colour. Returned as
 * "clip@second" keys so a word keeps its colour when the cut changes around it.
 */
export function planKeywords(words: TimelineWord[], labels: string[], duration: number, picked?: readonly string[]): string[] {
  // The AI planner's picks (any language): the ones still in the cut, in order, within the same density cap.
  if (picked?.length) {
    const want = new Set(picked);
    const cap = Math.max(3, Math.round(duration / 1.8));
    return words.filter((w) => want.has(keyOf(w))).map(keyOf).slice(0, cap);
  }
  const labelWords = new Set(labels.flatMap((t) => t.split(/\s+/).map(clean)).filter((x) => x.length >= 3 && !COMMON.has(x)));
  // Another script: long is a little longer than the usual word there (little words are short in every language).
  const other = words.filter((w) => !LATIN.test(clean(w.text))).length > words.length / 2;
  const lens = other ? words.map((w) => clean(w.text).length).sort((a, b) => a - b) : [];
  const long = other ? Math.max(4, (lens[Math.floor(lens.length / 2)] ?? 3) + 2) : 8;
  const out: Array<{ key: string; s: number }> = [];
  let i = 0;
  while (i < words.length) {
    // A phrase: words until a pause, or about 1.4 s.
    const phrase: TimelineWord[] = [words[i]!];
    let j = i + 1;
    while (j < words.length && words[j]!.start - words[j - 1]!.end < 0.3 && words[j]!.end - words[i]!.start < 1.4) phrase.push(words[j++]!);
    i = j;
    const best = phrase.map((w) => ({ w, s: wordWeight(w, labelWords, long) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= 1.2) out.push({ key: keyOf(best.w), s: best.s });
  }
  // Never more than one every ~1.8 s on average: the strongest stay (ties: the earlier), in the order they're said.
  const cap = Math.max(3, Math.round(duration / 1.8));
  if (out.length <= cap) return out.map((k) => k.key);
  const strong = new Set([...out.keys()].sort((a, b) => out[b]!.s - out[a]!.s || a - b).slice(0, cap));
  return out.filter((_, k) => strong.has(k)).map((k) => k.key);
}

/**
 * Zooms on key moments of a talking video: punches that snap in on a strong word (an emphasis, a number, a key word)
 * and slow pushes on a new point after a pause. Each stays inside one shot and never stacks into a crop that would
 * look soft (static punch-ins get a gentler move).
 */
export function planZooms(edl: EDL, words: TimelineWord[], keywords: Set<string>): Zoom[] {
  const spans: Array<{ a: number; b: number; static: number }> = [];
  let t = 0;
  for (const s of edl.shots) {
    const d = shotDuration(s);
    spans.push({ a: t, b: t + d, static: s.effect === "punch_in" ? 1.1 + 0.1 * s.strength : 1 });
    t += d;
  }
  const shotAt = (x: number) => spans.find((s) => x >= s.a && x < s.b);
  const cands: Array<{ t: number; strength: number; word: string; push?: boolean }> = [];
  for (const g of edl.graphics ?? []) {
    if (g.type === "emphasis") cands.push({ t: g.start, strength: 3, word: g.text });
    if (g.type === "number") cands.push({ t: g.start, strength: 2.6, word: g.value ?? g.text });
  }
  words.forEach((w, i) => {
    if (keywords.has(keyOf(w))) cands.push({ t: w.start, strength: 2, word: clean(w.text) });
    const prev = words[i - 1];
    if (prev && w.start - prev.end > 0.55) cands.push({ t: w.start, strength: 1, word: clean(w.text), push: true });
  });
  const busy = (edl.broll ?? []).map((b) => [b.start - 0.3, b.end + 0.3] as const);
  const out: Zoom[] = [];
  let last = -Infinity;
  let punches = 0;
  for (const c of cands.sort((a, b) => b.strength - a.strength || a.t - b.t)) {
    if (c.t < 0.9 || c.t > edl.duration - 0.8) continue;
    if (out.some((z) => Math.abs(z.start - c.t) < 3.2) || busy.some(([a, b]) => c.t > a && c.t < b)) continue;
    const shot = shotAt(c.t);
    if (!shot || shot.b - c.t < 0.9) continue;
    const push = Boolean(c.push);
    // Punch: snap in just before the word, hold through the phrase. Push: ease in over the opening of the point.
    const start = push ? c.t - 0.05 : Math.max(shot.a + 0.02, c.t - 0.08);
    const end = Math.min(shot.b - 0.04, start + (push ? 2.6 : 1.5));
    if (end - start < (push ? 1.4 : 0.7)) continue;
    const want = push ? 1.09 : punches++ % 2 ? 1.16 : 1.24;
    const scale = Math.min(want, 1.32 / shot.static);
    if (scale < 1.05) continue;
    out.push({ start: r3(start), end: r3(end), scale: r3(scale), style: push ? "push" : "punch", word: c.word.slice(0, 60) });
    last = Math.max(last, c.t);
  }
  const max = Math.max(2, Math.round(edl.duration / 4.2));
  return out
    .sort((a, b) => a.start - b.start)
    .slice(0, max);
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Emojis suit loud, playful caption styles; elegant ones (minimal, classic, cinema) and calm vibes stay clean. */
export function emojisSuit(options: Pick<EditOptions, "captions" | "vibe" | "design">): boolean {
  if (!options.captions.enabled || options.design !== "none") return false;
  if (["minimal", "classic", "cinema"].includes(options.captions.style)) return false;
  return !["aesthetic", "cinematic"].includes(options.vibe);
}

/** Re-time planned B-roll onto the words as they now play (a cutaway whose word was cut out is dropped). */
export function retimeBroll(list: Broll[], words: TimelineWord[]): Broll[] {
  const at = new Map(words.map((w) => [keyOf(w), w.start]));
  const out: Broll[] = [];
  for (const b of list) {
    const t = b.anchor ? at.get(b.anchor) : b.start;
    if (t === undefined) continue;
    const len = b.end - b.start;
    out.push({ ...b, start: r3(Math.max(0, t - 0.12)), end: r3(Math.max(0, t - 0.12) + len) });
  }
  return out;
}

/**
 * Key words, zooms and emojis, planned around `broll` (the cutaways already decided: zooms and emojis keep clear of
 * them). Mutates the EDL. `emojis`: the emoji images can be drawn.
 */
export function planFinish(edl: EDL, options: EditOptions, broll: Broll[], o: { emojis: boolean }): void {
  const words = edl.words ?? [];
  delete edl.zooms;
  delete edl.emojis;
  delete edl.keywords;
  delete edl.broll;
  edl.finish = { broll: options.broll, emojis: options.emojis, zooms: options.zooms };
  if (words.length < 6) return;
  const labels = (edl.graphics ?? []).filter((g) => g.type === "callout" || g.type === "emphasis" || g.type === "number").map((g) => `${g.text} ${g.value ?? ""}`);
  // Key words drive the zooms even when our captions are off (footage with captions burned in); only captions colour them.
  const keywords = planKeywords(words, labels, edl.duration, edl.picks?.keywords);
  if (keywords.length && options.captions.enabled) edl.keywords = keywords;
  const keySet = new Set(keywords);
  if (broll.length) edl.broll = broll;
  if (options.zooms && edl.talking && options.animation !== "minimal" && !edl.design) {
    const zooms = planZooms(edl, words, keySet);
    if (zooms.length) edl.zooms = zooms;
  }
  if (options.emojis && emojisSuit(options) && o.emojis) {
    const picked = edl.picks?.emojis.length ? new Map(edl.picks.emojis.map((e) => [e.at, e.emoji])) : undefined;
    const emojis = planEmojis(words, edl.graphics ?? [], edl.duration, { keywords: keySet, spacing: options.graphics === "rich" ? 2.6 : 3.4, picked }).filter((e) => !(edl.broll ?? []).some((b) => e.start < b.end && e.end > b.start));
    if (emojis.length) edl.emojis = emojis;
  }
}

/** Whether an edit gets B-roll cutaways at all (talking videos without a designed look). */
export const wantsBroll = (edl: Pick<EDL, "design" | "talking">, options: Pick<EditOptions, "broll">) => Boolean(options.broll && !edl.design && edl.talking);

/** Where emojis sit: just above the captions (below them when captions are at the top), and how big (output px). */
export function emojiPlacement(edl: Pick<EDL, "width" | "height" | "captions">): { y: number; size: number } {
  const cv = canvasFor(edl);
  const cap = CAPTION_STYLES[edl.captions.style];
  const s = edl.height / cv.h;
  const size = Math.round((Math.min(edl.width, edl.height) * 0.17) / 2) * 2;
  const textH = cap.size * cv.text * (edl.captions.size ?? 1) * 1.25 * s;
  const gap = 22 * s + size / 2;
  const pos = edl.captions.position ?? "bottom";
  if (pos === "top") return { y: Math.round(cv.h * 0.13 * s + textH + gap), size };
  const top = pos === "middle" ? (cv.h / 2) * s - textH / 2 : (cv.h - cap.marginV * cv.margin) * s - textH;
  return { y: Math.round(Math.max(size / 2 + 10, top - gap)), size };
}

/**
 * An emoji's size over its `d` seconds on screen, as a factor of emojiPlacement's size (an FFmpeg expression of t):
 * it springs up past full size, settles, floats gently, then shrinks away. The render scales by it; the preview
 * evaluates the same expression (engine/ffexpr.ts).
 */
export function emojiPop(d: number): string {
  const n3 = (v: number) => v.toFixed(3);
  return `if(lt(t,0.1),0.3+9.5*t,if(lt(t,0.22),1.25-2.08*(t-0.1),if(gt(t,${n3(d - 0.12)}),max(0.15,1-(t-${n3(d - 0.12)})*7),1+0.025*sin(8.2*(t-0.22)))))`;
}
