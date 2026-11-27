import { ICONS, guessIcon, isIcon, type IconName } from "./icons";
import type { HeadBox } from "./segment";
import type { SfxEvent } from "./sfx";
import { DESIGNS } from "./types";
import type { CaptionStyleId, EDL, Graphic, Word } from "./types";

export { designPage } from "./design-page";

/**
 * Designed looks: motion-graphics templates (our own HTML + CSS, drawn by Chrome) layered around the person, who is
 * cut out of the frame by the matte (engine/segment.ts) so graphics can sit behind them.
 *
 * The planner puts a beat on every key phrase (edl.graphics: hook, labels with icons, numbers, lists, emphasis words);
 * each look turns those beats into its own designs and adds scene changes, so something new lands every few seconds:
 *
 *  depth      giant words behind the head, one per key phrase, the fill changing with each section
 *  halo       a glowing ring behind the head that changes colour per section; glass chips, cards, count-ups and lists
 *  studio     a studio set behind the person (wine, navy, emerald, plum, one per section); gold headings, glass cards
 *  explainer  paper and grid behind the person; marker headings with a highlighter, sticky notes with drawn arrows
 *  ribbon     two scrolling ribbons cross behind the person carrying the section's words; bold slabs slam in
 *  collage    a paper collage behind the person (white sticker outline); ransom-note headings, torn labels, stamps
 */

export { DESIGNS };
export type Design = (typeof DESIGNS)[number];

export interface DesignInfo {
  label: string;
  blurb: string;
  caption: CaptionStyleId;
  /** Where the person must be cut out: only while a giant word is behind them, or the whole video. */
  matte: "moments" | "always";
  /** Graphics the look draws (or, like the progress bar, leaves out); the rest stay in the caption layer. */
  handles: Graphic["type"][];
  /** Colour sets the look cycles through, one per section. */
  variants: number;
  /** A new background (the person goes over it), drawn once per section. */
  set?: boolean;
  /** Looping layers behind the person, one per section (the halo ring, the ribbons). */
  loop?: { fps: number; seconds: number };
  /** Around the person: a soft shadow on the new background, a white sticker outline. */
  person?: { shadow?: boolean; outline?: boolean };
  /** FFmpeg filters for the footage behind the person (darker and calmer, so the graphics glow). */
  bgGrade?: string;
}

const ALL: Graphic["type"][] = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"];

export const DESIGN_INFO: Record<Design, DesignInfo> = {
  depth: { label: "Depth word", blurb: "Giant words behind your head on every key phrase", caption: "bold", matte: "moments", handles: ALL, variants: 4 },
  halo: { label: "Halo", blurb: "A glowing ring behind you, chips and cards pop as you talk", caption: "neon", matte: "always", handles: ALL, variants: 4, loop: { fps: 12, seconds: 3 }, bgGrade: "eq=brightness=-0.13:saturation=0.6:contrast=1.04,vignette=angle=PI/3.3" },
  studio: { label: "Studio", blurb: "A studio set behind you that changes each section, gold type and glass cards", caption: "karaoke", matte: "always", handles: ALL, variants: 4, set: true },
  explainer: { label: "Explainer", blurb: "Paper and marker: headings, sticky notes and drawn arrows", caption: "marker", matte: "always", handles: ALL, variants: 4, set: true, person: { shadow: true } },
  ribbon: { label: "Ribbon", blurb: "Scrolling ribbons behind you, bold words slam in", caption: "impact", matte: "always", handles: ALL, variants: 4, loop: { fps: 12, seconds: 4 }, bgGrade: "eq=brightness=-0.07:saturation=0.8,vignette=angle=PI/4" },
  collage: { label: "Collage", blurb: "Paper collage, sticker cut-out, ransom-note titles and stamps", caption: "retro", matte: "always", handles: ALL, variants: 4, set: true, person: { shadow: true, outline: true } },
};

export type BeatKind = "title" | "heading" | "chip" | "card" | "big" | "number" | "list" | "cta";
export type Slot = "top" | "chest" | "left" | "right" | "side" | "behind";
export type LayerName = "bg" | "behind" | "front";
export type Part = "bg" | "loop" | "behind" | "front";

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
  /** Per-beat colour (sticky notes, ribbon slabs cycle). */
  tone: number;
}

export interface Scene {
  start: number;
  end: number;
  variant: number;
}

export interface DesignData {
  look: Design;
  part: Part;
  /** bg and loop parts: the section whose variant to draw. */
  scene: number;
  W: number;
  H: number;
  duration: number;
  head: HeadBox;
  beats: Beat[];
  scenes: Scene[];
  /** SVG path data for the icons in use. */
  icons: Record<string, string>;
  /** ribbon loops: the words on the ribbons for this section. */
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

/** The word to colour in a label: its longest meaningful word. */
function accentOf(text: string): string | undefined {
  const w = words(text).filter((x) => !STOP.has(x.toLowerCase()) && x.length >= 3);
  return w.length ? w.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase() : undefined;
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

/** Every beat a look draws, from the edit's graphics. */
export function designBeats(edl: EDL, look: Design): Beat[] {
  const spoken: Word[] = edl.words ?? [];
  const D = edl.duration;
  const raw: Omit<Beat, "id" | "scene">[] = [];
  let side = 0; // alternates cards and chips between the sides
  let callouts = 0;
  const nextSide = (): Slot => (side++ % 2 === 0 ? "right" : "left");
  const chipSlot = (): Slot => (["chest", "right", "left"] as Slot[])[side++ % 3]!;
  const add = (b: Omit<Beat, "id" | "scene" | "tone"> & { tone?: number }) => raw.push({ tone: raw.length, ...b });
  const iconOf = (g: Graphic) => (isIcon(g.icon) ? g.icon : guessIcon(`${g.text} ${g.value ?? ""}`));
  // A list whose points then get their own numbered labels says everything twice: the numbered labels win.
  const numberedAt = (edl.graphics ?? []).filter((g) => g.type === "callout" && NUMBERED.test(g.text ?? "")).map((g) => g.start);
  const norm = (t: string | undefined) => (t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const hookTexts = new Set((edl.graphics ?? []).filter((g) => g.type === "hook").map((g) => norm(g.text)));
  const echoed = (g: Graphic) =>
    (g.type === "list" && numberedAt.filter((t) => t >= g.start - 0.5 && t <= g.start + 15).length >= 2) || (g.type === "callout" && hookTexts.has(norm(g.text)));

  for (const g of edl.graphics ?? []) {
    if (g.type === "progress" || echoed(g)) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const numbered = g.type === "callout" && NUMBERED.test(text);
    const label = numbered ? text.replace(NUMBERED, "") : text;
    const base = { start, end, accent: accentOf(label) };

    if (look === "depth") {
      if (g.type === "hook" || g.type === "callout" || g.type === "emphasis" || g.type === "cta") {
        const w = g.type === "emphasis" ? text.toUpperCase() : keyWord(label);
        if (w) add({ ...base, kind: "big", z: "behind", slot: "behind", text: w, start, end: Math.max(end, start + 1.3) });
      } else if (g.type === "number" && g.value) add({ ...base, kind: "big", z: "behind", slot: "behind", text: g.value.toUpperCase(), value: g.value });
      else if (g.type === "list") {
        const items = itemTimes(g, spoken);
        items.forEach((it, i) => {
          const w = keyWord(it.text);
          if (w) add({ ...base, kind: "big", z: "behind", slot: "behind", text: w, start: it.at, end: items[i + 1]?.at ?? end });
        });
      }
      continue;
    }

    const headings = look === "studio" || look === "explainer" || look === "collage";
    // Halo and Studio turn every third short label into a giant word behind the head, so not every beat is a card.
    const shortLabel = g.type === "callout" && !numbered && label.split(/\s+/).length <= 2 && label.length <= 14;
    if (shortLabel && (look === "halo" || look === "studio") && callouts++ % 3 === 2) {
      add({ ...base, kind: "big", z: "behind", slot: "behind", text: keyWord(label), end: Math.max(end, start + 1.2) });
      continue;
    }
    switch (g.type) {
      case "hook":
        if (headings) add({ ...base, kind: "heading", z: "behind", slot: "behind", text, end: Math.max(end, start + 2.2) });
        else add({ ...base, kind: "title", z: "front", slot: "top", text });
        break;
      case "callout":
        if (numbered && headings) {
          add({ ...base, kind: "heading", z: "behind", slot: "behind", text: label || text, end: Math.max(end, start + 2) });
        } else if (numbered || label.length > 24) {
          add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label || text, icon: iconOf(g), value: numbered ? (text.match(/\d+/)?.[0] ?? undefined) : undefined });
        } else if (look === "halo" || look === "ribbon") {
          add({ ...base, kind: "chip", z: "front", slot: chipSlot(), text: label, icon: iconOf(g) });
        } else {
          add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label, icon: iconOf(g) });
        }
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
  const front = sequence(raw.filter((b) => b.z === "front") as Beat[]);
  const behind = sequence(raw.filter((b) => b.z === "behind") as Beat[]);
  return [...behind, ...front].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id, scene: 0 }));
}

/**
 * Sections: a new one starts with each heading, list or ribbon word (emphasis), and long stretches are split at a
 * sentence start so the background never sits unchanged for more than ~9 s. Each takes the next colour set.
 */
export function designScenes(beats: Beat[], spoken: Word[], duration: number, look: Design): Scene[] {
  const marks = beats
    .filter((b) => b.kind === "heading" || b.kind === "list" || (b.kind === "card" && b.value) || (look === "ribbon" && b.kind === "big") || (look === "halo" && b.kind === "number"))
    .map((b) => b.start);
  const cuts = [...new Set(marks.filter((t) => t > 2.5 && t < duration - 2.5).map((t) => Math.round(t * 100) / 100))].sort((a, b) => a - b);
  // Sentence starts (after a pause or end punctuation): where a long section can be split.
  const starts = spoken.filter((w, i) => i > 0 && (/[.!?]$/.test(spoken[i - 1]!.text) || w.start - spoken[i - 1]!.end > 0.45)).map((w) => w.start);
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
  const pts = filled.filter((t, i, arr) => i === 0 || t - arr[i - 1]! >= 3.2);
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

/** The words on the ribbons for a section: its emphasis word or heading, else the hook's key word, else the look's brand line. */
function ribbonText(beats: Beat[], scene: Scene, idx: number): string {
  const inScene = beats.filter((b) => b.start >= scene.start - 0.05 && b.start < scene.end);
  const pick = inScene.find((b) => b.kind === "big") ?? inScene.find((b) => b.kind === "title") ?? inScene.find((b) => b.kind === "chip" || b.kind === "card");
  const text = pick ? keyWord(pick.text) : "";
  return text || ["WATCH THIS", "KEEP GOING", "LISTEN UP", "REAL TALK"][idx % 4]!;
}

export function designData(edl: EDL, look: Design, head: HeadBox | null, part: Part, scene = 0): DesignData {
  const all = designBeats(edl, look);
  const scenes = designScenes(all, edl.words ?? [], edl.duration, look);
  const beats = all.map((b) => ({ ...b, scene: sceneAt(scenes, b.start) }));
  const mine = part === "behind" || part === "front" ? beats.filter((b) => b.z === part) : [];
  const icons: Record<string, string> = {};
  for (const b of mine) if (b.icon) icons[b.icon] = ICONS[b.icon];
  icons.check = ICONS.check;
  icons.arrow = ICONS.arrow;
  const info = DESIGN_INFO[look];
  return {
    look,
    part,
    scene,
    W: edl.width,
    H: edl.height,
    duration: edl.duration,
    head: head ?? { x: 0.5, y: 0.3, w: 0.3 },
    beats: mine,
    scenes,
    icons,
    ...(part === "loop" && look === "ribbon" ? { loopText: ribbonText(beats, scenes[scene] ?? scenes[0]!, scene) } : {}),
    ...(part === "loop" && info.loop ? { loopSeconds: info.loop.seconds } : {}),
  };
}

/** Where a look needs the person cut out (seconds), or null for the whole video. */
export function matteRanges(d: DesignData): Array<[number, number]> | null {
  if (DESIGN_INFO[d.look].matte === "always") return null;
  const r: Array<[number, number]> = [];
  for (const b of d.beats.filter((x) => x.z === "behind")) {
    const a = Math.max(0, b.start - 0.05);
    const e = b.end + 0.4;
    const last = r[r.length - 1];
    if (last && a - last[1] < 1) last[1] = Math.max(last[1], e);
    else r.push([a, e]);
  }
  return r;
}

/**
 * One drawn layer. Chrome is the slow part (each captured frame costs ~0.05-0.1 s), so a layer is drawn only as much as
 * it changes: `timed` = every frame of the edit (beats; unchanged frames are reused), `loop` = one seamless cycle that
 * FFmpeg repeats (the halo ring, the ribbons), `still` = a single image (a section's set; FFmpeg adds the grain).
 * Section layers carry their `window`: they fade in (and loops fade out) at its edges.
 */
export interface LayerSpec {
  /** Unique within the look: names the file. Layers with the same `art` share one drawing. */
  name: string;
  art: string;
  part: Part;
  z: LayerName;
  kind: "timed" | "loop" | "still";
  fps: number;
  /** Seconds drawn: the whole edit for timed layers, one cycle for loops. */
  seconds: number;
  scene?: number;
  window?: [number, number];
  /** Fade the layer in over the opening (loops and stills otherwise start at full strength). */
  fadeIn?: number;
  /** A whole new background: the person goes over it instead of over the footage. */
  opaque?: boolean;
  /** Where the drawn rows start in the frame (layers capture only the rows they use). */
  y?: number;
}

/** Crossfade between sections (seconds). */
export const SCENE_FADE = 0.4;

export function layerPlan(look: Design, beats: Beat[], scenes: Scene[], videoFps: number, duration: number): LayerSpec[] {
  const info = DESIGN_INFO[look];
  const out: LayerSpec[] = [];
  const timed = (z: "behind" | "front"): LayerSpec => ({ name: z, art: z, part: z, z, kind: "timed", fps: videoFps, seconds: duration });
  scenes.forEach((s, i) => {
    const window: [number, number] = [s.start, s.end];
    if (info.set) out.push({ name: `set${i}`, art: `set-v${s.variant}`, part: "bg", z: "bg", kind: "still", fps: 1, seconds: 1, scene: i, window, opaque: true });
    if (info.loop) {
      // Ribbons carry each section's own words, so every section is drawn; a ring only changes colour.
      const art = look === "ribbon" ? `loop-s${i}` : `loop-v${s.variant}`;
      out.push({ name: `loop${i}`, art, part: "loop", z: "behind", kind: "loop", fps: info.loop.fps, seconds: info.loop.seconds, scene: i, window, ...(i === 0 ? { fadeIn: 0.5 } : {}) });
    }
  });
  if (beats.some((b) => b.z === "behind")) out.push(timed("behind"));
  if (beats.some((b) => b.z === "front")) out.push(timed("front"));
  return out;
}

/**
 * Sound for every beat, landing as it appears: a whoosh under titles, pops on chips, swooshes on cards (a marker on
 * the explainer, paper on the collage), a deep hit under giant words, a count-up that lands with the number, rising
 * steps on list items, and a soft whoosh on each section change.
 */
export function designSfx(look: Design, beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  const card = look === "explainer" ? "scribble" : look === "collage" ? "paper" : "swoosh";
  for (const b of beats) {
    switch (b.kind) {
      case "title":
        ev.push({ t: b.start, kind: "whoosh", intensity: "medium", priority: 3, why: "title" });
        ev.push({ t: b.start + 0.02, kind: "impact", intensity: "soft", priority: 3, gain: 0.8, why: "title lands" });
        break;
      case "heading":
        ev.push({ t: b.start, kind: look === "explainer" ? "scribble" : look === "collage" ? "paper" : "whoosh", intensity: "medium", why: "heading" });
        break;
      case "chip":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : "pop", intensity: look === "ribbon" ? "medium" : "soft", why: "chip" });
        break;
      case "card":
        ev.push({ t: b.start, kind: card, intensity: "soft", why: "card" });
        break;
      case "cta":
        ev.push({ t: b.start, kind: "notify", intensity: "soft", why: "call to action" });
        break;
      case "big":
        ev.push({ t: b.start, kind: look === "depth" ? "impact" : "boom", intensity: look === "depth" ? "medium" : "soft", why: `giant word ${b.text}` });
        break;
      case "number": {
        if (look === "collage") ev.push({ t: b.start + 0.05, kind: "stamp", intensity: "medium", why: "number stamped" });
        else {
          ev.push({ t: b.start + 0.08, kind: "countup", span: 0.6, why: "number counting up" });
          ev.push({ t: b.start + 0.7, kind: "number-land", why: "number lands" });
        }
        break;
      }
      case "list":
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: look === "explainer" ? "check" : "step", index: i, why: `list item ${i + 1}` }));
        break;
    }
  }
  // A section change with nothing else landing on it gets its own soft whoosh.
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}
