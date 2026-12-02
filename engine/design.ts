import type { HeadBox } from "./segment";
import type { SfxEvent } from "./sfx";
import { DESIGNS } from "./types";
import type { CaptionStyleId, EDL, Graphic, Word } from "./types";

export { designPage } from "./design-page";

/**
 * Depth word: giant words behind the person's head, one on every key phrase, like a magazine cover. The person is cut
 * out of the frame by the matte (engine/segment.ts) only while a word is behind them, and the words are our own HTML +
 * CSS drawn by Chrome (engine/design-page.ts). The fill changes with each section, so the look keeps moving.
 *
 * The planner puts a beat on every key phrase (edl.graphics: hook, labels, numbers, lists, emphasis words); each one
 * becomes the giant word that carries it.
 */

export { DESIGNS };
export type Design = (typeof DESIGNS)[number];

export interface DesignInfo {
  label: string;
  blurb: string;
  caption: CaptionStyleId;
  /** Where the person must be cut out: only while a word is behind them. */
  matte: "moments";
  /** Graphics the look draws (or leaves out, like the progress bar); the rest stay in the caption layer. */
  handles: Graphic["type"][];
  /** Fills the look cycles through, one per section. */
  variants: number;
}

const ALL: Graphic["type"][] = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"];

export const DESIGN_INFO: Record<Design, DesignInfo> = {
  depth: { label: "Depth word", blurb: "Giant words behind your head on every key phrase", caption: "bold", matte: "moments", handles: ALL, variants: 4 },
};

export function isDesign(v: unknown): v is Design {
  return typeof v === "string" && v in DESIGN_INFO;
}

export interface Beat {
  id: number;
  kind: "big";
  z: "behind";
  text: string;
  start: number;
  end: number;
  scene: number;
}

export interface Scene {
  start: number;
  end: number;
  variant: number;
}

export interface DesignData {
  look: Design;
  W: number;
  H: number;
  duration: number;
  head: HeadBox;
  beats: Beat[];
  scenes: Scene[];
}

const STOP = new Set(
  (
    "the a an and or but to of in on for with my your i you we is are was this that it how what why when do did be so just at by from all get got me our its it's not no " +
    "everything something nothing anything everyone someone always never really actually very much many more most thing things way ways " +
    "changes change makes make made gets goes going will can could would should about into over than then there here"
  ).split(" "),
);
const words = (t: string) =>
  t
    .replace(/[^\p{L}\p{N}'’$%₹€£\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/** The one word of a phrase worth making giant: the whole phrase if it's short, else its longest meaningful word. */
export function keyWord(text: string): string {
  const w = words(text.toUpperCase());
  if (!w.length) return "";
  if (w.length <= 2 && w.join(" ").length <= 12) return w.join(" ");
  const meaningful = w.filter((x) => !STOP.has(x.toLowerCase()) && !/^\d+$/.test(x));
  return (meaningful.length ? meaningful : w).reduce((a, b) => (b.length > a.length ? b : a));
}

const NUMBERED = /^\s*(#?\d+|tip\s*\d+|step\s*\d+|no\.?\s*\d+|number\s+\w+)\s*[·.:)\-–]\s*/i;
const clean = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** When each list item is said: the first spoken word matching the item's first meaningful word, else evenly spread. */
function itemTimes(g: Graphic, spoken: Word[]): Array<{ text: string; at: number }> {
  const items = (g.items ?? []).filter(Boolean);
  const step = Math.min(0.7, Math.max(0.3, (g.end - g.start - 0.8) / Math.max(1, items.length)));
  let after = g.start + 0.25;
  return items.map((text, i) => {
    const key = words(text).map(clean).find((w) => w.length >= 3 && !STOP.has(w));
    const hit = key ? spoken.find((w) => w.start >= after - 0.05 && w.start <= g.end + 0.5 && clean(w.text).startsWith(key.slice(0, 5))) : undefined;
    const at = hit ? hit.start : Math.max(after, g.start + 0.35 + i * step);
    after = at + 0.28;
    return { text, at };
  });
}

/** One word on screen at a time: each ends just before the next begins (the later one goes if it comes within 0.9 s). */
function sequence(beats: Beat[]): Beat[] {
  const out: Beat[] = [];
  for (const b of [...beats].sort((a, c) => a.start - c.start)) {
    const prev = out[out.length - 1];
    if (prev && b.start < prev.end + 0.06) {
      if (b.start - prev.start < 0.9) continue;
      prev.end = b.start - 0.06;
    }
    out.push({ ...b });
  }
  return out.filter((b) => b.end - b.start >= 0.6);
}

/** Every giant word, from the edit's graphics: one per hook, label, emphasis and end card, the value of each number, and each list item as it's said. */
export function designBeats(edl: EDL): Beat[] {
  const spoken: Word[] = edl.words ?? [];
  const D = edl.duration;
  const raw: Beat[] = [];
  const add = (text: string, start: number, end: number) => {
    if (text) raw.push({ id: 0, kind: "big", z: "behind", text, start, end, scene: 0 });
  };
  // A list whose points then get their own numbered labels says everything twice: the numbered labels win.
  const numberedAt = (edl.graphics ?? []).filter((g) => g.type === "callout" && NUMBERED.test(g.text ?? "")).map((g) => g.start);
  const hookTexts = new Set((edl.graphics ?? []).filter((g) => g.type === "hook").map((g) => clean(g.text ?? "")));
  const echoed = (g: Graphic) =>
    (g.type === "list" && numberedAt.filter((t) => t >= g.start - 0.5 && t <= g.start + 15).length >= 2) || (g.type === "callout" && hookTexts.has(clean(g.text ?? "")));

  for (const g of edl.graphics ?? []) {
    if (g.type === "progress" || echoed(g)) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = g.type === "callout" ? text.replace(NUMBERED, "") : text;
    if (g.type === "hook" || g.type === "callout" || g.type === "emphasis" || g.type === "cta") {
      add(g.type === "emphasis" ? text.toUpperCase() : keyWord(label), start, Math.max(end, start + 1.3));
    } else if (g.type === "number" && g.value) {
      add(g.value.toUpperCase(), start, end);
    } else if (g.type === "list") {
      const items = itemTimes(g, spoken);
      items.forEach((it, i) => add(keyWord(it.text), it.at, items[i + 1]?.at ?? end));
    }
  }
  return sequence(raw).map((b, id) => ({ ...b, id }));
}

/**
 * Sections: long stretches are split at a sentence start so the fill never stays the same for more than ~9 s. Each
 * section takes the next fill.
 */
export function designScenes(spoken: Word[], duration: number): Scene[] {
  // Sentence starts (after a pause or end punctuation): where a long section can be split.
  const starts = spoken.filter((w, i) => i > 0 && (/[.!?]$/.test(spoken[i - 1]!.text) || w.start - spoken[i - 1]!.end > 0.45)).map((w) => w.start);
  const pts = [0];
  let t = 0;
  while (duration - t > 9.5) {
    const want = t + Math.min(7, (duration - t) / 2);
    const near = starts.filter((s) => s > t + 3.5 && s < duration - 3.5).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
    const at = near ?? want;
    if (duration - at < 3.5) break;
    pts.push(at);
    t = at;
  }
  const n = DESIGN_INFO.depth.variants;
  return pts.map((start, i) => ({ start, end: pts[i + 1] ?? duration, variant: i % n }));
}

export function sceneAt(scenes: Scene[], t: number): number {
  let k = 0;
  scenes.forEach((s, i) => {
    if (t >= s.start - 0.01) k = i;
  });
  return k;
}

export function designData(edl: EDL, look: Design, head: HeadBox | null): DesignData {
  const scenes = designScenes(edl.words ?? [], edl.duration);
  const beats = designBeats(edl).map((b) => ({ ...b, scene: sceneAt(scenes, b.start) }));
  return { look, W: edl.width, H: edl.height, duration: edl.duration, head: head ?? { x: 0.5, y: 0.3, w: 0.3 }, beats, scenes };
}

/** Where the person needs cutting out (seconds): while a word is behind them, gaps under a second merged. */
export function matteRanges(beats: Beat[]): Array<[number, number]> {
  const r: Array<[number, number]> = [];
  for (const b of beats) {
    const a = Math.max(0, b.start - 0.05);
    const e = b.end + 0.4;
    const last = r[r.length - 1];
    if (last && a - last[1] < 1) last[1] = Math.max(last[1], e);
    else r.push([a, e]);
  }
  return r;
}

/**
 * Sound for every word, landing as it appears: a deep hit under each giant word and a soft whoosh on a section change
 * with nothing else on it.
 */
export function designSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = beats.map((b) => ({ t: b.start, kind: "impact", intensity: "medium", why: `giant word ${b.text}` }));
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
