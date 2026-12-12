/**
 * Glass: a neon ribbon twisting behind the person (a loop per section over a still glow), a big italic serif word behind
 * the head on the key lines with its lead-in words over it; small frosted captions with the strong last word big in
 * italic serif; in front, frosted cards, numbered card stacks, a checklist, a search bar typing, a toggle flipping, a
 * cursor clicking a button, a count-up, a chart and a crowd; and full-screen scenes of dark glass coming into focus. The
 * drawings are in glass-page.ts.
 */
import { guessIcon } from "../icons";
import type { SfxEvent } from "../sfx";
import type { EDL, Graphic } from "../types";
import {
  BEAT_TAIL,
  CHART_DRAW,
  CROWD_LIGHT,
  NUMBERED,
  SCENE_FROM,
  bare,
  chartValue,
  clean,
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
  wordsOf,
  type Beat,
  type Scene,
  type Slot,
} from "../design";
import { heroWord, landAt, markWord, strongKey, typedWords, underScene } from "./pulse";

type Raw = Omit<Beat, "id" | "scene" | "variant" | "tone"> & { tone?: number };

/**
 * How Glass draws a graphic. word: the big italic word behind the head; card: a frosted card; chip: a small glass pill;
 * count: a frosted card counting up; stack: numbered cards stacking up as they're said; steps: a checklist ticking;
 * and search, chart, crowd, toggle, click, scene.
 */
export type GlassWay = "word" | "card" | "chip" | "search" | "count" | "chart" | "stack" | "steps" | "crowd" | "toggle" | "click" | "scene";

/**
 * The variant asked for, when the graphic has what it needs (a stack or steps two items, a chart a number); else its
 * type's way: a hook or an emphasis is the big italic word, a callout a frosted card, a number a count-up, a list the
 * numbered card stack, a cta the end scene.
 */
export function glassWay(g: Graphic): GlassWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene" || v === "chip" || v === "crowd" || v === "search" || v === "toggle" || v === "click") return v;
  if ((v === "stack" || v === "steps") && stepItems(g).length >= 2) return v;
  if (v === "chart" && chartValue(g)) return "chart";
  switch (g.type) {
    case "hook":
    case "emphasis":
      return "word";
    case "callout":
      return "card";
    case "number":
      return g.value || chartValue(g) ? "count" : "card";
    case "list":
      return stepItems(g).length >= 2 ? "stack" : "card";
    case "cta":
      return "scene";
  }
  return null;
}

/** A number said in words ("ninety-six", "half"). */
const NUMBER_WORD = /^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|double|triple|twice)(-\w+)?$/i;

/** How often, at most, the look puts a big italic word of its own behind the head (seconds between their starts). */
const GLASS_WORD_EVERY = 4.5;

/** Glass's captions: the rows they sit in (fractions of the height). DESIGN_INFO.glass.sayBand is the same. */
export const GLASS_SAYS = { top: 0.645, bottom: 0.765 };

/**
 * Glass's beats. From the edit's graphics, as glassWay says: the big italic word behind the head, and in front the
 * frosted graphics (one at a time) and full-screen scenes (never in the first 1.5 s). Where the edit marked no word for
 * a while, the look puts one on the strongest word of a phrase, the words said before it in the phrase over it. And from
 * the words said, its captions: a few words at a time in a small glass pill, the strong last word of every other one or
 * so big in italic serif under it. Nothing runs under a scene but the scene.
 */
export function glassBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: Raw, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const wordBeats: Raw[] = [];
  const front: Raw[] = [];
  let side = 0;
  const cardSlot = (): Slot => (["right", "left"] as Slot[])[side++ % 2]!;
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
  const phrases = headlinePhrases(spoken);
  // The words said just before a word in its phrase (two, or three short ones), the small line over it.
  const lead = (p: readonly { text: string }[], k: number) => {
    const w = p.slice(Math.max(0, k - 3), k).map((x) => bare(x.text)).filter(Boolean);
    return (w.join(" ").length > 12 ? w.slice(-2) : w).join(" ");
  };
  const leadIn = (start: number, end: number, word: string): string => {
    const c = clean(word.split(/\s+/)[0] ?? "");
    for (const p of phrases) {
      if (p[p.length - 1]!.end < start - 0.3 || p[0]!.start > end + 0.3) continue;
      const k = p.findIndex((w) => clean(bare(w.text)) === c);
      if (k >= 0) return lead(p, k);
    }
    return "";
  };

  for (const g of edl.graphics ?? []) {
    const way = glassWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    const hold = (min: number) => Math.min(D, Math.max(end, start + min));
    const words = () => tidy(label || stepItems(g).join(" ") || g.value || "");
    switch (way) {
      case "word": {
        const w = g.type === "emphasis" ? markWord(text) : keyWord(label);
        if (w) wordBeats.push({ kind: "big", z: "behind", slot: "behind", text: w, kicker: leadIn(start, end, w), start, end: Math.min(D, Math.max(end, start + 1.4), start + 3) });
        break;
      }
      case "scene": {
        const s = Math.max(SCENE_FROM, start);
        const e = Math.min(D, Math.max(g.end, s + 1.4), s + 3.2);
        if (e - s < 0.8) break;
        const value = g.type === "number" ? chartValue(g) : undefined;
        if (value) front.push({ kind: "scene", z: "front", slot: "chest", text: "", value, kicker: numberLabel(g, value), start: s, end: e });
        else if (g.type === "cta") front.push({ kind: "scene", z: "front", slot: "chest", text: tidy(text), icon: "arrow", items: [{ text: tidy(text), at: s + Math.min(1.1, (e - s) * 0.45) }], start: s, end: e });
        else {
          const p = sceneSplit(label || stepItems(g).join(", "));
          if (p.head) front.push({ kind: "scene", z: "front", slot: "chest", text: p.head, kicker: p.kicker, tail: p.tail, start: s, end: e });
        }
        break;
      }
      case "card": {
        const t = words();
        if (t) front.push({ kind: "card", z: "front", slot: cardSlot(), text: t, icon: iconOf(g), start, end: hold(1.6) });
        break;
      }
      case "chip": {
        const value = g.type === "number" ? (g.value ?? chartValue(g)) : undefined;
        const t = g.type === "number" ? numberLabel(g, value) : label || stepItems(g).join(" · ");
        if (t || value) front.push({ kind: "chip", z: "front", slot: "chest", text: t || value!, ...(t && value ? { value } : {}), icon: iconOf(g), start, end: hold(1.4) });
        break;
      }
      case "search": {
        const t = words();
        if (!t) break;
        const items = typedWords(t, spoken, start, end);
        front.push({ kind: "search", z: "front", slot: "chest", text: t, icon: "search", items, start, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? start) + 1)) });
        break;
      }
      case "count": {
        const value = (g.value ?? chartValue(g))!;
        front.push({ kind: "number", z: "front", slot: "chest", text: numberLabel(g, value), value, icon: iconOf(g), start, end: hold(1.6) });
        break;
      }
      case "chart": {
        const value = chartValue(g)!;
        front.push({ kind: "chart", z: "front", slot: "chest", text: numberLabel(g, value), value, start, end: hold(2) });
        break;
      }
      case "stack":
      case "steps": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        front.push({ kind: way, z: "front", slot: "chest", text: g.type === "list" ? text : "", items, start, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2)) });
        break;
      }
      case "crowd":
        front.push({ kind: "crowd", z: "front", slot: "chest", text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value } : {}), start, end: hold(1.8) });
        break;
      case "toggle": {
        const t = words();
        if (!t) break;
        const e = hold(1.6);
        front.push({ kind: "toggle", z: "front", slot: "chest", text: t, items: [{ text: t, at: landAt(g, spoken, start, e, 0.6) }], start, end: e });
        break;
      }
      case "click": {
        const t = words();
        if (!t) break;
        const e = hold(1.8);
        front.push({ kind: "click", z: "front", slot: "chest", text: t, icon: "arrow", items: [{ text: t, at: landAt(g, spoken, start, e, 1.45, 0.9) }], start, end: e });
        break;
      }
    }
  }

  const fronts = sequence(front.map(asBeat));
  const scenes = fronts.filter((b) => b.kind === "scene");
  // Nothing behind the person while a scene is up: a word said before it ends as it comes; one said as it comes or
  // while it's up comes in once it's gone, when enough of it is left.
  const clear = (b: Raw): Raw | null => {
    const s = scenes.find((x) => b.start < x.end + BEAT_TAIL && b.end > x.start);
    if (!s) return b;
    if (b.start >= s.start - 0.3) return b.end - (s.end + BEAT_TAIL) >= 0.8 && !underScene(scenes, s.end + BEAT_TAIL, b.end) ? { ...b, start: s.end + BEAT_TAIL } : null;
    return { ...b, end: s.start - 0.02 };
  };
  const marked = wordBeats.map(clear).filter((b): b is Raw => Boolean(b) && b!.end - b!.start >= 0.8);
  // Where the edit marked no word for a while, the strongest word of a phrase (a short one only if it's a number); not a
  // word a graphic in front already shows then (or one like it: "finish" by "finished"), nor a number while one counts
  // in front, nor a word shown behind in the last 12 s.
  const picks: Raw[] = [];
  const termsOf = (t: string) => wordsOf(t).map((w) => clean(w)).filter((w) => w.length >= 3 || /\d/.test(w)).map((w) => (w.length >= 5 ? w.slice(0, 5) : w));
  for (const [i, p] of phrases.entries()) {
    const a = p[0]!.start;
    const e = p[p.length - 1]!.end;
    const shown = [...marked, ...picks];
    if (shown.some((b) => Math.abs(b.start - a) < GLASS_WORD_EVERY)) continue;
    const recent = new Set(shown.filter((b) => b.start < a && b.start > a - 12).flatMap((b) => termsOf(b.text)));
    const over = fronts.filter((f) => f.start < e && f.end > a);
    const inFront = new Set(over.flatMap((f) => [f.text, ...(f.items ?? []).map((i) => i.text)]).flatMap(termsOf));
    const before = shown.filter((b) => b.start < a).sort((x, y) => y.start - x.start)[0];
    const last = before ? (termsOf(before.text).sort((x, y) => y.length - x.length)[0] ?? "") : "";
    const hints = new Set([...phraseHints(edl, a, e)].filter((h) => /\d/.test(h) || (h.length >= 3 && !isStop(h))));
    const k = strongKey(p, hints, last);
    const g = heroWord(p, k, phrases[i + 1]?.[0]);
    const c = clean(g.text);
    if (c.length < 5 && !/\d/.test(c)) continue;
    if (termsOf(g.text).some((w) => recent.has(w) || inFront.has(w))) continue;
    if (over.some((f) => f.value) && (/\d/.test(c) || NUMBER_WORD.test(bare(p[k]!.text)))) continue;
    const kicker = lead(p, g.from);
    const b = clear({ kind: "big", z: "behind", slot: "behind", text: g.text, kicker, start: Math.max(0, a - 0.08), end: Math.min(D, Math.max(e + 0.45, a + 1.4), a + 2.8) });
    if (!b || b.end - b.start < 0.8) continue;
    picks.push(b);
  }
  const behind = sequence([...marked, ...picks].map(asBeat)).map((b, i) => ({ ...b, tone: i }));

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
      const s = scenes.find((x) => a < x.end + BEAT_TAIL && e > x.start);
      if (s) {
        if (a < s.start) e = Math.min(e, s.start - 0.04);
        else a = s.end + BEAT_TAIL;
      }
      if (e - a < 0.3 || underScene(scenes, a, e)) return;
      // The strong last word big in italic serif, on every other caption or so (always when it's long or the edit
      // marked it), on a caption up long enough to read it; never a word on screen then: the big word behind the
      // head's, or one a card, chip or count in front shows.
      const lw = bare(lastWord.text);
      const lc = clean(lw);
      const strong = (lc.length >= 4 && !isStop(lw)) || (/\d/.test(lc) && lc.length >= 2);
      const hinted = phraseHints(edl, first.start, lastWord.end).has(lc);
      const shows = (b: Beat) => wordsOf([b.text, b.value ?? "", ...(b.items ?? []).map((x) => x.text)].join(" "));
      const shown = [...behind, ...fronts].some((b) => b.start < lastWord.end && b.end > lastWord.start && shows(b).some((w) => clean(w) === lc));
      const key = strong && !shown && e - a >= 0.6 && (lc.length >= 7 || hinted || !accented);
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
 * Glass's sound: a soft whoosh as the italic word rises and a shimmer as it settles, a glassy swoosh for each card, a
 * pop for a pill, typing under the search bar, a count-up that lands, a step on each stacked card and a tick on each
 * checklist row, a click on each toggle and button (a chime after), a whoosh and a shimmer into each scene, and a soft
 * whoosh on a section change with nothing else on it.
 */
export function glassSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const b of beats) {
    switch (b.kind) {
      case "big":
        ev.push({ t: b.start, kind: "whoosh", intensity: "soft", gain: 0.6, why: `italic word ${b.text}` });
        ev.push({ t: b.start + 0.35, kind: "shine", intensity: "soft", gain: 0.55, priority: 1, why: `${b.text} settles` });
        break;
      case "card":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", why: "frosted card" });
        break;
      case "chip":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "glass pill" });
        break;
      case "search": {
        const items = b.items ?? [];
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "search bar" });
        ev.push({ t: items[0]?.at ?? b.start + 0.25, kind: "typing", span: Math.max(0.4, (items[items.length - 1]?.at ?? b.start) + 0.3 - (items[0]?.at ?? b.start)), why: "typing the words" });
        break;
      }
      case "number":
        ev.push({ t: b.start + 0.08, kind: "countup", span: 0.7, why: "count-up" });
        ev.push({ t: b.start + 0.8, kind: "number-land", why: "the number lands" });
        break;
      case "chart":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.8, why: "chart" });
        ev.push({ t: b.start + 0.25, kind: "countup", span: CHART_DRAW - 0.25, why: "the line climbs" });
        ev.push({ t: b.start + CHART_DRAW, kind: "number-land", why: "the value lands" });
        break;
      case "stack":
        ev.push({ t: b.start, kind: "swipe", intensity: "soft", why: "card stack" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "step", index: i, why: `card ${i + 1}` }));
        break;
      case "steps":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", why: "checklist" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "check", index: i, why: `ticks ${i + 1}` }));
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + CROWD_LIGHT, kind: "shine", intensity: "soft", gain: 0.7, why: "one of them lights up" });
        break;
      case "toggle": {
        const at = b.items?.[0]?.at ?? b.start + 0.6;
        ev.push({ t: b.start, kind: "pop", intensity: "soft", gain: 0.8, why: "toggle" });
        ev.push({ t: at, kind: "click", intensity: "medium", why: "the toggle flips" });
        ev.push({ t: at + 0.12, kind: "chime", intensity: "soft", gain: 0.5, priority: 1, why: "on" });
        break;
      }
      case "click": {
        const at = b.items?.[0]?.at ?? b.start + 0.9;
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.7, why: "button" });
        ev.push({ t: at, kind: "click", intensity: "medium", why: "the cursor clicks" });
        ev.push({ t: at + 0.1, kind: "ding", intensity: "soft", gain: 0.5, priority: 1, why: "clicked" });
        break;
      }
      case "scene":
        ev.push({ t: b.start, kind: "whoosh", intensity: "medium", priority: 3, why: `scene: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.32, kind: "shine", intensity: "soft", gain: 0.8, priority: 3, why: "scene comes into focus" });
        if (b.icon && b.items?.[0]) ev.push({ t: b.items[0].at, kind: "click", intensity: "medium", why: "the cursor clicks" });
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
