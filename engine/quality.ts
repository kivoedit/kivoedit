/** Chat/hand edit: targeted change, preserve good parts. Recut only when asked. */
export const RECUT_WORDS = /\b(shorter|longer|recut|re-cut|regenerate|redo|different take|start over|remove|delete|add|replace|swap|trim|cut)\b/i;
export function shotSimilarity(a: Array<{assetId:string;in:number;out:number}>, b: Array<{assetId:string;in:number;out:number}>): number {
  if (!a.length || !b.length) return 0;
  const key=(s:{assetId:string;in:number;out:number})=>`${s.assetId}@${Math.round(s.in*2)}-${Math.round(s.out*2)}`;
  const bs=new Set(b.map(key)); return a.filter(s=>bs.has(key(s))).length/Math.max(a.length,b.length);
}
/** Only an instruction about the cut may change the source shots. Caption, music and graphic edits keep them exact. */
export function revisionMayRecut(instruction: string): boolean {
  const t = instruction.toLowerCase();
  if (/\b(regenerate|redo|recut|re-cut|start over|try again|different (take|edit|version))\b/.test(t)) return true;
  if (/\b(make (it|the (video|edit|reel))|video|edit|reel)\b.{0,25}\b(shorter|longer)\b|\b(shorter|longer)\b.{0,25}\b(video|edit|reel)\b/.test(t)) return true;
  if (/\b(start|end) (with|on)\b/.test(t)) return true;
  return /\b(cut|trim|remove|delete|add|replace|swap|reorder|move)\b.{0,55}\b(shot|clip|scene|footage|take|section|segment|intro|ending|pause|silence)\b/.test(t);
}
export const revisionPreservationOk = (instruction: string, sim: number) => revisionMayRecut(instruction) || sim >= 0.98;
/**
 * Premium editing guardrails (deterministic, planner-independent).
 * The AI planner proposes; these rules dispose. Every look shares them:
 * one keyword / one accent, hero inside safe margins, no duplicated
 * hero+caption word, a supporting graphic every 2-3 thoughts, tight
 * captions, and no dead air. Pure functions so scripts/quality-check.ts
 * can prove them without a render.
 */
import type { Graphic } from "./types";

/** Hero/display type never wider than 86% of frame (7% safe margin each side). */
export const HERO_MAX_WIDTH = 0.86;
/** Karaoke captions: 1-3 words per chunk, always. */
export const CAPTION_MAX_WORDS = 3;
/** A caption chunk breaks on a pause longer than this (seconds). */
export const CAPTION_PAUSE_BREAK = 0.35;
/** No internal silence longer than this survives a talking edit (seconds). */
export const MAX_INTERNAL_SILENCE = 0.25;
/** Supporting graphic at least this often (seconds of speech). */
export const SUPPORTING_GRAPHIC_EVERY = 5; // premium: a supporting graphic every 2-3 thoughts

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Drop graphics that duplicate another graphic on screen at the same time
 * (same words, overlapping window) — the hero-word-also-in-caption defect.
 * Keeps the earliest, longest-held copy; emphasis marks win over callouts.
 */
export function dedupeGraphics(graphics: Graphic[]): Graphic[] {
  const rank = (g: Graphic) => (g.type === "emphasis" || g.type === "number" ? 0 : g.type === "hook" ? 1 : 2);
  const sorted = [...graphics].sort((a, b) => rank(a) - rank(b) || a.start - b.start || b.end - a.end);
  const kept: Graphic[] = [];
  for (const g of sorted) {
    const text = norm(g.text ?? g.value ?? "");
    const dup = text.length > 0 && kept.some((k) => norm(k.text ?? k.value ?? "") === text && g.start < k.end && k.start < g.end);
    if (!dup) kept.push(g);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** Windows of speech with no supporting graphic for too long (empty-frame risk). */
export function supportingGraphicGaps(graphics: Graphic[], duration: number): Array<{ start: number; end: number }> {
  const support = graphics.filter((g) => g.type !== "emphasis").sort((a, b) => a.start - b.start);
  const gaps: Array<{ start: number; end: number }> = [];
  let cursor = 0;
  for (const g of support) {
    if (g.start - cursor > SUPPORTING_GRAPHIC_EVERY) gaps.push({ start: cursor, end: g.start });
    cursor = Math.max(cursor, g.end);
  }
  if (duration - cursor > SUPPORTING_GRAPHIC_EVERY && duration > SUPPORTING_GRAPHIC_EVERY) gaps.push({ start: cursor, end: duration });
  return gaps;
}

/** Longest internal silence (excluding head/tail) from silencedetect spans. */
export function longestInternalSilence(spans: Array<{ start: number; end: number }>, duration: number): number {
  return spans
    .filter((s) => s.start > 0.1 && s.end < duration - 0.1)
    .reduce((m, s) => Math.max(m, s.end - s.start), 0);
}

/** Generic FX timing grammar (original constants, lessons from motion/QA experiments). */
export const FX = {
  whipMs: 150, // hero exit/enter whip, never a crossfade
  annotationDelayMs: 220, // annotation lands after its keyword
  chipStaggerMs: 160, // cards/chips cascade after the headline
  maxChips: 4,
  minGraphicHoldS: 1.2,
  captionPopMs: 90,
} as const;

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Start times for a staggered chip/card cascade after a headline lands. */
export function staggerStarts(headlineAt: number, count: number): number[] {
  return Array.from({ length: Math.min(count, FX.maxChips) }, (_, i) => headlineAt + ((i + 1) * FX.chipStaggerMs) / 1000);
}

/** Graphics that flash too briefly to read (empty-frame / blink defect). */
export function tooBriefGraphics(graphics: Graphic[]): Graphic[] {
  return graphics.filter((g) => g.type !== "emphasis" && g.end - g.start < FX.minGraphicHoldS);
}

/** Power v2 QA (2026-12-25): stacked-word clutter ban. */
export const MAX_DISPLAY_TEXT_LAYERS = 2;
export function stackedTextClutter(graphics: Graphic[]): Array<{ start: number; end: number; count: number }> {
  const text = graphics.filter((g) => (g.text ?? g.value ?? "").trim().length > 0);
  const points = [...new Set(text.flatMap((g) => [g.start, g.end]))].sort((a, b) => a - b);
  const out: Array<{ start: number; end: number; count: number }> = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const mid = (points[i]! + points[i + 1]!) / 2;
    const count = text.filter((g) => g.start <= mid && mid < g.end).length;
    if (count > MAX_DISPLAY_TEXT_LAYERS) out.push({ start: points[i]!, end: points[i + 1]!, count });
  }
  return out;
}
/** Hero ink overlapping subject must stay under 12% (legibility guard). */
export const HERO_INK_OVERLAP_MAX = 0.12;
export const heroInkOverlapOk = (ratio: number) => ratio <= HERO_INK_OVERLAP_MAX;
/** Caption density: captions should cover at least 55% of speech time. */
export const captionDensityOk = (captionSeconds: number, speechSeconds: number) =>
  speechSeconds <= 0 || captionSeconds / speechSeconds >= 0.55;
/** Frame-based planner contract (30 fps clock) adopted from reviewed schema. */
export interface FramePlanBeat { keywordIndex: number; enterFrame: number; exitFrame: number; skill: string }
export function validateFramePlan(beats: FramePlanBeat[], fps = 30): string[] {
  const errors: string[] = [];
  for (const b of beats) {
    if (b.keywordIndex < 0) errors.push("keywordIndex must be >= 0");
    if (b.exitFrame - b.enterFrame < Math.round(FX.minGraphicHoldS * fps)) errors.push("beat hold under 1.2s");
  }
  return errors;
}

/** Power v3 defect bans (coffee AI-Decides test, 7.2/10). */
/** Duplicate outline/echo hero over torso is banned: same text, overlapping, any type. */
export function echoHeroDuplicates(graphics: Graphic[]): Graphic[] {
  const text = graphics.filter((g) => norm(g.text ?? g.value ?? "").length > 0);
  return text.filter((g, i) => text.some((k, j) => j < i && norm(k.text ?? k.value ?? "") === norm(g.text ?? g.value ?? "") && g.start < k.end && k.start < g.end));
}
/** Caption must never repeat the hero word at the same moment. */
export function captionHeroDuplication(graphics: Graphic[]): Graphic[] {
  const heroes = graphics.filter((g) => g.type === "emphasis");
  return graphics.filter((g) => g.type !== "emphasis" && heroes.some((h) => norm(h.text ?? "") === norm(g.text ?? g.value ?? "") && g.start < h.end && h.start < g.end));
}
/** Every hero state (solid, outline, echo) capped at 86% frame width. */
export const heroWidthOk = (widthRatio: number) => widthRatio <= HERO_MAX_WIDTH;
/** Bottom karaoke captions required for muted readability in talking edits. */
export const bottomCaptionOk = (hasBottomKaraoke: boolean, talking: boolean) => !talking || hasBottomKaraoke;
/** Legibility enforcement (7.8/10 AI-Decides review): renderer, not planner. */
/** Hero capitals may hide behind the head at most 12% of cap height. */
export const HERO_HEAD_OVERLAP_MAX = 0.12;
/** Top of hero capitals so overlap vs head top stays <=12%: letters + capH - headTop <= .12*capH. */
export const heroLettersTop = (headTop: number, capH: number) => headTop - capH * (1 - HERO_HEAD_OVERLAP_MAX);
export const heroHeadOverlap = (lettersTop: number, capH: number, headTop: number) =>
  capH <= 0 ? 0 : Math.max(0, lettersTop + capH - headTop) / capH;
/** Banner/highlight components share the hero 86% cap with 7% margins. */
export const BANNER_MAX_WIDTH = HERO_MAX_WIDTH;
export const bannerWidthOk = (widthRatio: number) => widthRatio <= BANNER_MAX_WIDTH;
/** Full-screen counter/takeover: <=0.9s unless subject stays as PiP. */
export const TAKEOVER_MAX_S = 0.9;
export const takeoverOk = (seconds: number, subjectPip = false) => subjectPip || seconds <= TAKEOVER_MAX_S;
/** Captions: one bottom karaoke baseline (fraction of height), high contrast. */
export const CAPTION_BASELINE = { top: 0.78, bottom: 0.9 } as const;
export const captionBaselineOk = (top: number, bottom: number) => top >= 0.72 && bottom <= 0.92 && bottom > top;
/** Drop caption words already shown by an overlapping hero/banner (TONY over TONY STARK defect). */
export function dedupeCaptionWords<T extends { text: string }>(items: T[], heroTexts: string[]): T[] {
  const hero = new Set(heroTexts.flatMap((t) => norm(t).split(" ").filter(Boolean)));
  const kept = items.filter((it) => !hero.has(norm(it.text)));
  return kept.length ? kept : items.slice(0, 1);
}
/** Transition ghost ban: hero exit is cut/whip, never crossfade ghost. */
export const transitionOk = (kind: string) => kind !== "crossfade" && kind !== "dissolve";
