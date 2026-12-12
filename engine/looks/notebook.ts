import { BEAT_TAIL, SCENE_FROM, captionBand, headlinePhrases, keyWord, medianHead, sceneSplit, type Beat, type HeadSample, type Scene, type Slot } from "../design";
import { ffSum } from "../ffexpr";
import type { HeadBox } from "../segment";
import type { SfxEvent } from "../sfx";
import { cutTimes } from "../timeline";
import type { EDL, Graphic, Word } from "../types";

/**
 * Notebook: the speaker's footage in a small tilted rounded card on a cream paper page, and beside it big black type
 * built word by word as it's said (the words leading into a phrase small and grey, its key word in a terracotta italic
 * serif with a mark drawn by hand: an underline, a circle, or a yellow highlighter). Graphics act out the words on the
 * same page: a hook builds as a title, a key word fills the page's type area, a label points at the speaker with a
 * drawn arrow and circles them in the card, a question types into a search bar, a number counts up circled, a list
 * stacks numbered paper cards, a comparison sets two cards side by side; a full page of type (the card off the page)
 * for the biggest lines and the end.
 *
 * The page changes layout every few seconds (a spread): the card glides to the other side, or above or below the type,
 * and leaves the page for a full-page line. Nobody is cut out: FFmpeg puts the picture in the card (look.ts cardGraph,
 * from notebookCards), and engine/looks/notebook-page.ts draws everything else, placed where the beats' `page` says.
 */

/* ---------- words (as design.ts reads them) ---------- */

const STOP = new Set(
  (
    "the a an and or but to of in on for with my your i you we is are was this that it how what why when do did be so just at by from all get got me our its it's not no " +
    "everything something nothing anything everyone someone always never really actually very much many more most thing things way ways " +
    "changes change changed makes make made gets goes going will can could would should about into over than then there here " +
    "whatever whenever wherever however whoever because although though through without within also even ever before " +
    "here's there's that's what's let's who's i'm you're we're they're he's she's " +
    "you'll i'll we'll they'll he'll she'll it'll that'll i've you've we've they've i'd you'd we'd they'd he'd she'd " +
    "don't can't won't isn't aren't wasn't weren't doesn't didn't haven't hasn't hadn't wouldn't couldn't shouldn't ain't " +
    "see saw seen say said says think thought know knew want wanted need go went come came take took give gave put feel felt look first " +
    "like okay ok yeah um uh so if them they he she his her their these those one " +
    "usually literally basically honestly probably definitely totally simply still only every almost already maybe pretty quite"
  ).split(" "),
);
/** A spoken word's letters, numbers and money signs, without the punctuation around it. */
const bare = (t: string) => t.replace(/^[^\p{L}\p{M}\p{N}$₹€£]+|[^\p{L}\p{M}\p{N}%]+$/gu, "");
const clean = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const isStop = (w: string) => STOP.has(w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ""));
const strong = (w: string) => {
  const b = bare(w);
  const c = clean(b);
  return Boolean(c) && !isStop(b) && (c.length >= 3 || /\d/.test(c));
};
/** Its words, punctuation dropped (a comma or point inside a number stays). */
const words = (t: string) =>
  t
    .replace(/[^\p{L}\p{M}\p{N}'’$%₹€£\s-]/gu, (ch, i: number, all: string) => ((ch === "," || ch === ".") && /\d/.test(all[i - 1] ?? "") && /\d/.test(all[i + 1] ?? "") ? ch : " "))
    .split(/\s+/)
    .filter(Boolean);
/** A word as the page sets it: no quotes or brackets around it, no full stop after it (commas, ? and ! stay). */
const shown = (t: string) =>
  t
    .trim()
    .replace(/^["'“‘(\[]+/, "")
    .replace(/["'”’)\]]+$/, "")
    .replace(/(?:\.{1,3}|…)$/, "");
const tidy = (s: string) => s.trim().replace(/[.,;:]+$/, "");
const NUMBERED = /^\s*(#?\d+|tip\s*\d+|step\s*\d+|no\.?\s*\d+|number\s+\w+)\s*[·.:)\-–]\s*/i;

/** The word to set in the serif in a label: its longest meaningful word. */
function accentOf(text: string): string | undefined {
  const w = words(text).filter((x) => !isStop(x) && x.length >= 3);
  return w.length ? w.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase() : undefined;
}
/** A number a chart or counter can draw: the graphic's value, else a number in its text. */
function chartValue(g: Graphic): string | undefined {
  if (g.value && /\d/.test(g.value)) return g.value.trim();
  return g.text?.match(/[-−]?[$₹€£]?\d[\d,.]*\s?(?:%|[KMBkmb]\b)?/)?.[0]?.trim() || undefined;
}
/** A list's items, else its text cut at commas, arrows, "vs" or "then" ("Snooze → Sunrise", "Rent vs own"). */
function listItems(g: Graphic): string[] {
  const items = (g.items ?? []).map((s) => tidy(s)).filter(Boolean);
  const from = items.length ? items : (g.text ?? "").split(/\s*(?:,|→|->|\bthen\b|\bvs\.?|\bversus\b|\bor\b)\s*/i).map((s) => tidy(s)).filter(Boolean);
  return from.slice(0, 5);
}
/** A number's label without the number in it ("30" + "30 days" → "days"). */
function numberLabel(g: Graphic, value = g.value): string {
  const text = tidy(g.text ?? "");
  if (!value) return text;
  const v = value.toLowerCase().trim();
  const lt = text.toLowerCase();
  if (!lt || v.includes(lt)) return "";
  if (lt.startsWith(v)) return text.slice(value.trim().length).trim();
  const at = lt.indexOf(v);
  return at >= 0 ? `${text.slice(0, at)} ${text.slice(at + v.length)}`.replace(/\s{2,}/g, " ").trim() : text;
}
/** When each item is said: the first spoken word matching the item's first strong word, else evenly spread. */
function itemTimes(items: string[], g: Graphic, spoken: Word[]): Array<{ text: string; at: number }> {
  const step = Math.min(0.7, Math.max(0.3, (g.end - g.start - 0.8) / Math.max(1, items.length)));
  // A word said just before the graphic starts (the start of its line) still counts: that card lands at once.
  let after = g.start - 0.15;
  return items.map((text, i) => {
    const first = words(text).find((w) => clean(w).length >= 3 && !isStop(w));
    const key = first ? clean(first) : undefined;
    const hit = key ? spoken.find((w) => w.start >= after - 0.05 && w.start <= g.end + 0.5 && clean(w.text).startsWith(key.slice(0, 5))) : undefined;
    const at = hit ? Math.max(hit.start, g.start + 0.15) : Math.max(after, g.start + 0.35 + i * step);
    after = at + 0.28;
    return { text, at };
  });
}

/**
 * The word of a phrase to set big in the serif: one the edit marked, else a figure, else its strongest word (longer,
 * and later: a phrase's stress falls near its end). -1 when it has none worth it.
 */
function keyOf(p: Word[], hints: Set<string>): number {
  let best = -1;
  let top = -Infinity;
  p.forEach((w, i) => {
    const b = bare(w.text);
    const c = clean(b);
    if (!c || !strong(w.text)) return;
    let v = Math.min(10, c.length) + (6 * i) / Math.max(1, p.length - 1);
    if (/\d/.test(c)) v += 10;
    if (hints.has(c)) v += 40;
    if (v >= top) {
      top = v;
      best = i;
    }
  });
  return best;
}
/** Words the edit's graphics mark while a stretch is said (emphasis words, figures, list items, key words). */
function hintsOf(edl: EDL, a: number, b: number): Set<string> {
  const out = new Set<string>();
  for (const g of edl.graphics ?? []) {
    if (g.end <= a || g.start >= b || g.type === "progress") continue;
    const texts = g.type === "number" ? [g.value ?? ""] : g.type === "list" ? (g.items ?? []) : [g.type === "emphasis" ? (g.text ?? "") : keyWord((g.text ?? "").replace(NUMBERED, ""))];
    for (const t of texts) for (const w of words(t)) if (clean(w)) out.add(clean(w));
  }
  return out;
}
/**
 * Where a phrase's big words start: the words before it (the lead-in) go small and grey above them. A phrase of six
 * words or more whose key word falls in its second half leads in; the big part starts a word before the key word when
 * that one is strong too ("a morning routine"), else at it. Shorter phrases are all big.
 */
function leadIn(p: Word[], k: number): number {
  if (p.length < 6 || k < 0 || k < p.length / 2) return 0;
  const from = k > 0 && strong(p[k - 1]!.text) ? k - 1 : k;
  return from >= 3 ? from : 0;
}

/* ---------- ways ---------- */

/**
 * How Notebook draws a graphic. title: the hook built word by word as it's said, its key word circled. word: an
 * emphasis word set huge across the page with a yellow highlighter. label: a paper tag beside the card, a drawn arrow
 * to the speaker and a circle around them in the card. search: a search bar typing the text. counter: a figure counting
 * up in the serif, circled. chart: a line drawn by hand up (or down) to the value. stack: numbered paper cards, one per
 * item as it's said. versus: two cards side by side. crowd: little drawn people, one circled. page: a full page of type
 * with the card off the page. end: the call to action on a full page with an arrow.
 */
export type NotebookWay = "title" | "word" | "label" | "search" | "counter" | "chart" | "stack" | "versus" | "crowd" | "page" | "end";

/**
 * The variant asked for, when the graphic has what it needs (versus and stack need two items, a chart a number, a
 * search bar words); else its type's way. A callout ending in "?" is a question: the search bar.
 */
export function notebookWay(g: Graphic): NotebookWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  const items = listItems(g);
  if (v === "scene") return "page";
  if (v === "chip") return "label";
  if (v === "crowd") return "crowd";
  if (v === "search" && tidy(g.text ?? "")) return "search";
  if (v === "versus" && items.length >= 2) return "versus";
  if (v === "steps" && items.length >= 2) return "stack";
  if (v === "chart" && chartValue(g)) return "chart";
  switch (g.type) {
    case "hook":
      return "title";
    case "emphasis":
      return "word";
    case "callout":
      return /\?\s*$/.test(g.text ?? "") ? "search" : "label";
    case "number":
      return g.value ? "counter" : "label";
    case "list":
      return items.length >= 2 ? "stack" : "label";
    case "cta":
      return "end";
  }
  return null;
}

/** What each way draws as (the beat's kind). */
export const NOTEBOOK_KIND = {
  title: "title",
  word: "big",
  label: "chip",
  search: "search",
  counter: "number",
  chart: "chart",
  stack: "list",
  versus: "versus",
  crowd: "crowd",
  page: "heading",
  end: "cta",
} as const satisfies Record<NotebookWay, Beat["kind"]>;

/* ---------- the page ---------- */

/** A rectangle in fractions of the frame: left, top, width (of the width), height (of the height). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The footage card: its centre (fractions of the frame), its size (w of the width, h of the height), its tilt (degrees). */
export interface CardPose {
  x: number;
  y: number;
  w: number;
  h: number;
  a: number;
}
/**
 * right / left: the card on that side, the type beside it. top / bottom: the card above or below the type (on the side
 * `flip` says). centre: the card alone in the middle (no captions), graphics below it. page: no card, type on the whole
 * page.
 */
export type Layout = "right" | "left" | "top" | "bottom" | "centre" | "page";

export interface NotebookPage {
  layout: Layout;
  /** Where the card is while the beat is up; null while it's off the page. */
  card: CardPose | null;
  /** The room for the beat's type or graphic. */
  area: Box;
  /** The room by the card for a label. */
  side: Box;
  /** The part of the frame the card shows (notebookFrame, from where the head is). */
  crop?: Box;
}

/** The card's shape: 4:5. */
const CARD_ASPECT = 0.8;
const tall = (W: number, H: number) => H >= W * 1.2;

/** The rows the page uses (fractions of the height). */
export interface Rows {
  top: number;
  bottom: number;
}

/**
 * The rows the page may use: clear of the app's own buttons and caption at the bottom of a vertical video, and of
 * captions the look doesn't draw itself (a translation's), on whichever side of them has more room.
 */
export function pageRows(edl: EDL): Rows {
  const rows = tall(edl.width, edl.height) ? { top: 0.115, bottom: 0.81 } : { top: 0.1, bottom: 0.93 };
  const band = edl.words?.length ? captionBand(edl) : null;
  if (!band) return rows;
  const above = { top: rows.top, bottom: Math.min(rows.bottom, band.top - 0.025) };
  const below = { top: Math.max(rows.top, band.bottom + 0.025), bottom: rows.bottom };
  return above.bottom - above.top >= below.bottom - below.top ? above : below;
}

/**
 * A spread's geometry, in fractions of the frame, within `rows`. `big`: the larger card, for an edit without the
 * look's type (captions off). `roomy`: a spread with a tall graphic, which takes all the room the card leaves. Square
 * and wide frames have no room above or below the card: their layouts are all side by side (the layout it says is the
 * one it took).
 */
export function layoutOf(layout: Layout, flip: boolean, W: number, H: number, big: boolean, rows: Rows = { top: 0.115, bottom: 0.81 }, roomy = false): Pick<NotebookPage, "layout" | "card" | "area" | "side"> {
  const pose = (cx: number, cy: number, w: number, h: number, a: number): CardPose => ({ x: r4(cx / W), y: r4(cy / H), w: r4(w / W), h: r4(h / H), a });
  const box = (x: number, y: number, w: number, h: number): Box => ({ x: r4(x / W), y: r4(y / H), w: r4(Math.max(1, w) / W), h: r4(Math.max(1, h) / H) });
  const T = rows.top * H;
  const B = rows.bottom * H;
  const R = B - T;
  if (tall(W, H)) {
    const m = 0.065 * W;
    const gap = 0.045 * W;
    const tilt = 0.012 * W;
    // The card fits the rows: beside the type, most of them; above or below it, leaving the type a fifth of the frame.
    const room = layout === "top" || layout === "bottom" ? R - Math.max(0.2 * H, 0.3 * R) : layout === "centre" ? R - 0.22 * H : 0.86 * R;
    const w = Math.min((big ? 0.56 : 0.46) * W, room * CARD_ASPECT);
    const h = w / CARD_ASPECT;
    const full = box(m, T + 0.005 * H, W - 2 * m, R - 0.015 * H);
    switch (layout) {
      case "right":
      case "left": {
        const right = layout === "right";
        const cx = right ? W - m - tilt - w / 2 : m + tilt + w / 2;
        const cy = T + 0.48 * R;
        const aw = W - 2 * m - w - gap - tilt;
        const below = cy + h / 2 + 0.03 * H;
        return { layout, card: pose(cx, cy, w, h, right ? 3 : -3), area: box(right ? m : W - m - aw, T + 0.065 * R, aw, 0.865 * R), side: box(cx - w / 2, below, w, B - 0.01 * H - below) };
      }
      case "top":
      case "bottom": {
        // The card centred above or below the type, its tilt one way or the other; a label sits on its lower part. The
        // card and a usual block of type (a sixth of the frame) sit together in the middle of the rows; a tall graphic
        // gets the room, the card by the edge.
        const top = layout === "top";
        const off = roomy ? 0.02 * H : Math.max(0.02 * H, (R - h - 0.035 * H - H / 6) / 2);
        const cy = top ? T + (roomy ? 0 : off) + h / 2 : B - off - h / 2;
        const card = pose(W / 2, cy, w, h, flip ? -2.5 : 2.5);
        const side = box(W / 2 - w / 2, cy + h / 2 - 0.1 * H, w, 0.085 * H);
        if (top) {
          const y = cy + h / 2 + 0.035 * H;
          return { layout, card, area: box(m, y, W - 2 * m, B - y), side };
        }
        return { layout, card, area: box(m, T, W - 2 * m, cy - h / 2 - 0.035 * H - T), side };
      }
      case "centre": {
        const cy = T + 0.455 * R;
        const below = cy + h / 2 + 0.03 * H;
        return { layout, card: pose(W / 2, cy, w, h, flip ? -2 : 2), area: box(m, below, W - 2 * m, B - below), side: box(m, below, W - 2 * m, B - below) };
      }
      case "page":
        return { layout, card: null, area: full, side: full };
    }
  }
  // Square and wide frames: the card beside the type (above or below would leave the type no room).
  const wide = W / H >= 1.5;
  const m = 0.07 * H;
  const gap = 0.05 * H;
  const h = Math.min((wide ? 0.66 : 0.56) * H, 0.8 * R);
  const w = h * CARD_ASPECT;
  const full = box(1.4 * m, T + 0.02 * H, W - 2.8 * m, R - 0.07 * H);
  if (layout === "page") return { layout, card: null, area: full, side: full };
  const right = layout === "right" || ((layout === "top" || layout === "bottom" || layout === "centre") && !flip);
  const cx = right ? W - 1.4 * m - w / 2 : 1.4 * m + w / 2;
  const cy = T + 0.46 * R;
  const aw = W - 2.8 * m - w - gap;
  const a = (right ? 1 : -1) * (layout === "right" || layout === "left" ? 3 : 2);
  const below = cy + h / 2 + 0.02 * H;
  return { layout: right ? "right" : "left", card: pose(cx, cy, w, h, a), area: box(right ? 1.4 * m : W - 1.4 * m - aw, T + 0.04 * H, aw, R - 0.11 * H), side: box(cx - w / 2, below, w, Math.max(0.06 * H, B + 0.04 * H - below)) };
}
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** Beats that need the page's whole width (the layout puts the card above or below them). */
const WIDE = new Set<Beat["kind"]>(["title", "big", "list", "versus", "chart", "crowd", "search"]);
/**
 * A new spread every few seconds (seconds from the last): at a sentence's start once past `min`, at any phrase past
 * `max`, not when a forced one comes within `before`; none shorter than `least`.
 */
const SPREAD = { min: 4.2, max: 7.5, before: 2.4, least: 1.5 };
const SIDES: Layout[] = ["right", "left", "top", "right", "left", "bottom"];

export interface Spread {
  start: number;
  end: number;
  layout: Layout;
  flip: boolean;
  /** It holds a graphic that needs height too (a stack, a comparison, a chart, a crowd): the card keeps to the edge. */
  tall?: boolean;
}

/** The graphics that need the page's height as well as its width. */
const TALL = new Set<Beat["kind"]>(["list", "versus", "chart", "crowd"]);

/**
 * The page's layouts over the edit (pure, from the beats' kinds and times, so the drawings and FFmpeg's card agree):
 * a new spread for each full page (the card leaves) and after it, for each graphic that needs the page's width (the
 * card goes above or below it), and every 4–8 s at a sentence's start (never while a label points at the card). The
 * card alternates sides, so every change shows.
 */
export function notebookSpreads(edl: Pick<EDL, "duration" | "words">, beats: Beat[]): Spread[] {
  const D = edl.duration;
  const big = !beats.some((b) => b.kind === "say");
  // A full page hides the card from its start until its words have gone, or until the next graphic comes (the card
  // comes back with it).
  const graphics = beats.filter((b) => b.kind !== "say");
  const hidden = graphics
    .filter((b) => b.kind === "heading" || b.kind === "cta")
    .map((b) => {
      const next = Math.min(...graphics.filter((x) => x.start > b.start + 0.01).map((x) => x.start));
      return [Math.max(0, b.start - 0.02), Math.min(D, Math.max(b.end, Math.min(b.end + BEAT_TAIL, next)))] as const;
    });
  const wide = beats.filter((b) => WIDE.has(b.kind) || (big && (b.kind === "title" || b.kind === "number")));
  const labels = beats.filter((b) => b.kind === "chip");
  const forced = [...hidden.flatMap(([a, e]) => [a, e]), ...wide.map((b) => b.start)].filter((t) => t > 0.3 && t < D - 0.3).sort((a, b) => a - b);
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D);
  const sentenceAt = (t: number) => {
    const i = spoken.findIndex((w) => w.start >= t - 0.12);
    if (i <= 0) return i === 0;
    const prev = spoken[i - 1]!;
    return /[.!?…]["'”’)]*$/.test(prev.text.trim()) || spoken[i]!.start - prev.end >= 0.45;
  };
  const inside = (t: number, spans: ReadonlyArray<readonly [number, number]>) => spans.some(([a, e]) => t > a - 0.01 && t < e);
  // A label points at the card: it doesn't move while one is up (it may move just as one comes).
  const labelled = labels.map((b) => [b.start + 0.05, b.end + 0.3] as const);
  const candidates = beats.filter((b) => b.kind === "say" || b.kind === "title" || b.kind === "number").map((b) => b.start).sort((a, b) => a - b);
  const cuts: number[] = [0];
  let fi = 0;
  const last = () => cuts[cuts.length - 1]!;
  for (const c of [...candidates, Infinity]) {
    while (fi < forced.length && forced[fi]! <= c) {
      const f = forced[fi++]!;
      if (f - last() >= 0.3) cuts.push(f);
      else cuts[cuts.length - 1] = Math.max(last(), f);
    }
    if (!Number.isFinite(c)) break;
    const since = c - last();
    const next = forced[fi] ?? Infinity;
    if (since < SPREAD.min || next - c < SPREAD.before || inside(c, labelled) || inside(c, hidden)) continue;
    if (sentenceAt(c) || since >= SPREAD.max) cuts.push(c);
  }
  // A spread too short to read isn't one: the card goes straight on to the next layout, or stays where it was; between
  // two full pages it stays off the page.
  type Span = { start: number; end: number; page: boolean };
  const raw: Span[] = cuts.map((s, i) => ({ start: s, end: cuts[i + 1] ?? D, page: inside(s + 0.01, hidden) })).filter((s) => s.end - s.start > 0.05);
  const spans: Span[] = [];
  raw.forEach((s, i) => {
    if (s.page || s.end - s.start >= SPREAD.least) return void spans.push(s);
    const next = raw[i + 1];
    const prev = spans[spans.length - 1];
    if (next && !next.page) next.start = s.start;
    else if (prev && !prev.page) prev.end = s.end;
    else spans.push({ ...s, page: Boolean(prev?.page || next?.page) });
  });
  const out: Spread[] = [];
  let sides = 0;
  let stacks = 0;
  let prev: { layout: Layout; flip: boolean } | null = null;
  for (const s of spans) {
    let layout: Layout;
    let flip = false;
    if (s.page) layout = "page";
    else if (wide.some((b) => b.start >= s.start - 0.01 && b.start < s.end)) {
      layout = stacks % 2 === 0 ? "top" : "bottom";
      flip = Math.floor(stacks / 2) % 2 === 1;
      stacks++;
    } else if (big) {
      layout = "centre";
      flip = sides++ % 2 === 1;
    } else {
      layout = SIDES[sides++ % SIDES.length]!;
      flip = sides % 4 >= 2;
    }
    // Every change shows: the card never stays where it was.
    if (prev && layout !== "page" && prev.layout === layout && prev.flip === flip) {
      if (layout === "right" || layout === "left") layout = layout === "right" ? "left" : "right";
      else flip = !flip;
    }
    const tall = layout !== "page" && beats.some((b) => TALL.has(b.kind) && b.start >= s.start - 0.01 && b.start < s.end);
    out.push({ start: s.start, end: s.end, layout, flip, ...(tall ? { tall } : {}) });
    if (layout !== "page") prev = { layout, flip };
  }
  return out;
}

/** Puts each beat on its spread's page (a label is cut short where the card moves on). */
function onPages(edl: EDL, beats: Beat[]): Beat[] {
  const spreads = notebookSpreads(edl, beats);
  const big = !beats.some((b) => b.kind === "say");
  const rows = pageRows(edl);
  const at = (t: number) => spreads.find((s) => t >= s.start - 0.01 && t < s.end) ?? spreads[spreads.length - 1]!;
  return beats.flatMap((b) => {
    const s = at(b.start + 0.01);
    const page: NotebookPage = layoutOf(s.layout, s.flip, edl.width, edl.height, big, rows, s.tall);
    if (b.kind === "chip") {
      // A label points at the card: it ends where the card moves on, and isn't drawn without one.
      if (!page.card) return [];
      const end = Math.min(b.end, s.end - 0.05);
      if (end - b.start < 0.9) return [];
      return [{ ...b, end, page }];
    }
    return [{ ...b, page }];
  });
}
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/* ---------- beats ---------- */

type RawBeat = Omit<Beat, "id" | "scene" | "variant" | "tone"> & { tone?: number };
const asBeat = (b: RawBeat, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;

/** One graphic at a time: each ends just before the next begins (the later one goes when it starts within 0.9 s). */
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

/** A title's word to circle: a figure in it, else its longest strong word (the later one on a tie: the payoff). */
function titleKey(ws: string[]): number {
  const figure = ws.findIndex((w) => /\d/.test(w));
  if (figure >= 0) return figure;
  let best = -1;
  let size = 0;
  ws.forEach((w, i) => {
    const n = clean(w).length;
    if (!isStop(w) && n >= size) {
      best = i;
      size = n;
    }
  });
  return Math.max(0, best);
}

/**
 * A title's words and when each is said: matched in order to the words spoken around it, the rest spread between
 * their neighbours (or across the first part of its time when none match).
 */
function titleWords(text: string, spoken: Word[], start: number, end: number): NonNullable<Beat["items"]> {
  const ws = text.split(/\s+/).map(shown).filter(Boolean);
  const near = spoken.filter((w) => w.start >= start - 0.4 && w.start <= end + 0.4);
  let from = 0;
  const hits = ws.map((w) => {
    const c = clean(w);
    const j = near.findIndex((x, i) => i >= from && clean(x.text) === c);
    if (j < 0) return null;
    from = j + 1;
    return near[j]!.start;
  });
  const span = Math.max(0.6, Math.min(1.6, (end - start) * 0.6));
  return ws.map((t, i) => {
    let at = hits[i];
    if (at == null) {
      const before = hits.slice(0, i).reverse().find((h) => h != null);
      at = before != null ? before + 0.16 : start + 0.08 + (span * i) / Math.max(1, ws.length);
    }
    return { text: t, at: r3(Math.max(start, at)) };
  }).map((it, i, all) => ({ ...it, at: i ? Math.max(it.at, all[i - 1]!.at) : it.at }));
}

/** Marks on the key word, in turn: underlined, plain serif, highlighted, circled. */
const MARKS = ["underline", "plain", "highlight", "circle"] as const;
export type NotebookMark = (typeof MARKS)[number];

/**
 * Notebook's beats. From the edit's graphics, as notebookWay says, one at a time. And from the words said (when the
 * captions are on, as the switch says, and not a translation), its type: each phrase built word by word beside the
 * card, the words leading into it small and grey, its key word in the serif, marked. The type gives way to the
 * graphics that use its room (all but labels). Then every beat is put on its spread's page.
 */
export function notebookBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const raw: RawBeat[] = [];
  const front = (kind: Beat["kind"], b: Omit<RawBeat, "kind" | "z" | "slot">) => raw.push({ kind, z: "front", slot: "chest" as Slot, ...b });
  for (const g of edl.graphics ?? []) {
    const way = notebookWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = tidy(g.text ?? "");
    const label = tidy(text.replace(NUMBERED, ""));
    const items = listItems(g);
    switch (way) {
      case "title": {
        const ws = titleWords(text, spoken, start, end);
        if (!ws.length) break;
        const k = titleKey(ws.map((w) => w.text));
        const s = Math.max(0, Math.min(start, ws[0]!.at - 0.08));
        front("title", { text, items: ws.map((w, i) => (i === k ? { ...w, key: true } : w)), value: "circle", start: s, end: Math.min(D, Math.max(end, (ws[ws.length - 1]?.at ?? s) + 0.9, s + 1.6), s + 3.4) });
        break;
      }
      case "word": {
        const w = text.split(/\s+/).length <= 3 && text.length <= 18 ? text : keyWord(text).toLowerCase();
        if (w) front("big", { text: w, start, end: Math.min(D, Math.max(end, start + 1.2), start + 2.6) });
        break;
      }
      case "label": {
        const value = g.type === "number" ? undefined : NUMBERED.exec(text)?.[1]?.replace(/\D/g, "") || undefined;
        const t = label || items.join(" · ") || text;
        if (t) front("chip", { text: t, ...(value ? { value } : {}), accent: accentOf(t), start, end: Math.min(D, Math.max(end, start + 1.6), start + 3.6) });
        break;
      }
      case "search": {
        const q = (g.text ?? "").trim();
        const typing = Math.min(1.5, 0.2 + q.length * 0.045);
        front("search", { text: q, start, end: Math.min(D, Math.max(end, start + typing + 1.1), start + 4.5) });
        break;
      }
      case "counter":
        front("number", { text: numberLabel(g), value: g.value!.trim(), start, end: Math.min(D, Math.max(end, start + 1.8)) });
        break;
      case "chart": {
        const value = chartValue(g)!;
        front("chart", { text: numberLabel(g, value), value, start, end: Math.min(D, Math.max(end, start + 2.2)) });
        break;
      }
      case "stack": {
        // Up a moment before its first card lands (its heading a little longer), not seconds of an empty page.
        const its = itemTimes(items, g, spoken);
        const text = g.type === "list" ? label : "";
        const s = Math.max(start, (its[0]?.at ?? start) - (text ? 1 : 0.4));
        front("list", { text, items: its, start: s, end: Math.min(D, Math.max(end, (its[its.length - 1]?.at ?? s) + 1.2)) });
        break;
      }
      case "versus": {
        const its = itemTimes(items.slice(0, 2), g, spoken);
        const text = g.type === "list" ? label : "";
        const s = Math.max(start, (its[0]?.at ?? start) - (text ? 1 : 0.4));
        front("versus", { text, items: its, start: s, end: Math.min(D, Math.max(end, (its[1]?.at ?? s) + 1.3)) });
        break;
      }
      case "crowd":
        front("crowd", { text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value.trim() } : {}), start, end: Math.min(D, Math.max(end, start + 2)) });
        break;
      case "page": {
        const s = Math.max(SCENE_FROM, start);
        const e = Math.min(D, Math.max(g.end, s + 1.4), s + 3.2);
        if (e - s < 0.8) break;
        const value = g.type === "number" ? chartValue(g) : undefined;
        if (value) front("heading", { text: "", value, kicker: numberLabel(g, value), start: s, end: e });
        else {
          const p = sceneSplit(label || items.join(", "));
          if (p.head) front("heading", { text: p.head, kicker: p.kicker, tail: p.tail, start: s, end: e });
        }
        break;
      }
      case "end": {
        const s = Math.max(SCENE_FROM, start);
        const e = Math.min(D, Math.max(g.end, s + 1.4));
        if (e - s >= 0.8 && text) front("cta", { text, accent: accentOf(text), start: s, end: e });
        break;
      }
    }
  }
  let graphics = sequence(raw.map(asBeat));
  // A label waits for the card to be back on the page after a full page.
  const away = graphics.filter((b) => b.kind === "heading" || b.kind === "cta").map((b) => [b.start, b.end + BEAT_TAIL] as const);
  graphics = graphics.flatMap((b) => {
    if (b.kind !== "chip") return [b];
    const hit = away.find(([a, e]) => b.start < e && b.end > a);
    if (!hit) return [b];
    const start = hit[1] + 0.05;
    return b.start >= hit[0] && b.end - start >= 1 ? [{ ...b, start }] : [];
  });

  // The type, from the words said. It gives way to every graphic but a label (which sits by the card).
  const says: Beat[] = [];
  if (spoken.length && edl.captions?.enabled !== false && !edl.captions?.language) {
    const room = graphics.filter((b) => b.kind !== "chip");
    const phrases = headlinePhrases(spoken);
    let marked = 0;
    phrases.forEach((p, i) => {
      const first = p[0]!;
      const lastWord = p[p.length - 1]!;
      let a = Math.max(0, first.start - 0.06);
      let e = Math.min(D, lastWord.end + 0.5, (phrases[i + 1]?.[0]?.start ?? Infinity) - 0.08);
      for (const g of room) {
        if (a < g.end + BEAT_TAIL && e > g.start - 0.04) {
          if (a < g.start) e = Math.min(e, g.start - 0.04);
          else a = g.end + BEAT_TAIL;
        }
      }
      if (e - a < 0.6) return;
      // The words said while it's up (a graphic may cut it short), as the page sets them.
      const ws = p.filter((w) => w.start < e - 0.12 && shown(w.text));
      if (!ws.length) return;
      const k = keyOf(ws, hintsOf(edl, first.start, lastWord.end));
      const lead = leadIn(ws, k);
      const hinted = k >= 0 && hintsOf(edl, first.start - 0.5, lastWord.end + 0.5).has(clean(ws[k]!.text));
      const mark: NotebookMark = k < 0 ? "plain" : hinted ? "highlight" : MARKS[marked++ % MARKS.length]!;
      const items = ws.map((w, j) => ({ text: shown(w.text), at: r3(Math.max(a, w.start)), ...(j === k ? { key: true } : {}) }));
      says.push(asBeat({ kind: "say", z: "front", slot: "chest", text: items.map((x) => x.text).join(" "), items, value: mark, ...(lead ? { kicker: items.slice(0, lead).map((x) => x.text).join(" ") } : {}), start: r3(a), end: r3(e) }, says.length));
    });
  }
  const all = [...graphics, ...says].sort((a, b) => a.start - b.start || (a.kind === "say" ? 1 : -1));
  return onPages(edl, all).map((b, id) => ({ ...b, id }));
}

/* ---------- the card's footage ---------- */

/** The part of the frame the card shows (pixels, even): one window per shot, around where the head is in it. */
export interface CropShot {
  start: number;
  end: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);

/**
 * The window of the frame the card shows, per shot: the same size all through (about 2.6 heads wide, a 4:5 window
 * like the card), placed around where the head is in each shot (its samples' median, else the edit's), with a little
 * room above the head.
 */
export function notebookCrops(edl: Pick<EDL, "width" | "height" | "duration" | "shots" | "fps">, head: HeadBox, heads: HeadSample[]): CropShot[] {
  const W = edl.width;
  const H = edl.height;
  const D = edl.duration;
  const all = heads.length ? medianHead(heads) : head;
  let w = Math.min(W, Math.max(0.42 * W, 2.6 * all.w * W));
  let h = w / CARD_ASPECT;
  if (h > H) {
    h = H;
    w = h * CARD_ASPECT;
  }
  w = Math.min(even(w), W - (W % 2));
  h = Math.min(even(h), H - (H % 2));
  const cuts = (edl.shots?.length ? cutTimes(edl.shots, edl.fps) : []).filter((c) => c > 0.05 && c < D - 0.05);
  const bounds = [0, ...cuts, D];
  return bounds.slice(0, -1).map((start, i) => {
    const end = bounds[i + 1]!;
    const inside = heads.filter((s) => s.t >= start - 0.01 && s.t < end);
    const hd = inside.length ? medianHead(inside) : all;
    const top = (hd.top ?? hd.y - (hd.w * W * 0.62) / H) * H;
    const x = even(Math.min(W - w, Math.max(0, hd.x * W - w / 2)));
    const y = even(Math.min(H - h, Math.max(0, top - 0.12 * h)));
    return { start: r3(start), end: r3(end), x: Math.min(x, W - w), y: Math.min(y, H - h), w, h };
  });
}

/** The crop each beat's card shows (as fractions of the frame), so a mark drawn on the speaker lands on them. */
export function notebookFrame(edl: EDL, beats: Beat[], head: HeadBox, heads: HeadSample[]): Beat[] {
  if (!beats.some((b) => b.page?.card)) return beats;
  const crops = notebookCrops(edl, head, heads);
  const W = edl.width;
  const H = edl.height;
  return beats.map((b) => {
    if (!b.page?.card) return b;
    const t = b.start + 0.05;
    const c = crops.find((x) => t >= x.start && t < x.end) ?? crops[crops.length - 1]!;
    return { ...b, page: { ...b.page, crop: { x: r4(c.x / W), y: r4(c.y / H), w: r4(c.w / W), h: r4(c.h / H) } } };
  });
}

/**
 * The card for FFmpeg (look.ts cardGraph): its size, the window of the frame it shows (where it sits changes at each
 * cut), and its moves as expressions of t: it glides between spreads (0.55 s, eased in and out), and leaves the page
 * for a full page (fading out as it drops a little) and comes back (fading in as it rises into place).
 */
export interface CardShot {
  /** The card (pixels, even) and its rounded corners. */
  w: number;
  h: number;
  radius: number;
  /** The window of the frame it shows: its size, and where it sits (expressions of t, pixels). */
  crop: { w: number; h: number; x: string; y: string };
  /** Its centre on the page (pixels) and its tilt (radians), as expressions of t. */
  x: string;
  y: string;
  angle: string;
  /** The largest tilt it takes (radians): the turned picture is sized for it. */
  maxAngle: number;
  /** When it leaves the page (it fades out from `out`) and comes back (fades in from `back`; Infinity: it doesn't). */
  away: Array<{ out: number; back: number }>;
  /** Its shadow on the paper: how far down, how soft (Gaussian sigma), how dark, and the room it needs around the card. */
  shadow: { y: number; blur: number; alpha: number; pad: number };
}

const GLIDE = { lead: 0.25, d: 0.5 };
const FADE_OUT = 0.3;
const FADE_IN = 0.35;
const RISE = 0.45;

const num = (v: number) => {
  const s = v.toFixed(4).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
};
/** Eased from 0 to 1 over d seconds from t0: in and out (glides), out (arrivals), or at once. */
const ease = (kind: "inout" | "out" | "step", t0: number, d: number) => {
  const p = `clip((t-${num(t0)})/${num(d)},0,1)`;
  return kind === "step" ? `gte(t,${num(t0)})` : kind === "out" ? `(1-pow(1-${p},3))` : `(3*pow(${p},2)-2*pow(${p},3))`;
};

/**
 * The card over the whole edit, from the beats' spreads and where the head is (null when it never shows: every beat
 * a full page). The same spreads, layouts and crops the drawings were laid out with.
 */
export function notebookCards(edl: EDL, beats: Beat[], head: HeadBox, heads: HeadSample[]): CardShot | null {
  const W = edl.width;
  const H = edl.height;
  const D = edl.duration;
  const big = !beats.some((b) => b.kind === "say");
  const rows = pageRows(edl);
  const spreads = notebookSpreads(edl, beats).map((s) => ({ ...s, card: layoutOf(s.layout, s.flip, W, H, big, rows, s.tall).card }));
  const first = spreads.find((s) => s.card);
  if (!first) return null;
  const size = first.card!;
  const w = even(size.w * W);
  const h = even(size.h * H);
  const u = Math.min(W, H) / 1080;
  const px = (c: { x: number; y: number; a: number }) => ({ x: c.x * W, y: c.y * H, a: (c.a * Math.PI) / 180 });

  // The moves: a sum of eased steps from where it starts.
  type Step = { t: number; d: number; dx: number; dy: number; da: number; kind: "inout" | "out" | "step" };
  const steps: Step[] = [];
  const away: CardShot["away"] = [];
  const drop = 0.03 * H;
  const rise = 0.035 * H;
  let shown = Boolean(spreads[0]!.card);
  // Where it starts: on the first spread, or (off the page at the start) just below where it first shows.
  const p0 = px(spreads[0]!.card ?? first.card!);
  const init = shown ? p0 : { ...p0, y: p0.y + rise };
  if (!shown) away.push({ out: -1, back: first.start });
  let at = { ...init };
  const move = (to: { x: number; y: number; a: number }, t: number, d: number, kind: Step["kind"]) => {
    if (Math.abs(to.x - at.x) > 0.01 || Math.abs(to.y - at.y) > 0.01 || Math.abs(to.a - at.a) > 1e-5) steps.push({ t, d, dx: to.x - at.x, dy: to.y - at.y, da: to.a - at.a, kind });
    at = { ...to };
  };
  spreads.forEach((s, i) => {
    if (i === 0) return;
    const to = s.card ? px(s.card) : null;
    if (shown && to) move(to, Math.max(0, s.start - GLIDE.lead), GLIDE.d, "inout");
    else if (shown && !to) {
      // It leaves: drops a little as it fades.
      move({ ...at, y: at.y + drop }, s.start, FADE_OUT, "out");
      away.push({ out: s.start, back: Infinity });
      shown = false;
    } else if (!shown && to) {
      // It comes back: placed just below where it goes while it can't be seen, then rises into place as it fades in.
      move({ ...to, y: to.y + rise }, Math.max(0, s.start - 0.06), 0.01, "step");
      move(to, s.start, RISE, "out");
      const last = away[away.length - 1];
      if (last) last.back = s.start;
      shown = true;
    }
  });
  const sum = (base: number, pick: (s: Step) => number) =>
    ffSum([num(base), ...steps.flatMap((s) => (Math.abs(pick(s)) < 1e-4 ? [] : [`${pick(s) < 0 ? "-" : "+"}${num(Math.abs(pick(s)))}*${ease(s.kind, s.t, s.d)}`]))]);

  // The window of the frame: its place changes at each cut (a quarter frame early, so float rounding can't miss it).
  const crops = notebookCrops(edl, head, heads);
  const cropAt = (pick: (c: CropShot) => number) =>
    ffSum([String(pick(crops[0]!)), ...crops.slice(1).flatMap((c, i) => {
      const d = pick(c) - pick(crops[i]!);
      return d ? [`${d < 0 ? "-" : "+"}${Math.abs(d)}*gte(t,${num(c.start - 0.25 / edl.fps)})`] : [];
    })]);
  const maxAngle = Math.max(...spreads.flatMap((s) => (s.card ? [Math.abs((s.card.a * Math.PI) / 180)] : [0])));
  const blur = Math.max(4, Math.round(13 * u));
  const dy = Math.round(12 * u);
  return {
    w,
    h,
    radius: Math.max(6, Math.round(26 * u)),
    crop: { w: crops[0]!.w, h: crops[0]!.h, x: cropAt((c) => c.x), y: cropAt((c) => c.y) },
    x: sum(init.x, (s) => s.dx),
    y: sum(init.y, (s) => s.dy),
    angle: sum(init.a, (s) => s.da),
    maxAngle,
    away: away.map((a) => ({ out: r3(a.out), back: Number.isFinite(a.back) ? r3(a.back) : Infinity })),
    shadow: { y: dy, blur, alpha: 0.34, pad: Math.ceil(3 * blur + dy + 4 * u) },
  };
}

/* ---------- sound ---------- */

/**
 * Notebook's sounds, soft and papery: a pencil scribble as a mark is drawn (a title's circle, a label's arrow, a
 * counter's ring, a chart's line), a highlighter swipe under a key word, typing for a search, paper for each card of a
 * stack or a comparison as it lands, a page turn for a full page, a count-up under a figure; and a soft swoosh as the
 * card glides to a new spread.
 */
export function notebookSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  for (const b of beats) {
    switch (b.kind) {
      case "title":
        ev.push({ t: b.start, kind: "paper", intensity: "soft", gain: 0.8, why: "title" });
        ev.push({ t: (b.items?.find((x) => x.key)?.at ?? b.start) + 0.25, kind: "scribble", intensity: "soft", gain: 0.8, why: "the key word circled" });
        break;
      case "big":
        ev.push({ t: b.start + 0.12, kind: "highlight", intensity: "medium", why: `highlighted: ${b.text}` });
        break;
      case "chip":
        ev.push({ t: b.start, kind: "paper", intensity: "soft", why: "label" });
        ev.push({ t: b.start + 0.4, kind: "scribble", intensity: "soft", gain: 0.75, priority: 1, why: "an arrow and a circle drawn on the speaker" });
        break;
      case "search":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", gain: 0.8, why: "search bar" });
        ev.push({ t: b.start + 0.25, kind: "typing", span: Math.min(1.5, 0.2 + b.text.length * 0.045), why: "typing the question" });
        break;
      case "number":
        ev.push({ t: b.start + 0.08, kind: "countup", span: 0.7, why: "number counting up" });
        ev.push({ t: b.start + 0.8, kind: "number-land", why: "number lands" });
        ev.push({ t: b.start + 0.9, kind: "scribble", intensity: "soft", gain: 0.7, priority: 1, why: "the number circled" });
        break;
      case "chart":
        ev.push({ t: b.start, kind: "scribble", intensity: "soft", gain: 0.8, why: "the chart's axes drawn" });
        ev.push({ t: b.start + 0.3, kind: "countup", span: 0.9, why: "the line climbs" });
        ev.push({ t: b.start + 1.2, kind: "number-land", why: "the value lands" });
        break;
      case "list":
      case "versus":
        if (b.kind === "versus") ev.push({ t: b.start, kind: "scribble", intensity: "soft", gain: 0.7, why: "vs" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "paper", intensity: "soft", index: i, why: `card ${i + 1}` }));
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + 0.75, kind: "scribble", intensity: "soft", gain: 0.7, why: "one of them circled" });
        break;
      case "heading":
        ev.push({ t: b.start, kind: "page", intensity: "medium", priority: 3, why: `full page: ${b.text || b.value}` });
        break;
      case "cta":
        ev.push({ t: b.start, kind: "page", intensity: "medium", priority: 3, why: "the end page" });
        ev.push({ t: b.start + 0.7, kind: "scribble", intensity: "soft", gain: 0.7, why: "an arrow drawn" });
        break;
    }
  }
  // The card gliding to a new spread (where a beat finds it somewhere new).
  let was: NotebookPage["card"] | undefined;
  for (const b of [...beats].sort((x, y) => x.start - y.start)) {
    const c = b.page?.card;
    if (c && was && (Math.abs(c.x - was.x) > 0.01 || Math.abs(c.y - was.y) > 0.01) && !ev.some((e) => Math.abs(e.t - b.start) < 0.3)) {
      ev.push({ t: Math.max(0, b.start - 0.2), kind: "swoosh", intensity: "soft", gain: 0.5, priority: 1, why: "the card moves" });
    }
    if (b.page) was = c;
  }
  for (const s of scenes.slice(1)) if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "paper", intensity: "soft", gain: 0.6, priority: 1, why: "new section" });
  return ev.sort((a, b) => a.t - b.t);
}
