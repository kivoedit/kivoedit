import { ICONS, guessIcon, type IconName } from "./icons";
import type { HeadBox } from "./segment";
import type { SfxEvent } from "./sfx";
import { DESIGNS } from "./types";
import type { CaptionStyleId, EDL, Graphic, Word } from "./types";

/**
 * Designed looks: motion-graphics templates (our own HTML + CSS, drawn by Chrome: engine/design-page.ts) layered
 * around the person, who is cut out of the frame by the matte (engine/segment.ts) so graphics can sit behind them.
 *
 * The planner puts a beat on every key phrase (edl.graphics: hook, labels, numbers, lists, emphasis words); each look
 * turns those beats into its own designs and changes colour with each section, so something new lands every few
 * seconds:
 *
 *  depth      giant words behind the head, one per key phrase, the fill changing with each section
 *  slam       the same giant words slammed in hard, with a hit and a tiny camera jolt
 *  gold       one gold word behind the head per key phrase, with karaoke captions
 *  halo       a glowing ring behind the head that changes colour per section; glass chips, cards, count-ups and lists
 *  studio     a studio set behind the person (one colour per section); gold headings and glass cards
 *  explainer  paper and grid behind the person; marker headings with a highlighter, sticky notes and drawn arrows
 *  ribbon     two scrolling word ribbons cross behind the person; bold slabs slam in
 *  collage    paper cut-outs behind the person, who gets a white sticker outline; ransom-note headings, torn labels
 *             and stamps
 */

export { DESIGNS };
export type Design = (typeof DESIGNS)[number];

export interface DesignInfo {
  label: string;
  blurb: string;
  caption: CaptionStyleId;
  /** Where the person must be cut out: only while a word is behind them, or the whole video. */
  matte: "moments" | "always";
  /** Graphics the look draws (or, like the progress bar, leaves out); the rest stay in the caption layer. */
  handles: Graphic["type"][];
  /** Colour sets the look cycles through, one per section. */
  variants: number;
  /**
   * The editor's live preview can play it: the words sit over the picture there (it has no cut-out), which reads
   * right for words behind the head but not for a new background, so those looks play the last render instead.
   */
  live: boolean;
  /** The giant word's style (the Depth family). */
  word?: "depth" | "slam" | "gold";
  /** A tiny camera jolt as each word lands. */
  jolt?: boolean;
  /** A new background (the person goes over it), one still per section's colour. */
  set?: boolean;
  /** A looping layer behind the person, one per section (the halo ring, the ribbons). */
  loop?: { fps: number; seconds: number };
  /**
   * The loop's soft glow drawn once per section, a still under the loop. Big soft gradients made most of what a loop
   * frame cost to capture and to keep (Halo: 249 ms and 1.5 MB a frame with them, 109 ms and 250 KB without).
   */
  glow?: boolean;
  /** Around the person: a soft shadow on the new background, a white sticker outline. */
  person?: { shadow?: boolean; outline?: boolean };
  /** FFmpeg filters for the footage behind the person (darker and calmer, so the graphics glow). */
  bgGrade?: string;
}

const ALL: Graphic["type"][] = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"];

export const DESIGN_INFO: Record<Design, DesignInfo> = {
  depth: { label: "Depth word", blurb: "Giant words behind your head on every key phrase", caption: "bold", matte: "moments", handles: ALL, variants: 4, live: true, word: "depth" },
  slam: { label: "Slam word", blurb: "Giant words slam in behind your head with a hit and a jolt", caption: "impact", matte: "moments", handles: ALL, variants: 4, live: true, word: "slam", jolt: true },
  gold: { label: "Gold word", blurb: "A gold word behind your head on every key phrase, karaoke captions", caption: "karaoke", matte: "moments", handles: ALL, variants: 4, live: true, word: "gold" },
  halo: { label: "Halo", blurb: "A glowing ring behind you; chips, cards and count-ups pop as you talk", caption: "neon", matte: "always", handles: ALL, variants: 4, live: false, loop: { fps: 12, seconds: 4 }, glow: true, bgGrade: "eq=brightness=-0.16:saturation=0.55:contrast=1.05,vignette=angle=PI/3.2" },
  studio: { label: "Studio", blurb: "A studio set behind you that changes each section, gold headings and glass cards", caption: "karaoke", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true } },
  explainer: { label: "Explainer", blurb: "Paper and grid behind you: marker headings, sticky notes and drawn arrows", caption: "marker", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true } },
  ribbon: { label: "Ribbon", blurb: "Two word ribbons scroll behind you, bold slabs slam in", caption: "impact", matte: "always", handles: ALL, variants: 4, live: false, loop: { fps: 12, seconds: 4 }, bgGrade: "eq=brightness=-0.1:saturation=0.75:contrast=1.04,vignette=angle=PI/4" },
  collage: { label: "Collage", blurb: "Paper cut-outs behind you, a sticker outline, ransom-note titles and stamps", caption: "retro", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true, outline: true } },
};

export function isDesign(v: unknown): v is Design {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(DESIGN_INFO, v);
}

/** Looks whose giant words are the whole design (Depth word and its variants). */
export const isWordLook = (look: Design) => Boolean(DESIGN_INFO[look].word);

export type BeatKind = "title" | "heading" | "chip" | "card" | "big" | "number" | "list" | "cta";
export type Slot = "top" | "chest" | "left" | "right" | "side" | "behind";

export interface Beat {
  id: number;
  kind: BeatKind;
  z: "behind" | "front";
  text: string;
  value?: string;
  /** list: each item and when it's said. */
  items?: Array<{ text: string; at: number }>;
  icon?: IconName;
  /** The word drawn in the accent colour (lower case). */
  accent?: string;
  start: number;
  end: number;
  slot: Slot;
  scene: number;
  /** The section's colour set (so a beat draws the same on its own as with the rest). */
  variant: number;
  /** Per-beat colour (sticky notes, slabs cycle). */
  tone: number;
  /** Where the head is while this beat is up, when it was measured over time (designData's `heads`); else DesignData.head. */
  head?: HeadBox;
}

export interface Scene {
  start: number;
  end: number;
  variant: number;
  /** Where the head usually is in this section (its loop is drawn around it), when it was measured over time. */
  head?: HeadBox;
}

/** Where the head was at one moment, `t` seconds into the edit. */
export interface HeadSample {
  t: number;
  head: HeadBox;
}

export interface DesignData {
  look: Design;
  /**
   * "beats" = the beats (the preview draws them all on one page), "set" = one section's background, "loop" = one cycle
   * of a section's loop, "glow" = the still glow under a section's loop (DesignInfo.glow).
   */
  part: "beats" | "set" | "loop" | "glow";
  /** set, loop and glow parts: the colour set to draw. */
  variant?: number;
  W: number;
  H: number;
  duration: number;
  head: HeadBox;
  beats: Beat[];
  scenes: Scene[];
  /** Where the captions sit (fractions of the height), so graphics in front keep clear of them. */
  captions: { top: number; bottom: number } | null;
  /** SVG path data for the icons in use. */
  icons: Record<string, string>;
  /** ribbon loops: the words on the ribbons. */
  loopText?: string;
  loopSeconds?: number;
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
    .replace(/[^\p{L}\p{M}\p{N}'’$%₹€£\s-]/gu, " ")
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

/** The word to colour in a label: its longest meaningful word. */
function accentOf(text: string): string | undefined {
  const w = words(text).filter((x) => !STOP.has(x.toLowerCase()) && x.length >= 3);
  return w.length ? w.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase() : undefined;
}

const NUMBERED = /^\s*(#?\d+|tip\s*\d+|step\s*\d+|no\.?\s*\d+|number\s+\w+)\s*[·.:)\-–]\s*/i;
const clean = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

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

/** No two beats of one layer on screen at once: each ends just before the next begins (the later one goes if <0.9 s). */
function sequence(beats: Beat[]): Beat[] {
  const out: Beat[] = [];
  for (const b of [...beats].sort((a, c) => a.start - c.start)) {
    const prev = out[out.length - 1];
    if (prev && b.start < prev.end + 0.06) {
      if (b.start - prev.start < 0.9) continue;
      prev.end = b.start - 0.06;
      if (prev.items) prev.items = prev.items.filter((x) => x.at < prev.end - 0.2);
    }
    out.push({ ...b });
  }
  return out.filter((b) => b.end - b.start >= 0.6);
}

type RawBeat = Omit<Beat, "id" | "scene" | "variant" | "tone"> & { tone?: number };

/** Every beat a look draws, from the edit's graphics (Depth word when no look is given). */
export function designBeats(edl: EDL, look: Design = "depth"): Beat[] {
  const spoken: Word[] = edl.words ?? [];
  const D = edl.duration;
  const raw: RawBeat[] = [];
  let side = 0; // alternates cards and chips between the sides
  let callouts = 0;
  const nextSide = (): Slot => (side++ % 2 === 0 ? "right" : "left");
  const chipSlot = (): Slot => (["chest", "right", "left"] as Slot[])[side++ % 3]!;
  const add = (b: RawBeat) => raw.push({ tone: raw.length, ...b });
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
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
    const numbered = g.type === "callout" && NUMBERED.test(text);
    const label = numbered ? text.replace(NUMBERED, "") : text;
    const base = { start, end, accent: accentOf(label) };
    const big = (w: string, s: number, e: number) => {
      if (w) add({ ...base, kind: "big", z: "behind", slot: "behind", text: w, start: s, end: e });
    };

    if (isWordLook(look)) {
      if (g.type === "hook" || g.type === "callout" || g.type === "emphasis" || g.type === "cta") big(g.type === "emphasis" ? text.toUpperCase() : keyWord(label), start, Math.max(end, start + 1.3));
      else if (g.type === "number" && g.value) big(g.value.toUpperCase(), start, end);
      else if (g.type === "list") {
        const items = itemTimes(g, spoken);
        items.forEach((it, i) => big(keyWord(it.text), it.at, items[i + 1]?.at ?? end));
      }
      continue;
    }

    const headings = look === "studio" || look === "explainer" || look === "collage";
    // Halo and Studio turn every third short label into a giant word behind the head, so not every beat is a card.
    const shortLabel = g.type === "callout" && !numbered && label.split(/\s+/).length <= 2 && label.length <= 14;
    if (shortLabel && (look === "halo" || look === "studio") && callouts++ % 3 === 2) {
      big(keyWord(label), start, Math.max(end, start + 1.2));
      continue;
    }
    switch (g.type) {
      case "hook":
        if (headings) add({ ...base, kind: "heading", z: "behind", slot: "behind", text, end: Math.max(end, start + 2.2) });
        else add({ ...base, kind: "title", z: "front", slot: "top", text });
        break;
      case "callout":
        if (numbered && headings) add({ ...base, kind: "heading", z: "behind", slot: "behind", text: label || text, end: Math.max(end, start + 2) });
        else if (numbered || label.length > 24) add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label || text, icon: iconOf(g), value: numbered ? (text.match(/\d+/)?.[0] ?? undefined) : undefined });
        else if (look === "halo" || look === "ribbon") add({ ...base, kind: "chip", z: "front", slot: chipSlot(), text: label, icon: iconOf(g) });
        else add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label, icon: iconOf(g) });
        break;
      case "number": {
        if (!g.value) break;
        // The label never repeats the number ("30 days" + "30 days" → no label; "30" + "30 days" → "days").
        const v = g.value.toLowerCase().trim();
        const lt = text.toLowerCase();
        const lbl = !lt || v.includes(lt) ? "" : lt.startsWith(v) ? text.slice(g.value.trim().length).trim() : text;
        add({ ...base, kind: "number", z: "front", slot: "chest", text: lbl, value: g.value, icon: iconOf(g) });
        break;
      }
      case "list": {
        const items = itemTimes(g, spoken);
        if (!items.length) break;
        if (headings && text) add({ ...base, kind: "heading", z: "behind", slot: "behind", text, end: Math.max(end, start + 2) });
        add({ ...base, kind: "list", z: "front", slot: "side", text: headings ? "" : text, items, end: Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2) });
        break;
      }
      case "emphasis":
        if (text) add({ ...base, kind: "big", z: look === "ribbon" ? "front" : "behind", slot: look === "ribbon" ? "chest" : "behind", text: text.toUpperCase(), end: Math.max(end, start + 1.1) });
        break;
      case "cta":
        if (text) add({ ...base, kind: "cta", z: "front", slot: "chest", text, icon: "arrow" });
        break;
    }
  }
  const all = raw.map((b, i) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat);
  const front = sequence(all.filter((b) => b.z === "front"));
  const behind = sequence(all.filter((b) => b.z === "behind"));
  return [...behind, ...front].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Sections: a new one starts with each heading, list or ribbon word, and long stretches are split at a sentence start
 * so the colours never sit unchanged for more than ~9 s. Each takes the next colour set.
 */
export function designScenes(spoken: Word[], duration: number, look: Design = "depth", beats: Beat[] = []): Scene[] {
  const marks = isWordLook(look)
    ? []
    : beats.filter((b) => b.kind === "heading" || b.kind === "list" || (b.kind === "card" && b.value) || (look === "ribbon" && b.kind === "big") || (look === "halo" && b.kind === "number")).map((b) => b.start);
  const cuts = [...new Set(marks.filter((t) => t > 2.5 && t < duration - 2.5).map((t) => Math.round(t * 100) / 100))].sort((a, b) => a - b);
  // Sentence starts (after a pause or end punctuation): where a long section can be split.
  const starts = spoken.filter((w, i) => i > 0 && (/[.!?।]$/.test(spoken[i - 1]!.text) || w.start - spoken[i - 1]!.end > 0.45)).map((w) => w.start);
  const all = [0, ...cuts];
  const filled: number[] = [];
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!;
    const b = all[i + 1] ?? duration;
    filled.push(a);
    let t = a;
    while (b - t > 9.5) {
      const want = t + Math.min(7, (b - t) / 2);
      const near = starts.filter((s) => s > t + 3.5 && s < b - 3.5).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
      const at = near ?? want;
      if (b - at < 3.5) break;
      filled.push(at);
      t = at;
    }
  }
  // At least 3.2 s from the last section kept (not the last one considered, so two close marks still give one change).
  const pts: number[] = [];
  for (const t of filled) if (!pts.length || t - pts[pts.length - 1]! >= 3.2) pts.push(t);
  const n = DESIGN_INFO[look].variants;
  return pts.map((start, i) => ({ start, end: pts[i + 1] ?? duration, variant: i % n }));
}

export function sceneAt(scenes: Scene[], t: number): number {
  let k = 0;
  scenes.forEach((s, i) => {
    if (t >= s.start - 0.01) k = i;
  });
  return k;
}

/** Where the captions sit, as fractions of the height (engine/captions.ts places them), or null when they're off. */
export function captionBand(edl: EDL): { top: number; bottom: number } | null {
  if (!edl.captions?.enabled) return null;
  const pos = edl.captions.position ?? "bottom";
  const wide = edl.width > edl.height;
  if (pos === "top") return { top: 0.1, bottom: 0.3 };
  if (pos === "middle") return { top: 0.42, bottom: 0.58 };
  return wide ? { top: 0.7, bottom: 0.95 } : { top: 0.6, bottom: 0.78 };
}

/**
 * The room above the head (a fraction of the height): headings sit there, behind the person, when it's tall enough;
 * on a close-up they come in front, on the chest, so the head never hides them.
 */
function roomAbove(head: HeadBox, W: number, H: number): number {
  const top = head.top ?? head.y - (head.w * W * 0.62) / H;
  return top - 0.045;
}

const DEFAULT_HEAD: HeadBox = { x: 0.5, y: 0.3, w: 0.3 };

/**
 * The head over a stretch of the edit, to lay a beat out around: the box every sample from just before it to just after
 * it fits in (the nearest sample when none fall inside), so someone who leans in or moves while it's up never covers it.
 * `step`: the seconds between samples as they were taken (else measured from them), so a trim that moves the first or
 * last sample doesn't change what the other beats look at.
 */
export function headDuring(samples: HeadSample[], a: number, b: number, step?: number): HeadBox | null {
  if (!samples.length) return null;
  const gap = step ?? (samples.length > 1 ? (samples[samples.length - 1]!.t - samples[0]!.t) / (samples.length - 1) : 1);
  let pick = samples.filter((s) => s.t >= a - gap * 0.6 && s.t <= b + gap * 0.6);
  if (!pick.length) {
    const mid = (a + b) / 2;
    pick = [samples.reduce((best, s) => (Math.abs(s.t - mid) < Math.abs(best.t - mid) ? s : best))];
  }
  const left = Math.min(...pick.map((s) => s.head.x - s.head.w / 2));
  const right = Math.max(...pick.map((s) => s.head.x + s.head.w / 2));
  const top = Math.min(...pick.map((s) => s.head.top ?? s.head.y));
  return { x: (left + right) / 2, y: Math.max(...pick.map((s) => s.head.y)), w: Math.min(0.6, right - left), top };
}

/** Where the head usually is across samples (each measure's median). */
export function medianHead(samples: HeadSample[]): HeadBox {
  const med = (v: number[]) => {
    const s = [...v].sort((p, q) => p - q);
    const m = s.length >> 1;
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };
  return { x: med(samples.map((s) => s.head.x)), y: med(samples.map((s) => s.head.y)), w: med(samples.map((s) => s.head.w)), top: med(samples.map((s) => s.head.top ?? s.head.y)) };
}

/**
 * No room above the head while a beat is up (a close-up, or the person leaning in): headings and giant words come in
 * front, on the chest, so the head never hides them. A heading that only titled a list goes, and the list carries the
 * title instead.
 */
function fitHead(beats: Beat[], look: Design, tight: (b: Beat) => boolean): Beat[] {
  if (isWordLook(look)) return beats;
  const lists = beats.filter((b) => b.kind === "list");
  const out: Beat[] = [];
  let moved = false;
  for (const b of beats) {
    if (b.z !== "behind" || (b.kind !== "heading" && b.kind !== "big") || !tight(b)) {
      out.push(b);
      continue;
    }
    moved = true;
    const list = b.kind === "heading" ? lists.find((l) => Math.abs(l.start - b.start) < 0.3) : undefined;
    if (list) {
      if (!list.text) list.text = b.text;
      continue;
    }
    out.push({ ...b, z: "front", slot: "chest" });
  }
  if (!moved) return beats;
  const front = sequence(out.filter((b) => b.z === "front"));
  return [...out.filter((b) => b.z === "behind"), ...front].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Everything a look draws, for the whole edit: the beats with their sections and colours, and the head they're placed
 * around (the preview, without a matte, uses where a head usually is). `heads`: where the head was over time (the
 * render's probe, a sample every `step` seconds), so each beat and each section's loop is laid out around the head
 * while it's up.
 */
export function designData(edl: EDL, look: Design, head: HeadBox | null, heads: HeadSample[] = [], step?: number): DesignData {
  const h = head ?? DEFAULT_HEAD;
  const during = (b: Beat) => headDuring(heads, b.start, b.end, step) ?? h;
  const all = designBeats(edl, look);
  const scenes = designScenes(edl.words ?? [], edl.duration, look, all).map((s) => {
    const inside = heads.filter((x) => x.t >= s.start && x.t < s.end);
    return inside.length ? { ...s, head: medianHead(inside) } : s;
  });
  const beats = fitHead(all, look, (b) => roomAbove(during(b), edl.width, edl.height) < 0.085).map((b) => {
    const scene = sceneAt(scenes, b.start);
    return { ...b, scene, variant: scenes[scene]?.variant ?? 0, ...(heads.length ? { head: during(b) } : {}) };
  });
  const icons: Record<string, string> = { check: ICONS.check, arrow: ICONS.arrow };
  for (const b of beats) if (b.icon) icons[b.icon] = ICONS[b.icon];
  return { look, part: "beats", W: edl.width, H: edl.height, duration: edl.duration, head: h, beats, scenes, captions: captionBand(edl), icons };
}

/** Where the person needs cutting out (seconds): while a beat is behind them, gaps under a second merged. */
export function matteRanges(beats: Beat[]): Array<[number, number]> {
  const r: Array<[number, number]> = [];
  for (const b of beats.filter((x) => x.z === "behind")) {
    const a = Math.max(0, b.start - 0.05);
    const e = b.end + 0.4;
    const last = r[r.length - 1];
    if (last && a - last[1] < 1) last[1] = Math.max(last[1], e);
    else r.push([a, e]);
  }
  return r;
}

/** The words on the ribbons for a section: its giant word or title, else a card's key word, else a line of our own. */
export function ribbonText(beats: Beat[], scene: Scene, idx: number): string {
  const inScene = beats.filter((b) => b.start >= scene.start - 0.05 && b.start < scene.end);
  const pick = inScene.find((b) => b.kind === "big") ?? inScene.find((b) => b.kind === "title") ?? inScene.find((b) => b.kind === "chip" || b.kind === "card");
  const text = pick ? keyWord(pick.text) : "";
  return text || ["WATCH THIS", "KEEP GOING", "LISTEN UP", "REAL TALK"][idx % 4]!;
}

/** When a slammed word lands (the camera jolts then): the end of its entrance. */
export const SLAM_LAND = 0.13;

/**
 * Sound for every beat, landing as it appears: a deep hit under giant words (harder for Slam, a shine for Gold), a
 * whoosh under titles, pops on chips, swooshes on cards (a marker on the explainer, paper on the collage), a count-up
 * that lands with the number (a stamp on the collage), rising steps on list items, and a soft whoosh on each section
 * change with nothing else on it.
 */
export function designSfx(beats: Beat[], scenes: Scene[], look: Design = "depth"): SfxEvent[] {
  const ev: SfxEvent[] = [];
  const card = look === "explainer" ? "scribble" : look === "collage" ? "paper" : "swoosh";
  for (const b of beats) {
    switch (b.kind) {
      case "title":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : "whoosh", intensity: "medium", priority: 3, why: "title" });
        ev.push({ t: b.start + 0.02, kind: "impact", intensity: "soft", priority: 3, gain: 0.8, why: "title lands" });
        break;
      case "heading":
        ev.push({ t: b.start, kind: look === "explainer" ? "scribble" : look === "collage" ? "paper" : "whoosh", intensity: "medium", why: "heading" });
        break;
      case "chip":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : "pop", intensity: look === "ribbon" ? "medium" : "soft", why: "chip" });
        break;
      case "card":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : card, intensity: "soft", why: "card" });
        break;
      case "cta":
        ev.push({ t: b.start, kind: "notify", intensity: "soft", why: "call to action" });
        break;
      case "big":
        if (look === "slam") ev.push({ t: b.start + SLAM_LAND - 0.04, kind: "impact", intensity: "hard", priority: 3, why: `slammed word ${b.text}` });
        else if (look === "gold") ev.push({ t: b.start, kind: "shine", intensity: "medium", why: `gold word ${b.text}` });
        else if (look === "depth") ev.push({ t: b.start, kind: "impact", intensity: "medium", why: `giant word ${b.text}` });
        else ev.push({ t: b.start, kind: look === "ribbon" ? "impact" : "boom", intensity: look === "ribbon" ? "medium" : "soft", why: `giant word ${b.text}` });
        break;
      case "number":
        if (look === "collage") ev.push({ t: b.start + 0.05, kind: "stamp", intensity: "medium", why: "number stamped" });
        else {
          ev.push({ t: b.start + 0.08, kind: "countup", span: 0.6, why: "number counting up" });
          ev.push({ t: b.start + 0.7, kind: "number-land", why: "number lands" });
        }
        break;
      case "list":
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: look === "explainer" ? "check" : "step", index: i, why: `list item ${i + 1}` }));
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}

/** Crossfade between sections (seconds). */
export const SCENE_FADE = 0.4;

/** How long a beat stays drawn after its end (its exit), by look: the drawn clip runs from its start to end + this. */
export const BEAT_TAIL = 0.45;

/** The camera jolts for Slam word: a quick push-in that settles, at each word's landing. */
export function joltTimes(look: Design, beats: Beat[]): number[] {
  if (!DESIGN_INFO[look].jolt) return [];
  return beats.filter((b) => b.kind === "big").map((b) => b.start + SLAM_LAND);
}

/** Every look in a few words about the speaker ("halo (a glowing ring behind the speaker; ...)"), for agents and the AI. */
export function lookMenu(): string {
  const about = (t: string) => t.replace(/\byour head\b/g, "the speaker's head").replace(/\bbehind you\b/g, "behind the speaker").replace(/\bas you talk\b/g, "as they talk");
  return DESIGNS.map((d) => `${d} (${about(DESIGN_INFO[d].blurb.charAt(0).toLowerCase() + DESIGN_INFO[d].blurb.slice(1))})`).join("; ");
}

/**
 * A designed look asked for by name, in a chat request or the first prompt ("make it a halo edit", "studio look",
 * "text behind me", "no look"), or null. Word looks go first, so "gold words behind me" is Gold word.
 */
const LOOK_WORDS: Array<[Design | "none", RegExp]> = [
  ["none", /\b(no|remove|without|turn off|drop|lose|skip|get rid of)\b( the| this| that| any)? (designed )?(look|design|template|halo|ring|studio( set)?|ribbons?|collage|paper cut-?outs?|explainer( look)?|(slam|gold|depth) (words?|look)|text behind (me|my head))\b|\bplain (look|edit|video)\b/],
  ["slam", /\bslam(med|ming)?( in)? (words?|text|titles?)\b|\bslam (word |words )?(look|style|edit)\b|\bwords? (that )?slam\b/],
  ["gold", /\bgold(en)? (words?|text|titles?)\b|\bgold (word |words )?(look|style)\b/],
  ["depth", /\b(text|words?|titles?) behind (me|my head|the (speaker|person|head)|you|your head|him|her|them)\b|\bdepth (words?|look|text|effect|style)\b/],
  ["halo", /\bhalo\b|\bglowing ring\b|\bring behind (me|my head|the (speaker|person|head)|you)\b/],
  ["studio", /\bstudio (look|set|style|background|backdrop|template|edit)\b/],
  ["explainer", /\bexplainer[- ](look|style|template|design|edit|video)\b|\b(make it|turn it into|switch to|use|try|go with|as|like) (an? |the )?explainer\b|\bwhiteboard\b|\bsticky notes?\b|\bpaper and marker\b/],
  ["ribbon", /\bribbons?\b|\bscrolling (words|text|banners?)\b/],
  ["collage", /\bcollage\b|\bpaper cut-?outs?\b|\bransom[- ]note\b|\bscrapbook\b/],
];
export function lookRequest(text: string): Design | "none" | null {
  const t = text.toLowerCase();
  for (const [look, re] of LOOK_WORDS) if (re.test(t)) return look;
  return null;
}
