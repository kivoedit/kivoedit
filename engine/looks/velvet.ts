/**
 * Velvet: a wine-red velvet studio behind the speaker (cut out the whole time), gold and glass. A glass phone card
 * stands behind the head for the hook, its line written above the head; bold white captions low, the strong word in
 * gold script; gold coin badges beside the head; a heavy white word behind the head now and then, and one to close.
 * Full-screen cutaways drop in like a curtain onto black velvet: a falling red line (a rising gold one) through a glass
 * arrow tile with the figure, a gold orb with the items orbiting it as they're said, or a headline.
 *
 * The beats come from the edit's graphics (velvetWay) and from the words said (its opening phone, its own heavy words and
 * its captions); engine/looks/velvet-page.ts draws them.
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
import { busyDuring, pickable, thoughts } from "./gilded";

/** Where Velvet's captions sit (fractions of the height), so its other graphics keep clear of them. */
export const VELVET_SAYS = { top: 0.675, bottom: 0.765 };
/** How long a trend line takes to draw to its value (seconds after it starts drawing, 0.35 s in). */
export const VELVET_TREND = 1.2;
/** Where nothing behind the head is marked for this long either side (seconds), the look puts a heavy word there. */
export const VELVET_EVERY = 8;

/** How Velvet draws a graphic. "word" is the heavy white word behind the head. */
export type VelvetWay = "word" | "phone" | "scene" | "trend" | "orb" | "chip" | "crowd";

/** Velvet's full-screen beats: nothing runs behind the person or in the captions under them. */
const FULL = new Set<Beat["kind"]>(["scene", "trend", "orb"]);
/** Words that make a figure a fall: its line drops. */
const FALLS = /\b(drop|dropp|fall|fell|down|lose|lost|loss|less|declin|crash|cut|shrink|lower|minus|worse)/i;
const PUNCT_END = /[.!?;:,।…]["'”’)\]]*$/;

/**
 * How Velvet draws a graphic: the variant asked for, when the graphic has what it needs (an orb needs two items, a
 * trend a number); else its type's way. A hook is the phone card behind the head, an emphasis the heavy word, a callout
 * or a number a gold badge, a list the orb, a cta the end card. Gilded's page is Velvet's phone; steps are its orb.
 */
export function velvetWay(g: Graphic): VelvetWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene" || v === "chip" || v === "crowd" || v === "phone") return v;
  if (v === "page") return "phone";
  if ((v === "orb" || v === "steps") && stepItems(g).length >= 2) return "orb";
  if (v === "chart" && chartValue(g)) return "trend";
  switch (g.type) {
    case "hook":
      return "phone";
    case "emphasis":
      return "word";
    case "callout":
    case "number":
      return "chip";
    case "list":
      return stepItems(g).length >= 2 ? "orb" : "chip";
    case "cta":
      return "scene";
  }
  return null;
}

/**
 * A phone card's words: its big line (the key word, with the strong word beside it when the two make a short phrase,
 * "morning routine", and the two or so words that finish the line, "wish I knew") and up to four words before it, small
 * over it. Up to four short words are all big. `k` is the key word's index (else the longest meaningful word).
 */
export function phoneSplit(said: readonly string[], k?: number): { big: string; kicker: string } {
  const w = said.map(bare);
  const len = (i: number, j: number) => w.slice(i, j + 1).filter(Boolean).join(" ").length;
  const out = (i: number, j: number) => w.slice(i, j + 1).filter(Boolean).join(" ");
  if (!w.some(Boolean)) return { big: "", kicker: "" };
  if (w.filter(Boolean).length <= 4 && len(0, w.length - 1) <= 20) return { big: out(0, w.length - 1).toLowerCase(), kicker: "" };
  if (k === undefined || !w[k]) {
    const key = clean(keyWord(w.join(" ")));
    k = Math.max(0, w.findIndex((x) => clean(x) === key));
  }
  const weak = (x: string) => !x || isStop(x) || clean(x).length < 3;
  let a = k;
  let b = k;
  if (k + 1 < w.length && !weak(w[k + 1]!) && len(k, k + 1) <= 16) b = k + 1;
  else if (k > 0 && !weak(w[k - 1]!) && len(k - 1, k) <= 16) a = k - 1;
  if (w.length - 1 - b <= 2 && len(a, w.length - 1) <= 16) b = w.length - 1;
  const from = Math.max(0, a - 4);
  const cut = said.slice(from, a).reduce((c, x, i) => (/[,.;:!?]$/.test(x) ? from + i + 1 : c), from);
  const before = w.slice(cut, a).filter(Boolean);
  const filler = /^(the|a|an|and|but|so|or|um|uh|like|just|okay|ok)$/i;
  const kicker = before.length >= 2 || before.some((x) => !weak(x) || !filler.test(x)) ? before.join(" ") : "";
  return { big: out(a, b).toLowerCase(), kicker };
}

/** The words said just before `at` in the same breath (no pause or clause end between), up to `max` of them. */
function saidBefore(spoken: readonly Word[], at: number, max = 3): string {
  const i = spoken.findIndex((w) => w.start >= at - 0.05);
  const out: string[] = [];
  for (let j = (i < 0 ? spoken.length : i) - 1; j >= 0 && out.length < max; j--) {
    const w = spoken[j]!;
    const next = spoken[j + 1];
    if (!next || next.start - w.end > 0.3 || PUNCT_END.test(w.text)) break;
    out.unshift(bare(w.text));
  }
  return out.filter(Boolean).join(" ");
}

/** A heavy word as shown: lower case, a figure as said ("$2M" stays). */
const heavy = (t: string) => (/\d/.test(t) ? t : t.toLowerCase());

/**
 * Velvet's beats. From the edit's graphics, as velvetWay says; and from the words said: the phone card on the opening
 * line when the edit marked nothing behind the head there, a heavy word where nothing behind is marked for 8 s, one on
 * the last line to close, and its captions, a few words at a time, low. Nothing runs under a full-screen beat.
 */
export function velvetBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: RawBeat, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const behindRaw: RawBeat[] = [];
  const front: RawBeat[] = [];
  let side = 0;
  const chipSlot = (): Slot => (["right", "left"] as Slot[])[side++ % 2]!;
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
  const wordOf = (t: string) => {
    const s = tidy(t);
    return s.split(/\s+/).length <= 2 && s.length <= 14 ? s.split(/\s+/).map(bare).join(" ") : keyWord(t);
  };
  const full = (s: number, e: number, min: number, max: number) => {
    const a = Math.max(SCENE_FROM, s);
    return { a, e: Math.min(D, Math.max(e, a + min), a + max) };
  };

  for (const g of edl.graphics ?? []) {
    const way = velvetWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    switch (way) {
      case "word": {
        const w = heavy(g.type === "emphasis" ? wordOf(text) : keyWord(label));
        if (!w) break;
        const first = clean(w.split(/\s+/)[0] ?? "");
        const said = spoken.find((x) => x.start >= start - 0.5 && x.start <= end + 0.3 && clean(x.text).startsWith(first.slice(0, 5)));
        const kicker = said ? saidBefore(spoken, said.start) : "";
        behindRaw.push({ kind: "big", z: "behind", slot: "behind", text: w, ...(kicker ? { kicker } : {}), start, end: Math.min(D, Math.max(end, start + 1.4), start + 3.2) });
        break;
      }
      case "phone": {
        const p = phoneSplit(tidy(label || stepItems(g).join(" ")).split(/\s+/));
        if (p.big) behindRaw.push({ kind: "phone", z: "behind", slot: "behind", text: p.big, ...(p.kicker ? { kicker: p.kicker } : {}), icon: iconOf(g) ?? "check", start, end: Math.min(D, Math.max(g.end, start + 2.2), start + 4.5) });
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
      case "trend": {
        const value = chartValue(g)!;
        const { a, e } = full(start, g.end, 2, 3.4);
        if (e - a < 1.2) break;
        const during = spoken.filter((w) => w.start < e && w.end > a - 1).map((w) => w.text).join(" ");
        const falls = /^\s*[-−]/.test(value) || FALLS.test(`${text} ${during}`);
        front.push({ kind: "trend", z: "front", slot: "chest", text: numberLabel(g, value), value, icon: falls ? "drop" : "trend", start: a, end: e });
        break;
      }
      case "orb": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        // It waits for its first item when that's said well after the graphic starts.
        const a = Math.max(SCENE_FROM, start, items[0] && items[0].at - start > 1.5 ? items[0].at - 0.5 : start);
        const e = Math.min(D, Math.max(g.end, (items[items.length - 1]?.at ?? a) + 1.2, a + 2.2), a + 5);
        if (e - a < 1.4) break;
        const title = g.type === "list" ? text : "";
        front.push({ kind: "orb", z: "front", slot: "chest", text: title, ...(title ? { accent: accentOf(title) } : {}), items: items.filter((x) => x.at < e - 0.3), start: a, end: e });
        break;
      }
      case "chip": {
        const value = g.type === "number" ? g.value : undefined;
        const t = g.type === "number" ? numberLabel(g) : label || stepItems(g).join(" · ");
        if (t || value) front.push({ kind: "chip", z: "front", slot: chipSlot(), text: t || value!, ...(t && value ? { value } : {}), icon: iconOf(g), start, end: Math.min(D, Math.max(end, start + 1.4)) });
        break;
      }
      case "crowd":
        front.push({ kind: "crowd", z: "front", slot: "chest", text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value } : {}), start, end: Math.min(D, Math.max(end, start + 1.8)) });
        break;
    }
  }

  const fronts = sequence(front.map(asBeat));
  const covers = fronts.filter((b) => FULL.has(b.kind));
  // A full-screen beat covers the whole picture, its exit included: what's behind the head is cut short before it (and
  // dropped when that leaves too little), and none starts under it.
  const clear = (b: RawBeat): RawBeat | null => {
    const s = covers.find((x) => b.start < x.end + BEAT_TAIL && b.end > x.start);
    if (!s) return b;
    if (b.start >= s.end - 0.3 && b.end - (s.end + BEAT_TAIL) >= 0.8) return clear({ ...b, start: s.end + BEAT_TAIL });
    if (b.start >= s.start - 0.3) return null;
    return { ...b, end: s.start - 0.02 };
  };
  const marked = behindRaw.map(clear).filter((b): b is RawBeat => Boolean(b) && b!.end - b!.start >= 0.8);
  const phrases = headlinePhrases(spoken);
  const picks: RawBeat[] = [];
  const taken = () => [...marked, ...picks];
  // The opening line on the phone card, when the edit put nothing behind the head in the first 3 s.
  const p0 = thoughts(spoken)[0];
  if (p0 && p0[0]!.start < 2 && !taken().some((b) => b.start < 3)) {
    const a = p0[0]!.start;
    const e = p0[p0.length - 1]!.end;
    const seen = pickable(p0, fronts);
    const k = phraseKey(seen, phraseHints(edl, a, e), "");
    const ph = phoneSplit(p0.map((w) => w.text), giantAt(p0, k).from);
    const b = !seen[k]!.text ? null : clear({ kind: "phone", z: "behind", slot: "behind", text: ph.big, ...(ph.kicker ? { kicker: ph.kicker } : {}), icon: guessIcon(p0.map((w) => w.text).join(" ")) ?? "check", start: Math.max(0, a - 0.1), end: Math.min(D, Math.max(e + 0.6, a + 2.2), a + 4) });
    if (b && b.end - b.start >= 1.2) picks.push(b);
  }
  // A heavy word of its own where nothing behind the head is marked for 8 s either side: a phrase's strongest word of
  // 5 letters or more, or a figure; and one on the last line, to close (kept first: a pick before it ends in time).
  let last = "";
  const fin = phrases[phrases.length - 1];
  const closeAt = fin && D - fin[fin.length - 1]!.end < 1.5 && !taken().some((b) => b.end > fin[0]!.start - 0.5) ? fin[0]!.start : Infinity;
  phrases.forEach((said, i) => {
    // A phrase begun under a full-screen beat: its word comes from what's said after that has gone.
    const under = covers.find((x) => said[0]!.start < x.end + BEAT_TAIL && said[0]!.start >= x.start - 0.3);
    const p = under ? said.filter((w) => w.start >= under.end + BEAT_TAIL - 0.2) : said;
    if (!p.length) return;
    const a = p[0]!.start;
    const e = p[p.length - 1]!.end;
    const closing = i === phrases.length - 1 && D - e < 1.5;
    if (closing ? taken().some((b) => b.end > a - 0.5) : taken().some((b) => Math.abs(b.start - a) < VELVET_EVERY)) return;
    if (busyDuring(fronts.filter((f) => !FULL.has(f.kind)), a, e)) return;
    const seen = pickable(p, fronts, taken());
    const k = phraseKey(seen, phraseHints(edl, a, e), last);
    if (!seen[k]!.text || isStop(seen[k]!.text)) return;
    const g = giantAt(p, k);
    const c = clean(g.text);
    if (c.length < (closing ? 4 : 5) && !/\d/.test(c)) return;
    const lead = p.slice(Math.max(0, g.from - 3), g.from);
    const kicker = lead.slice(lead.reduce((c, w, i) => (/[,.;:!?]$/.test(w.text) ? i + 1 : c), 0)).map((w) => bare(w.text)).filter(Boolean).join(" ");
    const b = clear({ kind: "big", z: "behind", slot: "behind", text: heavy(g.text), ...(kicker ? { kicker } : {}), start: Math.max(0, a - 0.08), end: Math.min(D, Math.max(e + 0.5, a + 1.4), a + 3, closing ? Infinity : closeAt - 0.5) });
    if (!b || b.end - b.start < 0.8) return;
    picks.push(b);
    last = c;
  });
  const behind = sequence(taken().map(asBeat)).map((b, i) => ({ ...b, tone: i }));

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
      // The strong last word in gold script, on every other caption or so (always when it's long or the edit marked
      // it), never the word behind the head just then.
      const lw = bare(lastWord.text);
      const lc = clean(lw);
      const strong = (lc.length >= 5 && !isStop(lw)) || (/\d/.test(lc) && lc.length >= 2);
      const hinted = phraseHints(edl, first.start, lastWord.end).has(lc);
      const shown = behind.some((b) => b.start < lastWord.end && b.end > lastWord.start && clean(b.text).includes(lc));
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
 * Velvet's sounds: a deep whoosh and a thump as a heavy word lands, a swipe as the phone card rises and a notification
 * as its badge pops, a riser into each scene and a hit as it lands, a fall (or a rise) along a trend line and a land on
 * its figure, a swell as the orb comes in and a pop for each label, a coin for a badge, and a soft whoosh on each
 * section change with nothing else on it.
 */
export function velvetSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const b of beats) {
    switch (b.kind) {
      case "big":
        ev.push({ t: b.start, kind: "whoosh-deep", intensity: "soft", gain: 0.7, why: `heavy word ${b.text}` });
        ev.push({ t: b.start + 0.28, kind: "thump", intensity: "soft", gain: 0.8, why: `${b.text} lands` });
        break;
      case "phone":
        ev.push({ t: b.start, kind: "swipe", intensity: "soft", priority: 3, why: `phone card: ${b.text}` });
        ev.push({ t: b.start + 0.62, kind: "notify", intensity: "soft", gain: 0.7, why: "its badge pops" });
        break;
      case "scene":
        ev.push({ t: b.start + 0.05, kind: "riser", span: 0.8, intensity: "soft", priority: 3, why: `scene: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.32, kind: "impact", intensity: "soft", gain: 0.8, priority: 3, why: "scene lands" });
        if (b.value) ev.push({ t: b.start + 0.35, kind: "countup", span: 0.85, why: `${b.value} counting up` });
        break;
      case "trend":
        ev.push({ t: b.start + 0.05, kind: "whoosh", intensity: "soft", priority: 3, why: `trend: ${b.value}` });
        ev.push({ t: b.start + 0.35, kind: b.icon === "drop" ? "fall" : "grow", span: VELVET_TREND, intensity: "soft", why: b.icon === "drop" ? "the line falls" : "the line climbs" });
        ev.push({ t: b.start + 0.35 + VELVET_TREND, kind: "number-land", why: "the figure lands" });
        break;
      case "orb":
        ev.push({ t: b.start + 0.05, kind: "swell", span: 0.9, intensity: "soft", priority: 3, why: "the gold orb" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "pop", intensity: "soft", index: i, why: `label ${i + 1}: ${it.text}` }));
        break;
      case "chip":
        ev.push({ t: b.start, kind: "coin", intensity: "soft", why: "gold badge" });
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + 0.75, kind: "shine", intensity: "soft", gain: 0.7, why: "one of them lights up" });
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
