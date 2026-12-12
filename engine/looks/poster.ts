/**
 * Poster: a new 1980s poster behind the speaker on every phrase (rays, rings, a sunset, a checkered floor, halftone, a
 * spotlight), the speaker cut out on top with a soft shadow, and the phrase's hero word as a chunky condensed headline
 * in gold, red or blue with a hard shadow: behind the head when there's room above it, in front on the chest when a
 * close-up leaves none. Tiny caps captions on an ink tag; script lines on torn paper strips; figures counting up on a
 * starburst; numbered cards stacking as they're said; full-screen posters with the speaker hidden. Film grain, a soft
 * vignette and thin letterbox bars go over everything (DesignInfo.finish). The drawings: engine/looks/poster-page.ts.
 *
 * One idea per phrase: the headline is the phrase's idea unless one of the edit's graphics is up (a strip, a counter,
 * the cards, a full-screen poster), which then is. Nothing else runs under a full-screen poster.
 *
 * Imports from ../design are used only inside functions (design.ts imports this file: the two load in either order).
 */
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
  sayChunks,
  sceneSplit,
  sequence,
  stepItems,
  tidy,
  type Beat,
  type RawBeat,
  type Scene,
} from "../design";

/** Poster's captions: the rows they sit in (fractions of the height), low but clear of the app's own buttons. */
export const POSTER_SAYS = { top: 0.7, bottom: 0.775 };
/** The phrases' posters: variants 0-11, taken in turn. The full-screen posters have two of their own (12 and 13). */
export const POSTER_SETS = 12;
/** How long a figure takes to count up to its value (seconds). */
export const POSTER_COUNT = 0.8;

/**
 * How Poster draws a graphic. headline: the hero word of the phrase it's said in (a hook: its strongest word; an
 * emphasis: as written up to two words and 14 characters). strip: a script line on a torn paper strip. counter: a big
 * figure counting up on a starburst, its label on a strip. cards: numbered cards stacking as each item is said. scene: a
 * full-screen poster, the speaker hidden.
 */
export type PosterWay = "headline" | "strip" | "counter" | "cards" | "scene";

/**
 * The variant asked for, when the graphic has what it needs (cards need two items, a counter a figure); else its type's
 * way. A callout is a strip, a number a counter, a list cards (a strip with one item), a cta the end poster. Chip asks
 * for a strip; chart and crowd for a counter.
 */
export function posterWay(g: Graphic): PosterWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene") return "scene";
  if (v === "chip") return "strip";
  if (v === "steps" && stepItems(g).length >= 2) return "cards";
  if ((v === "chart" || v === "crowd") && chartValue(g)) return "counter";
  switch (g.type) {
    case "hook":
    case "emphasis":
      return "headline";
    case "callout":
      return "strip";
    case "number":
      return g.value?.trim() || chartValue(g) ? "counter" : "strip";
    case "list":
      return stepItems(g).length >= 2 ? "cards" : "strip";
    case "cta":
      return "scene";
  }
  return null;
}

/** A marked word as the headline shows it: as written when it's short ("ONE THING"), else its strongest word. */
function wordOf(text: string): string {
  const up = tidy(text).toUpperCase();
  return up.split(/\s+/).length <= 2 && up.length <= 14 ? up : keyWord(text);
}

/**
 * The phrase's strongest word, where its headline starts: a figure first, else a longer word, and a later one (a
 * phrase's stress falls near its end); never a common word, or one in `avoid` when anything else will do.
 */
function heroAt(p: Word[], avoid: Set<string>): number {
  let best = 0;
  let top = -Infinity;
  p.forEach((w, i) => {
    const b = bare(w.text);
    const c = clean(b);
    if (!c) return;
    const token = clean(giantAt(p, i).text);
    let v = Math.min(10, c.length) + (6 * i) / Math.max(1, p.length - 1);
    if (isStop(b) || (c.length < 3 && !/\d/.test(c))) v -= 20;
    if (/\d/.test(token)) v += 10;
    if (avoid.has(c) || avoid.has(token)) v -= 30;
    if (v >= top) {
      top = v;
      best = i;
    }
  });
  // A scale word picked alone ("MILLION") goes up with its number ("$2M").
  return giantAt(p, best).from;
}

/**
 * Poster's beats. From the edit's graphics, as posterWay says: strips, counters, cards and full-screen posters in front
 * (never a full poster in the first 1.5 s); hooks and emphasis words pick the headline of the phrase they're said in.
 * From the words said: a headline on every phrase (its marked word, else its strongest word, skipped when that's a weak
 * one), up a moment before the phrase and on until the next, and the captions, a few words at a time. A headline gives
 * way to a graphic: cut short before it, none while it's up. Nothing runs under a full-screen poster but the poster.
 */
export function posterBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: RawBeat, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const marks: Array<{ text: string; start: number; end: number }> = [];
  const front: RawBeat[] = [];
  let side = 0;

  for (const g of edl.graphics ?? []) {
    const way = posterWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    switch (way) {
      case "headline": {
        const w = g.type === "emphasis" ? wordOf(text) : keyWord(label);
        if (w) marks.push({ text: w, start, end });
        break;
      }
      case "strip": {
        const t = tidy(g.type === "number" ? [g.value?.trim(), numberLabel(g)].filter(Boolean).join(" ") : label || stepItems(g).join(", "));
        if (t) front.push({ kind: "chip", z: "front", slot: side++ % 2 ? "right" : "left", text: t, accent: accentOf(t), start, end: Math.min(D, Math.max(end, start + 1.6)) });
        break;
      }
      case "counter": {
        const value = (g.type === "number" ? g.value?.trim() : undefined) || chartValue(g) || g.value?.trim();
        if (value) front.push({ kind: "number", z: "front", slot: "chest", text: tidy(numberLabel(g, value)), value, start, end: Math.min(D, Math.max(end, start + 1.8)) });
        break;
      }
      case "cards": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        front.push({ kind: "list", z: "front", slot: "chest", text: g.type === "list" ? tidy(label) : "", items, start, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2)) });
        break;
      }
      case "scene": {
        const s = Math.max(SCENE_FROM, start);
        const e = Math.min(D, Math.max(g.end, s + 1.4), s + 3.2);
        if (e - s < 0.8) break;
        const value = g.type === "number" ? chartValue(g) : undefined;
        if (value) front.push({ kind: "scene", z: "front", slot: "chest", text: "", value, kicker: tidy(numberLabel(g, value)), start: s, end: e });
        else if (g.type === "cta") front.push({ kind: "scene", z: "front", slot: "chest", text: tidy(text), icon: "arrow", start: s, end: e });
        else {
          const p = sceneSplit(label || stepItems(g).join(", "));
          if (p.head) front.push({ kind: "scene", z: "front", slot: "chest", text: p.head, kicker: p.kicker, tail: p.tail, start: s, end: e });
        }
        break;
      }
    }
  }
  const fronts = sequence(front.map(asBeat));
  const full = fronts.filter((b) => b.kind === "scene");
  // Two full posters close together hold the first until the second comes: the speaker isn't back for a blink between.
  full.forEach((b, i) => {
    const next = full[i + 1];
    if (next && next.start - b.end < 1 && fronts.indexOf(next) === fronts.indexOf(b) + 1) b.end = next.start - 0.06;
  });

  // The headline of every phrase: the word marked in it (the mark said mostly in that phrase), else its strongest word.
  // A mark that runs on over the phrases after its own (most of each said under it) keeps its headline up through them.
  const phrases = headlinePhrases(spoken);
  const markOf = new Map<number, { text: string; to: number }>();
  const covered = new Set<number>();
  const said = (p: Word[], a: number, e: number) => Math.min(p[p.length - 1]!.end, e) - Math.max(p[0]!.start, a);
  for (const m of marks) {
    let best = -1;
    let most = 0;
    phrases.forEach((p, i) => {
      const o = said(p, m.start, m.end);
      if (o > most + 1e-6) {
        most = o;
        best = i;
      }
    });
    if (best < 0 || markOf.has(best) || covered.has(best)) continue;
    let to = best;
    while (phrases[to + 1] && !markOf.has(to + 1) && said(phrases[to + 1]!, m.start, m.end) >= 0.6 * (phrases[to + 1]![phrases[to + 1]!.length - 1]!.end - phrases[to + 1]![0]!.start)) covered.add(++to);
    markOf.set(best, { text: m.text, to });
  }
  // A graphic is the phrase's idea while it's up: a headline waits until one has gone (its exit), is cut short before
  // one comes in, and none starts just before one.
  const clear = (b: RawBeat): RawBeat | null => {
    let { start, end } = b;
    for (const x of fronts) {
      if (end <= x.start - 0.06 || start >= x.end + 0.2) continue;
      if (x.start <= start) start = x.end + 0.2;
      else if (start < x.start - 0.3) end = x.start - 0.06;
      else return null;
    }
    return end - start >= 0.8 ? { ...b, start, end } : null;
  };
  // The words a graphic shows around a phrase (2 s either side): the look's own headline never repeats them.
  const shownNear = (a: number, e: number) => {
    const out = new Set<string>();
    for (const f of fronts) {
      if (f.start >= e + 2 || f.end <= a - 2) continue;
      for (const t of [f.text, f.value, f.kicker, f.tail, ...(f.items ?? []).map((x) => x.text)]) for (const w of (t ?? "").split(/\s+/)) if (clean(w)) out.add(clean(w));
    }
    return out;
  };
  const heroes: RawBeat[] = [];
  let last = "";
  phrases.forEach((p, i) => {
    if (covered.has(i)) return;
    const mark = markOf.get(i);
    const a = p[0]!.start;
    const lastOf = phrases[mark?.to ?? i]!;
    const e = lastOf[lastOf.length - 1]!.end;
    const avoid = shownNear(a, e).add(last);
    const text = mark?.text ?? giantAt(p, heroAt(p, avoid)).text;
    // A phrase whose strongest word is a weak one ("IT", "DOESN'T"), or one a graphic shows, keeps its poster without a
    // headline.
    if (!text || (!mark && ((!/\d/.test(text) && (isStop(text) || clean(text).length < 3)) || avoid.has(clean(text))))) return;
    const next = phrases[(mark?.to ?? i) + 1];
    const b = clear({ kind: "big", z: "behind", slot: "behind", text, start: Math.max(0, a - 0.08), end: Math.min(D, e + 0.7, next ? next[0]!.start - 0.14 : Infinity) });
    if (!b) return;
    heroes.push(b);
    last = clean(text);
  });
  const behind = sequence(heroes.map(asBeat)).map((b, i) => ({ ...b, tone: i }));

  // The captions follow the caption switch (off when the footage has its own burned in), and give way to a translation.
  const says: Beat[] = [];
  if (spoken.length && edl.captions?.enabled !== false && !edl.captions?.language) {
    const chunks = sayChunks(spoken);
    let accented = false;
    chunks.forEach((c, i) => {
      const first = c[0]!;
      const lastWord = c[c.length - 1]!;
      let a = Math.max(0, first.start - 0.06);
      let e = Math.min(D, lastWord.end + 0.45, (chunks[i + 1]?.[0]?.start ?? Infinity) - 0.1);
      for (let s = full.find((x) => a < x.end + BEAT_TAIL && e > x.start); s; s = full.find((x) => a < x.end + BEAT_TAIL && e > x.start)) {
        if (a < s.start) e = Math.min(e, s.start - 0.04);
        else a = s.end + BEAT_TAIL;
      }
      if (e - a < 0.3) return;
      // The strong last word in the poster's accent, on every other caption or so (always when it's long or the edit
      // marked it), never the word the headline shows just then.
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
 * Poster's sections: a new poster on every phrase, as its headline comes in (one under 0.9 s after the last keeps the
 * poster, and so does one its headline runs on over), and one for each full-screen poster, whose end brings the speaker
 * back on the next. The phrases' posters
 * come in turn (0-11, each a new pattern in new colours); the full-screen posters take 12 and 13 in turn. With nothing
 * said, a new poster every 3 s.
 */
export function posterScenes(spoken: Word[], duration: number, beats: Beat[]): Scene[] {
  const D = duration;
  const r2 = (t: number) => Math.round(t * 100) / 100;
  const said = spoken.filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const full = beats.filter((b) => b.kind === "scene").map((b) => [r2(b.start), r2(b.end)] as const);
  const edges = new Set(full.flat().filter((t) => t > 0 && t < D - 0.5));
  const near = (t: number) => full.some(([a, e]) => t > a - 0.6 && t < e + 0.6);
  // A headline kept up over the phrases after its own (a long mark) keeps its poster too.
  const held = (t: number) => beats.some((b) => b.kind === "big" && t > b.start + 0.3 && t < b.end - 0.3);
  const phrases = said.length ? headlinePhrases(said).map((p) => r2(Math.max(0, p[0]!.start - 0.08))) : Array.from({ length: Math.max(0, Math.ceil(D / 3) - 1) }, (_, i) => (i + 1) * 3);
  const all = [...new Set([0, ...edges, ...phrases.filter((t) => !near(t) && !held(t) && t < D - 0.5)])].sort((a, b) => a - b);
  const starts = new Set(full.map(([a]) => a));
  const pts: number[] = [];
  for (const t of all) {
    const prev = pts[pts.length - 1];
    if (prev !== undefined && t - prev < 0.9) {
      // A full-screen poster's edge wins over a phrase's start, and its start over the end of one just before it.
      if (((edges.has(t) && !edges.has(prev)) || (starts.has(t) && !starts.has(prev))) && pts.length > 1) pts[pts.length - 1] = t;
      continue;
    }
    pts.push(t);
  }
  let n = 0;
  let k = 0;
  return pts.map((start, i) => ({ start, end: pts[i + 1] ?? D, variant: starts.has(start) ? POSTER_SETS + (k++ % 2) : n++ % POSTER_SETS }));
}

/**
 * Poster's sounds: a page turning as each new poster comes in; a hit under the first headline, and a soft thump under a
 * headline that comes in without a new poster; paper for a strip and for the cards, a rising step as each card lands; a
 * count-up that lands with a stamp; a riser into a full-screen poster and a hit as it lands.
 */
export function posterSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  const full = beats.filter((b) => b.kind === "scene");
  for (const s of scenes.slice(1)) {
    if (!full.some((b) => Math.abs(b.start - s.start) < 0.3)) ev.push({ t: s.start, kind: "page", intensity: "soft", gain: 0.6, priority: 2, why: "a new poster" });
  }
  let first = true;
  for (const b of beats) {
    switch (b.kind) {
      case "big":
        if (first) ev.push({ t: b.start + 0.1, kind: "impact", intensity: "soft", priority: 3, why: `headline ${b.text}` });
        else if (!ev.some((e) => e.kind === "page" && Math.abs(e.t - b.start) < 0.3)) ev.push({ t: b.start + 0.1, kind: "thump", intensity: "soft", gain: 0.7, priority: 2, why: `headline ${b.text}` });
        first = false;
        break;
      case "chip":
        ev.push({ t: b.start, kind: "paper", intensity: "medium", why: `strip: ${b.text}` });
        break;
      case "number":
        ev.push({ t: b.start + 0.1, kind: "countup", span: POSTER_COUNT - 0.1, why: `${b.value} counting up` });
        ev.push({ t: b.start + POSTER_COUNT, kind: "stamp", intensity: "medium", why: `${b.value} lands` });
        break;
      case "list":
        ev.push({ t: b.start, kind: "paper", intensity: "soft", gain: 0.8, why: "cards" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "step", index: i, why: `card ${i + 1}` }));
        break;
      case "scene":
        ev.push({ t: b.start, kind: "riser", span: 0.7, intensity: "soft", priority: 3, why: `full poster: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.06, kind: "impact", intensity: "medium", priority: 3, why: "the poster lands" });
        break;
    }
  }
  return ev.sort((a, b) => a.t - b.t);
}
