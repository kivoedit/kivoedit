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
export const SUPPORTING_GRAPHIC_EVERY = 7.5;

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
