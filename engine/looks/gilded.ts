/**
 * Gilded: black and warm gold, cut like a film's title sequence. A cream word rises behind the head on nearly every
 * thought, out of a dusk that falls over the top of the frame (the look's shade), with an instrument drawing itself
 * around it: a radar sweeping, an art-deco fan opening, or a dial whose needle swings (a figure counts up on a dial).
 * Small captions low in spaced capitals, the strong word in gold italic serif among them. Full-screen cutaways open
 * through a gold-rimmed iris onto warm black and gold: a stacked headline with a pill, a figure, or a 3D app page
 * flying over. In front: gold-rimmed glass chips, a deck of glass cards, a crowd, a bar chart. The closing word or end
 * card rains gold confetti.
 *
 * The beats come from the edit's graphics (gildedWay) and from the words said (its own hero words and its captions);
 * engine/looks/gilded-page.ts draws them.
 */

import { guessIcon } from "../icons";
import type { SfxEvent } from "../sfx";
import type { EDL, Graphic, Word } from "../types";
import {
  BEAT_TAIL,
  NUMBERED,
  SCENE_FROM,
  accentOf,
  bare,
  chartValue,
  clean,
  giantAt,
  headlinePhrases,
  isStop,
  itemTimes,
  keyWord,
  numberLabel,
  phraseHints,
  phraseKey,
  sayChunks,
  sceneSplit,
  sequence,
  stepItems,
  tidy,
  type Beat,
  type RawBeat,
  type Scene,
  type Slot,
} from "../design";

/** Where Gilded's captions sit (fractions of the height), so its other graphics keep clear of them. */
export const GILDED_SAYS = { top: 0.655, bottom: 0.745 };
/** A figure on a hero word counts up, and its dial's needle lands, this long after the word comes in (seconds). */
export const GILDED_COUNT = 1.05;
/** A page fly-over has landed (and holds still) this long after it starts (seconds). */
export const GILDED_LAND = 1.15;

/** How Gilded draws a graphic. "word" is the cream word behind the head; "cards" a deck of glass cards. */
export type GildedWay = "word" | "scene" | "page" | "chip" | "crowd" | "cards" | "chart";

/** Gilded's full-screen beats: nothing runs behind the person or in the captions under them. */
const FULL = new Set<Beat["kind"]>(["scene", "page"]);

/**
 * How Gilded draws a graphic: the variant asked for, when the graphic has what it needs (cards need two items, a chart
 * a number); else its type's way. A hook, an emphasis and a number are the cream word behind the head (a number's figure
 * counts up on a dial); a callout a chip; a list a deck of cards; a cta the end card. A phone (Velvet's product card) is
 * Gilded's page, an orb its deck of cards.
 */
export function gildedWay(g: Graphic): GildedWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene" || v === "chip" || v === "crowd" || v === "page") return v;
  if (v === "phone") return "page";
  if ((v === "steps" || v === "orb") && stepItems(g).length >= 2) return "cards";
  if (v === "chart" && chartValue(g)) return "chart";
  switch (g.type) {
    case "hook":
    case "emphasis":
    case "number":
      return "word";
    case "callout":
      return "chip";
    case "list":
      return stepItems(g).length >= 2 ? "cards" : "chip";
    case "cta":
      return "scene";
  }
  return null;
}

/**
 * Words a look's own pick never puts behind the head: pronouns, fillers, and a figure's words said out ("forty",
 * "percent": alone they say nothing; a figure written as one, "40%", still can be the word).
 */
const NOT_A_PICK = new Set(
  ("them they this that these those there their theirs your yours mine ours instead already really actually literally cannot might must " +
    "basically probably honestly seriously totally still even just percent dollar dollars bucks minute minutes second " +
    "seconds hour hours times zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen " +
    "fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand " +
    "million billion").split(" "),
);

/** A graphic is up for most of a thought (a chip, a card, a chart): it's the thought's picture, the look adds no word. */
export function busyDuring(fronts: ReadonlyArray<Pick<Beat, "start" | "end">>, a: number, e: number): boolean {
  return fronts.some((f) => Math.min(f.end, e) - Math.max(f.start, a) > 0.4 * (e - a));
}

/**
 * A thought's words as Gilded's (and Velvet's) own pick sees them: a pronoun, a unit or a filler, a word a graphic up
 * then already shows (a chip's, a card's, a chart's), or one already behind the head earlier (`used`), is blanked, so
 * the strongest of the rest goes behind the head and no word is said twice on screen. The same length as `p`: an index
 * into it is one into `p`.
 */
export function pickable(p: readonly Word[], fronts: ReadonlyArray<Pick<Beat, "start" | "end" | "text" | "value" | "kicker" | "tail" | "items">>, used: ReadonlyArray<{ text: string }> = []): Word[] {
  const a = p[0]?.start ?? 0;
  const e = p[p.length - 1]?.end ?? 0;
  const shown = new Set<string>();
  for (const f of fronts) {
    if (f.start >= e + 0.3 || f.end <= a - 0.3) continue;
    for (const t of [f.text, f.value, f.kicker, f.tail, ...(f.items ?? []).map((x) => x.text)]) {
      for (const w of (t ?? "").split(/\s+/)) if (clean(bare(w))) shown.add(clean(bare(w)));
    }
  }
  for (const u of used) for (const w of u.text.split(/\s+/)) if (clean(bare(w))) shown.add(clean(bare(w)));
  return p.map((w) => {
    const c = clean(bare(w.text));
    return NOT_A_PICK.has(c) || shown.has(c) ? { ...w, text: "" } : w;
  });
}

/**
 * Gilded's thoughts, one hero word each: Headline's phrases, a short one (under 2.2 s) joined to the next when they
 * run together (up to 4 s), so a word holds about 2 to 4 seconds.
 */
export function thoughts(spoken: readonly Word[]): Word[][] {
  const out: Word[][] = [];
  const len = (p: Word[]) => p[p.length - 1]!.end - p[0]!.start;
  for (const p of headlinePhrases(spoken)) {
    const cur = out[out.length - 1];
    if (cur && len(cur) < 2.2 && p[p.length - 1]!.end - cur[0]!.start <= 4 && p[0]!.start - cur[cur.length - 1]!.end < 0.6) cur.push(...p);
    else out.push([...p]);
  }
  return out;
}

/**
 * Gilded's beats. From the edit's graphics, as gildedWay says; and from the words said: a cream word on every thought
 * the edit marked none on (its strongest word, never under a full-screen beat, never the word before), held until the
 * next comes in, and its captions, a few words at a time, low. The last word, when it closes the edit, rains confetti.
 */
export function gildedBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: RawBeat, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const wordBeats: RawBeat[] = [];
  const front: RawBeat[] = [];
  let side = 0;
  const chipSlot = (): Slot => (["chest", "right", "left"] as Slot[])[side++ % 3]!;
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
  const wordOf = (t: string) => {
    const up = tidy(t).toUpperCase();
    return up.split(/\s+/).length <= 2 && up.length <= 14 ? up : keyWord(t);
  };
  const full = (s: number, e: number, min: number, max: number) => {
    const a = Math.max(SCENE_FROM, s);
    return { a, e: Math.min(D, Math.max(e, a + min), a + max) };
  };

  for (const g of edl.graphics ?? []) {
    const way = gildedWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    switch (way) {
      case "word": {
        const value = g.type === "number" ? chartValue(g) : undefined;
        const w = value ? value.toUpperCase() : g.type === "emphasis" ? wordOf(text) : keyWord(label);
        if (w) wordBeats.push({ kind: "big", z: "behind", slot: "behind", text: w, ...(value ? { value } : {}), start, end: Math.min(D, Math.max(end, start + 1.4), start + 3.2) });
        break;
      }
      case "scene": {
        const { a, e } = full(start, g.end, 1.4, 3.2);
        if (e - a < 0.8) break;
        const value = g.type === "number" ? chartValue(g) : undefined;
        if (value) front.push({ kind: "scene", z: "front", slot: "chest", text: "", value, kicker: numberLabel(g, value), start: a, end: e });
        else if (g.type === "cta") front.push({ kind: "scene", z: "front", slot: "chest", text: tidy(text), icon: "arrow", start: a, end: e });
        else {
          const p = sceneSplit(label || stepItems(g).join(", "));
          if (p.head) front.push({ kind: "scene", z: "front", slot: "chest", text: p.head, kicker: p.kicker, tail: p.tail, start: a, end: e });
        }
        break;
      }
      case "page": {
        const { a, e } = full(start, g.end, 2, 3.6);
        if (e - a < 1.4) break;
        const p = sceneSplit(label || stepItems(g).join(", "));
        const rows = (g.items ?? []).filter(Boolean).length ? itemTimes({ ...g, items: stepItems(g).slice(0, 3) }, spoken).filter((x) => x.at < e - 0.3) : [];
        if (p.head) front.push({ kind: "page", z: "front", slot: "chest", text: p.head, kicker: p.kicker, tail: p.tail, icon: iconOf(g) ?? "star", ...(rows.length ? { items: rows } : {}), start: a, end: e });
        break;
      }
      case "chip": {
        const value = g.type === "number" ? g.value : undefined;
        const t = g.type === "number" ? numberLabel(g) : label || stepItems(g).join(" · ");
        if (t || value) front.push({ kind: "chip", z: "front", slot: chipSlot(), text: t || value!, ...(t && value ? { value } : {}), icon: iconOf(g), accent: accentOf(t), start, end: Math.min(D, Math.max(end, start + 1.4)) });
        break;
      }
      case "crowd":
        front.push({ kind: "crowd", z: "front", slot: "chest", text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value } : {}), start, end: Math.min(D, Math.max(end, start + 1.8)) });
        break;
      case "cards": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        // It waits for its first card when that's said well after the graphic starts.
        const a = items[0] && items[0].at - start > 1.5 ? items[0].at - 0.5 : start;
        front.push({ kind: "list", z: "front", slot: "chest", text: g.type === "list" ? text : "", items, start: a, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? a) + 1.2)) });
        break;
      }
      case "chart": {
        const value = chartValue(g)!;
        front.push({ kind: "chart", z: "front", slot: "chest", text: numberLabel(g, value), value, start, end: Math.min(D, Math.max(end, start + 2)) });
        break;
      }
    }
  }

  const fronts = sequence(front.map(asBeat));
  const covers = fronts.filter((b) => FULL.has(b.kind));
  // A full-screen beat covers the whole picture, its exit included: a word that would run under one is cut short
  // before it (and dropped when that leaves too little), and none starts under it: one said as it leaves comes in just
  // after it.
  const clear = (b: RawBeat): RawBeat | null => {
    const s = covers.find((x) => b.start < x.end + BEAT_TAIL && b.end > x.start);
    if (!s) return b;
    if (b.start >= s.end - 0.3 && b.end - (s.end + BEAT_TAIL) >= 0.8) return clear({ ...b, start: s.end + BEAT_TAIL });
    if (b.start >= s.start - 0.3) return null;
    return { ...b, end: s.start - 0.02 };
  };
  const marked = wordBeats.map(clear).filter((b): b is RawBeat => Boolean(b) && b!.end - b!.start >= 0.8);
  // A word of its own on every thought the edit marked none on: its strongest word (4 letters or more, or a figure),
  // in from the thought's start until just before the next thought.
  const picks: RawBeat[] = [];
  const ts = thoughts(spoken);
  let last = "";
  ts.forEach((said, i) => {
    // A thought begun under a full-screen beat: its word comes from what's said after that has gone.
    const under = covers.find((x) => said[0]!.start < x.end + BEAT_TAIL && said[0]!.start >= x.start - 0.3);
    const p = under ? said.filter((w) => w.start >= under.end + BEAT_TAIL - 0.2) : said;
    if (!p.length) return;
    const a = p[0]!.start;
    const e = p[p.length - 1]!.end;
    // A word the edit marked in this thought is its word; one still up from the thought before holds, and this one
    // comes in after it (when there's still time to read it).
    if (marked.some((b) => b.start >= a - 0.3 && b.start < e)) return;
    const from = Math.max(a - 0.08, ...marked.filter((b) => b.start < a && b.end > a - 0.08).map((b) => b.end + 0.06));
    if (e + 0.5 - from < 1.2 || busyDuring(fronts.filter((f) => !FULL.has(f.kind)), a, e)) return;
    const seen = pickable(p, fronts, [...marked, ...picks]);
    const k = phraseKey(seen, phraseHints(edl, a, e), last);
    if (!seen[k]!.text || isStop(seen[k]!.text)) return;
    const giant = giantAt(p, k).text;
    const c = clean(giant);
    if ((c.length < 4 && !/\d/.test(c)) || isStop(giant) || c === last) return;
    const next = ts[i + 1];
    const b = clear({ kind: "big", z: "behind", slot: "behind", text: giant, ...(/\d/.test(c) ? { value: giant } : {}), start: Math.max(0, from), end: Math.min(D, Math.max(e + 0.5, from + 1.4), next ? next[0]!.start - 0.06 : Infinity, from + 4.2) });
    if (!b || b.end - b.start < 0.8) return;
    picks.push(b);
    last = c;
  });
  let behind = sequence([...marked, ...picks].map(asBeat));
  // A word holds until the next one comes in when only a breath is between them (the dusk over the top stays).
  behind = behind.map((b, i) => {
    const n = behind[i + 1];
    if (!n || n.start - b.end > 1.2 || n.start - 0.06 - b.start > 4.5) return b;
    const held = clear({ ...b, end: n.start - 0.06 });
    return held && held.end > b.end ? { ...b, end: held.end } : b;
  });
  behind = behind.map((b, i) => ({ ...b, tone: i }));
  // The closing word rains gold confetti (an end card does on its own).
  const close = behind[behind.length - 1];
  if (close && close.end >= D - 1.2 && !covers.some((x) => x.icon === "arrow")) behind[behind.length - 1] = { ...close, icon: "sparkles" };

  // Its captions follow the caption switch (off when the footage has its own burned in), and give way to a translation.
  const says: Beat[] = [];
  if (spoken.length && edl.captions?.enabled !== false && !edl.captions?.language) {
    const chunks = sayChunks(spoken);
    let accented = false;
    chunks.forEach((c, i) => {
      const first = c[0]!;
      const lastWord = c[c.length - 1]!;
      let a = Math.max(0, first.start - 0.06);
      let e = Math.min(D, lastWord.end + 0.45, (chunks[i + 1]?.[0]?.start ?? Infinity) - 0.1);
      // Clear of every full-screen beat it meets (in order: one ending as it starts, the next starting as it ends).
      for (const s of covers) {
        if (!(a < s.end + BEAT_TAIL && e > s.start)) continue;
        if (a < s.start) e = Math.min(e, s.start - 0.04);
        else a = s.end + BEAT_TAIL;
      }
      if (e - a < 0.3) return;
      // The strong last word in gold italic serif, on every other caption or so (always when it's long or the edit
      // marked it), never the word the cream word behind the head shows just then.
      const lw = bare(lastWord.text);
      const lc = clean(lw);
      const strong = (lc.length >= 5 && !isStop(lw)) || (/\d/.test(lc) && lc.length >= 2);
      const hinted = phraseHints(edl, first.start, lastWord.end).has(lc);
      const shown = behind.some((b) => b.start < lastWord.end && b.end > lastWord.start && clean(b.text) === lc);
      const key = strong && !shown && (lc.length >= 7 || hinted || !accented);
      accented = key;
      const items = c.flatMap((w, j) => {
        const t = bare(w.text);
        return t ? [{ text: t, at: w.start, ...(key && j === c.length - 1 ? { key: true } : {}) }] : [];
      });
      says.push({ kind: "say", z: "front", slot: "chest", text: items.map((x) => x.text).join(" "), items, start: a, end: e, id: 0, scene: 0, variant: 0, tone: says.length });
    });
  }
  return [...behind, ...fronts, ...says].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Gilded's sounds: a soft whoosh as each word rises (a low hit under the first of each section, a count-up and a land
 * for a figure), a riser into each full-screen scene and a hit as it lands, a deep whoosh as a page flies in and a
 * click as it lands, a pop for a chip or a crowd, a swipe and a step for each card, a count-up for a chart, a shimmer
 * for the confetti, and a soft whoosh on each section change with nothing else on it.
 */
export function gildedSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const b of beats) {
    switch (b.kind) {
      case "big": {
        const first = !beats.some((o) => o.kind === "big" && o.scene === b.scene && o.start < b.start - 1e-6);
        ev.push({ t: b.start, kind: "whoosh", intensity: "soft", gain: first ? 0.75 : 0.5, why: `gilded word ${b.text}` });
        if (first) ev.push({ t: b.start + 0.05, kind: "boom", intensity: "soft", gain: 0.8, priority: 3, why: `new section: ${b.text}` });
        if (b.value) {
          ev.push({ t: b.start + 0.15, kind: "countup", span: GILDED_COUNT - 0.15, why: `${b.text} counting up` });
          ev.push({ t: b.start + GILDED_COUNT, kind: "number-land", why: `${b.text} lands` });
        }
        if (b.icon === "sparkles") ev.push({ t: b.start + 0.45, kind: "celebrate", intensity: "soft", gain: 0.7, priority: 1, why: "gold confetti" });
        break;
      }
      case "scene":
        ev.push({ t: b.start + 0.05, kind: "riser", span: 0.8, intensity: "soft", priority: 3, why: `scene: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.3, kind: "impact", intensity: "soft", gain: 0.8, priority: 3, why: "scene lands" });
        if (b.value) ev.push({ t: b.start + 0.35, kind: "countup", span: 0.85, why: `${b.value} counting up` });
        if (b.icon) ev.push({ t: b.start + 0.6, kind: "celebrate", intensity: "soft", gain: 0.7, priority: 1, why: "gold confetti" });
        break;
      case "page":
        ev.push({ t: b.start + 0.1, kind: "whoosh-deep", intensity: "medium", priority: 3, why: `page flies in: ${b.text}` });
        ev.push({ t: b.start + GILDED_LAND - 0.05, kind: "click", intensity: "soft", gain: 0.7, why: "the page lands" });
        break;
      case "chip":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "chip" });
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + 0.75, kind: "shine", intensity: "soft", gain: 0.7, why: "one of them lights up" });
        break;
      case "list":
        ev.push({ t: b.start, kind: "swipe", intensity: "soft", why: "cards" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "step", index: i, why: `card ${i + 1}` }));
        break;
      case "chart":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.8, why: "chart" });
        ev.push({ t: b.start + 0.3, kind: "countup", span: 0.9, why: "the bars rise" });
        ev.push({ t: b.start + 1.2, kind: "number-land", why: "the value lands" });
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
