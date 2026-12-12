/**
 * Pulse: a glowing blue word repeated as a marquee behind the head on every phrase, stepping along with each word said
 * and flaring on the phrase's hero word; captions on every word, the key word boxed in blue italic serif; in front, a
 * small live pill top left, a search bar typing, a glowing counter, a pulse-trace chart, numbered rows, a crowd, a toggle,
 * a button clicked; and full-screen night scenes, all coming in with a blur-zoom. The drawings are in pulse-page.ts.
 */
import { guessIcon } from "../icons";
import type { SfxEvent } from "../sfx";
import type { EDL, Graphic, Word } from "../types";
import {
  BEAT_TAIL,
  CHART_DRAW,
  CROWD_LIGHT,
  NUMBERED,
  SCENE_FROM,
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
  wordsOf,
  type Beat,
  type Scene,
} from "../design";

type Raw = Omit<Beat, "id" | "scene" | "variant" | "tone"> & { tone?: number };

/**
 * How Pulse draws a graphic. word: the phrase's marquee word (a hook or an emphasis picks it); chip: the small live pill
 * top left; count: a glowing counter; chart: a pulse trace climbing to the value; stack: numbered rows lighting up as
 * they're said; and search, crowd, toggle, click, scene.
 */
export type PulseWay = "word" | "chip" | "search" | "count" | "chart" | "stack" | "crowd" | "toggle" | "click" | "scene";

/**
 * The variant asked for, when the graphic has what it needs (a stack two items, a chart a number); else its type's way:
 * a hook or an emphasis picks the marquee word, a callout is the live pill, a number a counter, a list numbered rows, a
 * cta the end scene.
 */
export function pulseWay(g: Graphic): PulseWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene" || v === "chip" || v === "crowd" || v === "search" || v === "toggle" || v === "click") return v;
  if ((v === "stack" || v === "steps") && stepItems(g).length >= 2) return "stack";
  if (v === "chart" && chartValue(g)) return "chart";
  switch (g.type) {
    case "hook":
    case "emphasis":
      return "word";
    case "callout":
      return "chip";
    case "number":
      return g.value || chartValue(g) ? "count" : "chip";
    case "list":
      return stepItems(g).length >= 2 ? "stack" : "chip";
    case "cta":
      return "scene";
  }
  return null;
}

/**
 * When a graphic's moment lands (a toggle flips, a button is clicked): as its key word is said (the label's longest word
 * that isn't a common one, said while it's up), else `fallback` seconds in; never sooner than `lead` seconds in (a
 * cursor needs time to glide over), nor in its last 0.3 s.
 */
export function landAt(g: Graphic, spoken: readonly Word[], start: number, end: number, fallback: number, lead = 0.35): number {
  const label = (g.text ?? "").replace(NUMBERED, "");
  const strong = wordsOf(label).map((w) => clean(w)).filter((w) => w.length >= 3 && !isStop(w));
  const key = strong.sort((a, b) => b.length - a.length)[0] ?? clean(keyWord(label));
  const hit = key.length >= 3 ? spoken.find((w) => w.start >= start - 0.1 && w.start <= end && clean(bare(w.text)).startsWith(key.slice(0, 5))) : undefined;
  return Math.min(end - 0.3, Math.max(start + lead, hit ? hit.start + 0.08 : start + fallback));
}

/** A search's words, each typed as it's said (spoken in order inside the graphic), else at an even pace. */
export function typedWords(text: string, spoken: readonly Word[], start: number, end: number): Array<{ text: string; at: number }> {
  const ws = text.split(/\s+/).filter(Boolean);
  let after = start - 0.15;
  let at = start + 0.25;
  return ws.map((w) => {
    const c = clean(w);
    const hit = c ? spoken.find((s) => s.start >= after && s.start <= end + 0.3 && clean(bare(s.text)) === c) : undefined;
    const t = hit ? Math.max(at, hit.start) : at;
    after = (hit?.end ?? t) - 0.05;
    at = t + Math.max(0.12, w.length * 0.045);
    return { text: w, at: Math.round(t * 1000) / 1000 };
  });
}

/** A marked word as shown big: the words themselves when short (two words, 14 letters), else the key word. */
export const markWord = (t: string) => {
  const up = tidy(t).toUpperCase();
  return up.split(/\s+/).length <= 2 && up.length <= 14 ? up : keyWord(t);
};

/** Words a bare number is said with that make it read ("30 DAYS", "2 HOURS"): shown with it. */
const UNITS = /^(seconds?|minutes?|hours?|days?|weeks?|months?|years?|times|people|steps?|percent|reps?|pages?|books?|calls?|clients?|customers?|users?|followers?|views?|dollars?|bucks|pounds?|kilos?|miles?|kg|km|lbs?)$/i;

/**
 * A phrase's hero word at k as shown: giantAt's, with the unit after a bare number ("30 DAYS"), even when the unit
 * starts the next phrase (`after`, its first word).
 */
export function heroWord(p: readonly Word[], k: number, after?: Word): { text: string; from: number; to: number } {
  const g = giantAt(p, k);
  const next = p[g.to + 1] ?? (g.to === p.length - 1 ? after : undefined);
  if (/^\d[\d.,]*$/.test(g.text) && next && UNITS.test(bare(next.text)) && !/[.!?;:,]$/.test(p[g.to]!.text.trim())) {
    return { text: `${g.text} ${bare(next.text).toUpperCase()}`, from: g.from, to: p[g.to + 1] ? g.to + 1 : g.to };
  }
  return g;
}

/** Whether a and e run into a full-screen scene, or the moment after it while it goes. */
export const underScene = (scenes: readonly Beat[], a: number, e: number) => scenes.some((x) => a < x.end + BEAT_TAIL && e > x.start);

/** Words the shared stop list lets through that are too weak to stand for a phrase ("CANNOT", "MAYBE"). */
const WEAK = new Set("cannot maybe instead already usually probably basically literally honestly definitely stuff kinda sorta gonna wanna another other these those their them they being doing having getting".split(" "));

/** phraseKey, a weak word scored as a common one. */
export function strongKey(p: readonly Word[], hints: Set<string>, last: string): number {
  return phraseKey(p.map((w) => (WEAK.has(clean(bare(w.text))) ? { ...w, text: "the" } : w)), hints, last);
}

/**
 * Each phrase's hero word, and the index of the word said for it (-1: none). A mark (a hook's or an emphasis's word)
 * goes to the phrase that says it, else the phrase it covers most, one mark a phrase; the other phrases take their
 * strongest word (phraseKey), with the edit's marked words as hints (the meaningful ones: a list's "the" isn't a hint),
 * never the word the phrase before showed.
 */
export function phraseHeroes(edl: EDL, phrases: Word[][], marks: Array<{ text: string; start: number; end: number }>): Array<{ text: string; at: number }> {
  const span = (p: Word[]) => [p[0]!.start, p[p.length - 1]!.end] as const;
  const says = (p: Word[], text: string) => p.findIndex((w) => wordsOf(text).some((m) => clean(m) && clean(m) === clean(bare(w.text))));
  const markOf = new Map<number, string>();
  for (const m of marks) {
    let best = -1;
    let most = 0.05;
    phrases.forEach((p, i) => {
      if (markOf.has(i)) return;
      const [a, e] = span(p);
      const o = Math.min(e, m.end + 0.3) - Math.max(a, m.start - 0.3);
      const v = o > 0.05 && says(p, m.text) >= 0 ? o + 100 : o;
      if (v > most) {
        most = v;
        best = i;
      }
    });
    if (best >= 0) markOf.set(best, m.text);
  }
  let last = "";
  return phrases.map((p, i) => {
    const [a, e] = span(p);
    const after = phrases[i + 1]?.[0];
    const marked = markOf.get(i);
    const hints = new Set([...phraseHints(edl, a, e)].filter((h) => /\d/.test(h) || (h.length >= 3 && !isStop(h))));
    // A word marked for another phrase isn't this one's.
    for (const [j, t] of markOf) if (j !== i) for (const w of wordsOf(t)) hints.delete(clean(w));
    const k = strongKey(p, hints, last);
    const text = marked ?? heroWord(p, k, after).text;
    last = clean(text.split(/\s+/)[0]!);
    return { text, at: marked ? says(p, marked) : k };
  });
}

/**
 * Pulse's beats. Behind the head, the marquee: one word per phrase (headlinePhrases), the one a hook or emphasis marks
 * while it's said, else the phrase's strongest; on until just before the next phrase, stepping with each word said
 * (its items) and flaring on the hero word (the item marked key). In front, the graphics as pulseWay says (one at a
 * time), and the captions: a few words at a time, the strongest boxed in blue (the hero word, one the edit marked or a
 * long one), on every other caption or so. Nothing runs under a full-screen scene but the scene.
 */
export function pulseBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: Raw, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const marks: Array<{ text: string; start: number; end: number }> = [];
  const front: Raw[] = [];
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);

  for (const g of edl.graphics ?? []) {
    const way = pulseWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    const hold = (min: number) => Math.min(D, Math.max(end, start + min));
    switch (way) {
      case "word": {
        const w = g.type === "emphasis" ? markWord(text) : keyWord(label);
        if (w) marks.push({ text: w, start, end });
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
      case "chip": {
        const value = g.type === "number" ? (g.value ?? chartValue(g)) : undefined;
        const t = g.type === "number" ? numberLabel(g, value) : label || stepItems(g).join(" · ");
        if (t || value) front.push({ kind: "chip", z: "front", slot: "top", text: t || value!, ...(t && value ? { value } : {}), icon: iconOf(g), start, end: hold(1.6) });
        break;
      }
      case "search": {
        const t = tidy(label || stepItems(g).join(" ") || g.value || "");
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
      case "stack": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        front.push({ kind: "stack", z: "front", slot: "chest", text: g.type === "list" ? text : "", items, start, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2)) });
        break;
      }
      case "crowd":
        front.push({ kind: "crowd", z: "front", slot: "chest", text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value } : {}), start, end: hold(1.8) });
        break;
      case "toggle": {
        const t = tidy(label || stepItems(g).join(" ") || g.value || "");
        if (!t) break;
        const e = hold(1.6);
        front.push({ kind: "toggle", z: "front", slot: "chest", text: t, items: [{ text: t, at: landAt(g, spoken, start, e, 0.6) }], start, end: e });
        break;
      }
      case "click": {
        const t = tidy(label || stepItems(g).join(" ") || g.value || "");
        if (!t) break;
        const e = hold(1.8);
        front.push({ kind: "click", z: "front", slot: "chest", text: t, icon: "arrow", items: [{ text: t, at: landAt(g, spoken, start, e, 1.45, 0.9) }], start, end: e });
        break;
      }
    }
  }

  const fronts = sequence(front.map(asBeat));
  const scenes = fronts.filter((b) => b.kind === "scene");
  // A scene covers the whole picture, its exit included: a beat that would run under one is cut short before it (and
  // dropped when that leaves too little), and none starts under it.
  const clear = (b: Raw): Raw | null => {
    const s = scenes.find((x) => b.start < x.end + BEAT_TAIL && b.end > x.start);
    if (!s) return b;
    if (b.start >= s.start - 0.3) return null;
    return { ...b, end: s.start - 0.02 };
  };

  // The marquee: a word on every phrase.
  const phrases = headlinePhrases(spoken);
  const overlap = (a: number, b: number, m: { start: number; end: number }) => Math.min(b, m.end) - Math.max(a, m.start);
  const heroes = phraseHeroes(edl, phrases, marks);
  const marquee: Raw[] = [];
  phrases.forEach((p, i) => {
    const a = p[0]!.start;
    const e = p[p.length - 1]!.end;
    const { text, at: heroAt } = heroes[i]!;
    if (!clean(text)) return;
    // The hero word flares the marquee as it's said.
    const items = p.flatMap((w, j) => (bare(w.text) ? [{ text: bare(w.text), at: w.start, ...(j === heroAt ? { key: true } : {}) }] : []));
    const next = phrases[i + 1];
    const start = Math.max(0, a - 0.08);
    const end = Math.min(D, Math.max(e + 0.25, Math.min(e + 0.7, next ? next[0]!.start - 0.14 : Infinity)));
    // A phrase said as a scene goes comes in once it's gone, when enough of it is left before the next phrase's word.
    const s = scenes.find((x) => start < x.end + BEAT_TAIL && end > x.start && start >= x.start - 0.3);
    const until = next ? Math.min(end, next[0]!.start - 0.14) : end;
    const b = s ? { kind: "big" as const, z: "behind" as const, slot: "behind" as const, text, items, start: s.end + BEAT_TAIL, end: until } : clear({ kind: "big", z: "behind", slot: "behind", text, items, start, end });
    if (b && b.end - b.start >= 0.6 && !underScene(scenes, b.start, b.end)) marquee.push(b);
  });
  // A mark said over no phrase (music, a pause) gets a marquee of its own.
  for (const m of marks) {
    if (phrases.some((p) => overlap(p[0]!.start, p[p.length - 1]!.end, m) > 0.05)) continue;
    const b = clear({ kind: "big", z: "behind", slot: "behind", text: m.text, items: [], start: m.start, end: Math.min(D, Math.max(m.end, m.start + 1.4)) });
    if (b && b.end - b.start >= 0.8) marquee.push(b);
  }
  const behind = sequence(marquee.map(asBeat)).map((b, i) => ({ ...b, tone: i }));

  // Its captions follow the caption switch (off when the footage has its own burned in), and give way to a translation.
  const says: Beat[] = [];
  if (spoken.length && edl.captions?.enabled !== false && !edl.captions?.language) {
    const chunks = sayChunks(spoken);
    let boxed = false;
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
      // The box goes on the caption's strongest word: the marquee's hero word as it's said, a word the edit marked, or
      // a long word; on every other caption at most (always for a marked one).
      const hints = phraseHints(edl, first.start, lastWord.end);
      let pick = -1;
      let top = -Infinity;
      let hero = false;
      let hinted = false;
      c.forEach((w, j) => {
        const b = bare(w.text);
        const cl = clean(b);
        if (!cl || isStop(b) || (cl.length < 4 && !/\d/.test(cl))) return;
        const h = behind.some((x) => x.start <= w.start && x.end >= w.start && clean(x.text.split(/\s+/)[0]!) === clean(giantAt(c, j).text));
        let v = Math.min(10, cl.length) + j * 0.5 + (/\d/.test(cl) ? 4 : 0);
        if (hints.has(cl)) v += 20;
        if (h) v += 30;
        if (v >= top) {
          top = v;
          pick = j;
          hero = h;
          hinted = hints.has(cl);
        }
      });
      const pc = pick >= 0 ? clean(bare(c[pick]!.text)) : "";
      const key = pick >= 0 && (hinted || (!boxed && (hero || pc.length >= 8 || /\d/.test(pc))));
      boxed = key;
      const items = c.flatMap((w, j) => {
        const t = bare(w.text);
        return t ? [{ text: t, at: w.start, ...(key && j === pick ? { key: true } : {}) }] : [];
      });
      says.push({ kind: "say", z: "front", slot: "chest", text: items.map((x) => x.text).join(" "), items, start: a, end: e, id: 0, scene: 0, variant: 0, tone: says.length });
    });
  }
  return [...behind, ...fronts, ...says].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Pulse's sound: a soft zoom as each marquee word blurs in (a low hit under the first of each section), typing under the
 * pill and the search bar, a count-up that lands with the counter and the chart, a step on each row, a click on each
 * toggle and button, a whoosh and a hit into each scene, and a soft whoosh on a section change with nothing else on it.
 */
export function pulseSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const b of beats) {
    switch (b.kind) {
      case "big": {
        const first = !beats.some((o) => o.kind === "big" && o.scene === b.scene && o.start < b.start - 1e-6);
        ev.push({ t: b.start, kind: "zoom-in", intensity: "soft", gain: first ? 0.8 : 0.4, priority: first ? 2 : 1, why: `marquee ${b.text}` });
        if (first) ev.push({ t: b.start + 0.08, kind: "bass-drop", intensity: "soft", priority: 3, why: `new section: ${b.text}` });
        break;
      }
      case "chip":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "live pill" });
        ev.push({ t: b.start + 0.2, kind: "typing", span: Math.min(1, 0.04 * b.text.length), intensity: "soft", gain: 0.6, priority: 1, why: "pill types" });
        break;
      case "search": {
        const items = b.items ?? [];
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "search bar" });
        ev.push({ t: items[0]?.at ?? b.start + 0.25, kind: "typing", span: Math.max(0.4, (items[items.length - 1]?.at ?? b.start) + 0.3 - (items[0]?.at ?? b.start)), why: "typing the words" });
        break;
      }
      case "number":
        ev.push({ t: b.start + 0.08, kind: "countup", span: 0.7, why: "counter" });
        ev.push({ t: b.start + 0.8, kind: "number-land", why: "the number lands" });
        break;
      case "chart":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.8, why: "pulse chart" });
        ev.push({ t: b.start + 0.25, kind: "countup", span: CHART_DRAW - 0.25, why: "the trace climbs" });
        ev.push({ t: b.start + CHART_DRAW, kind: "number-land", why: "the value lands" });
        break;
      case "stack":
        ev.push({ t: b.start, kind: "swipe", intensity: "soft", why: "numbered rows" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "step", index: i, why: `row ${i + 1}` }));
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + CROWD_LIGHT, kind: "shine", intensity: "soft", gain: 0.7, why: "one of them lights up" });
        break;
      case "toggle":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", gain: 0.8, why: "toggle" });
        ev.push({ t: b.items?.[0]?.at ?? b.start + 0.6, kind: "click", intensity: "medium", why: "the toggle flips" });
        break;
      case "click":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.7, why: "button" });
        ev.push({ t: b.items?.[0]?.at ?? b.start + 0.9, kind: "click", intensity: "medium", why: "the cursor clicks" });
        break;
      case "scene":
        ev.push({ t: b.start, kind: "whoosh", intensity: "medium", priority: 3, why: `scene: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.28, kind: "impact", intensity: "soft", gain: 0.8, priority: 3, why: "scene lands" });
        if (b.icon && b.items?.[0]) ev.push({ t: b.items[0].at, kind: "click", intensity: "medium", why: "the cursor clicks" });
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
