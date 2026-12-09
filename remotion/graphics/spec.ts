import { canvasFor, wrap } from "../../engine/ass";
import type { SubjectBox } from "../../engine/cutout";
import { parseValue, splitHook } from "../../engine/graphics";
import { introTitleY, introWindow } from "../../engine/intro";
import type { EDL, Graphic } from "../../engine/types";

/**
 * Where and when each motion graphic draws, worked out once from the edit (pure: the worker, the editor's preview and
 * the Remotion bundle all import it). Graphic.tsx draws a spec at any moment; the worker uses `band` to capture only
 * the rows a graphic uses and `motion` to capture a held picture once.
 *
 * Positions follow the libass graphics they replace (engine/graphics.ts graphicsEvents), so a graphic lands where it
 * always did: designs are 1080 px wide in portrait (1920 in landscape), scaled to the output.
 */

export type GraphicKind = "box" | "poster" | "cinema" | "marker" | "comic" | "intro" | "callout" | "number" | "list" | "emphasis" | "cta";

export interface GraphicSpec {
  kind: GraphicKind;
  /** On the edit's timeline (seconds). */
  start: number;
  end: number;
  W: number;
  H: number;
  /** Output px per design px for text and shapes (the canvas text scale included). */
  s: number;
  accent: string;
  /** The intro title's bar (the edit's neon colour when it has one). */
  bar: string;
  /** Anchor in output px; its meaning depends on the kind (top centre, centre, top left, bottom centre). */
  x: number;
  y: number;
  /** Text lines, already wrapped and cased. */
  lines: string[];
  kicker?: string;
  label?: string;
  title?: string;
  items?: string[];
  /** Poster and intro: the headline's size (CSS px) and line step (px). */
  size?: number;
  lineH?: number;
  /** Number: the value counted up to, and how long the count takes (s). */
  num?: { n: number; prefix: string; suffix: string; decimals: number; commas: boolean; count: number };
  /** List: seconds between items. */
  gap?: number;
  /** Intro: the block's layout (px). */
  block?: { kickerH: number; barGap: number; barH: number; barW: number };
  /** Rows the graphic ever draws in (output px), shadows and movement included. */
  band: { y: number; h: number };
  /** Seconds since the start during which the picture changes; between them it holds. */
  motion: Array<[number, number]>;
}

/** Text sizes in CSS px on the 1080-wide design: the libass size over the font's line height (engine/fonts.ts). */
export const SIZE = {
  hook: 98 / 1.4,
  callout: 72 / 1.4,
  number: 230 / 1.4,
  label: 56 / 1.4,
  list: 52 / 1.4,
  title: 60 / 1.4,
  emphasis: 210 / 1.4,
  cta: 70 / 1.4,
  kicker: 70 / 1.4,
  cinema: 150 / 1.2,
  marker: 108 / 1.4267578125,
  comic: 140 / 1.064,
  introKicker: 60,
};

/** How long each kind takes to leave (s). */
export const EXIT: Record<GraphicKind, number> = { box: 0.18, poster: 0.18, cinema: 0.32, marker: 0.2, comic: 0.16, intro: 0.14, callout: 0.18, number: 0.16, list: 0.16, emphasis: 0.15, cta: 0.15 };

/** Seconds between words that pop in one by one (box and comic hooks). */
export const WORD_STEP = 0.09;

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Graphics drawn by the libass layer instead (a plain bar gains nothing, and it changes on every frame). */
export const ASS_ONLY = new Set<Graphic["type"]>(["progress"]);

export function graphicSpecs(edl: EDL, graphics: Graphic[], introBox: SubjectBox | null = null): GraphicSpec[] {
  const cv = canvasFor(edl);
  const W = edl.width;
  const H = edl.height;
  const k = W / cv.w;
  const t = cv.text;
  const s = k * t;
  const h = cv.h;
  const portrait = cv.portrait;
  const captionsUp = edl.captions.enabled && edl.captions.position === "top";
  const centreY = portrait ? (edl.talking ? (captionsUp ? 0.62 : 0.15) : 0.4) : edl.talking ? 0.2 : 0.42;
  const intro = introWindow(edl);
  // Room around the drawing for overshoot, tilt and shadows.
  const M = 70 * s;
  const band = (top: number, bottom: number) => {
    const y0 = Math.max(0, Math.floor((top - M) / 2) * 2);
    const y1 = Math.min(H, Math.ceil((bottom + M) / 2) * 2);
    return y1 - y0 > H * 0.85 || y1 <= y0 ? { y: 0, h: H } : { y: y0, h: y1 - y0 };
  };
  const out: GraphicSpec[] = [];

  for (const g of graphics) {
    if (ASS_ONLY.has(g.type)) continue;
    const dur = g.end - g.start;
    if (!(dur > 0.15)) continue;
    const base = { start: r2(g.start), end: r2(g.end), W, H, s: r2(s * 1000) / 1000, accent: edl.accent, bar: edl.fx?.neon ?? edl.accent, lines: [] as string[] };
    const exit = (kind: GraphicKind): [number, number] => [r2(Math.max(0, dur - EXIT[kind])), r2(dur)];
    switch (g.type) {
      case "hook": {
        const hookTop = h * (portrait ? (captionsUp ? 0.27 : 0.15) : captionsUp ? 0.26 : 0.1) * k;
        if (intro && g.start >= intro.start - 0.2 && g.start < intro.end) {
          // The Character intro's title (engine/intro.ts): over the frozen frame, where the subject leaves room.
          const { kicker, title } = splitHook(g.text);
          const narrow = portrait ? 0 : 8;
          let fs = 200;
          let lines = wrap(title.toUpperCase(), 10 + narrow);
          if (lines.length > 2) {
            fs = 156;
            lines = wrap(title.toUpperCase(), 13 + narrow);
          }
          if (lines.length > 3) {
            fs = 124;
            lines = wrap(title.toUpperCase(), 16 + narrow);
          }
          const lineH = fs * 0.94 * s;
          const kickerH = kicker ? 84 * s : 0;
          const barGap = 30 * s;
          const barH = Math.max(6, 12 * s);
          const blockH = kickerH + lines.length * lineH + barGap + barH;
          const top = introTitleY(introBox, blockH / H) * H - blockH / 2;
          const last = 0.07 * (lines.length - 1) + 0.34;
          out.push({
            ...base,
            kind: "intro",
            x: r2(W / 2),
            y: r2(top),
            lines,
            ...(kicker ? { kicker: kicker.toUpperCase() } : {}),
            size: r2(fs * s),
            lineH: r2(lineH),
            block: { kickerH: r2(kickerH), barGap: r2(barGap), barH: r2(barH), barW: r2(W * (portrait ? 0.34 : 0.2)) },
            // The lines slam in from 2.5x: the first visible frame is about twice the line's height.
            band: band(top + kickerH - lineH * 0.6, top + blockH + lineH * 0.6),
            motion: [[0, r2(Math.max(0.34, last))], exit("intro")],
          });
          break;
        }
        const style = edl.hookStyle ?? "box";
        if (style === "poster") {
          const { kicker, title } = splitHook(g.text);
          let lines = wrap(title.toUpperCase(), portrait ? 12 : 22);
          let fs = 186;
          if (lines.length === 3) fs = 160;
          else if (lines.length > 3) {
            lines = wrap(title.toUpperCase(), portrait ? 16 : 28);
            fs = 138;
          }
          const top = h * (portrait ? (captionsUp ? 0.27 : 0.085) : captionsUp ? 0.26 : 0.07) * k;
          const kickerH = kicker ? 92 * s : 0;
          const lineH = fs * 0.93 * s;
          const lead = kicker ? 0.12 : 0;
          out.push({
            ...base,
            kind: "poster",
            x: r2(W / 2),
            y: r2(top),
            lines,
            ...(kicker ? { kicker } : {}),
            size: r2((fs * s) / 1.50537109375),
            lineH: r2(lineH),
            band: band(top, top + kickerH + lines.length * lineH + fs * s * 0.1),
            motion: [[0, r2(lead + (lines.length - 1) * 0.14 + 0.26)], exit("poster")],
          });
        } else if (style === "cinema") {
          const lines = wrap(g.text.toUpperCase(), portrait ? 18 : 30);
          out.push({ ...base, kind: "cinema", x: r2(W / 2), y: r2(hookTop), lines, band: band(hookTop, hookTop + lines.length * 150 * s * 1.03), motion: [[0, r2(dur)]] });
        } else if (style === "marker") {
          const lines = wrap(g.text, portrait ? 18 : 30);
          out.push({ ...base, kind: "marker", x: r2(W / 2), y: r2(hookTop), lines, band: band(hookTop, hookTop + lines.length * 108 * s + 40 * s), motion: [[0, 0.6], exit("marker")] });
        } else if (style === "comic") {
          const lines = wrap(g.text.toUpperCase(), portrait ? 16 : 26);
          const words = lines.join(" ").split(" ").length;
          const textH = lines.length * 140 * s;
          // The burst behind reaches past the words on every side.
          out.push({ ...base, kind: "comic", x: r2(W / 2), y: r2(hookTop), lines, band: band(hookTop - textH * 0.3, hookTop + textH * 1.3), motion: [[0, r2(Math.max(0.3, (words - 1) * WORD_STEP + 0.24))], exit("comic")] });
        } else {
          const lines = wrap(g.text.toUpperCase(), portrait ? 16 : 26);
          const words = lines.join(" ").split(" ").length;
          out.push({ ...base, kind: "box", x: r2(W / 2), y: r2(hookTop), lines, band: band(hookTop - 10 * s, hookTop + lines.length * 98 * s), motion: [[0, r2(Math.max(0.32, (words - 1) * WORD_STEP + 0.24))], exit("box")] });
        }
        break;
      }
      case "callout": {
        if (!g.text.trim()) break;
        const x = 80 * s;
        const y = h * (portrait ? (edl.talking ? (captionsUp ? 0.62 : 0.12) : 0.3) : 0.2) * k;
        out.push({ ...base, kind: "callout", x: r2(x), y: r2(y), lines: [g.text], band: band(y - 10 * s, y + 108 * s), motion: [[0, 0.42], exit("callout")] });
        break;
      }
      case "number": {
        const p = parseValue(g.value ?? "");
        if (!p) break;
        const y = h * centreY * k;
        const count = Math.min(0.55, dur * 0.4);
        const label = g.text ? g.text.toUpperCase() : undefined;
        const labelAt = count * 0.6;
        out.push({
          ...base,
          kind: "number",
          x: r2(W / 2),
          y: r2(y),
          lines: [],
          ...(label ? { label } : {}),
          num: { n: p.n, prefix: p.prefix, suffix: p.suffix, decimals: p.decimals, commas: p.commas, count: r2(count) },
          band: band(y - 140 * s, y + (label ? 230 : 140) * s),
          motion: [[0, r2(count + 0.26)], ...(label ? ([[r2(labelAt), r2(labelAt + 0.24)]] as Array<[number, number]>) : []), exit("number")],
        });
        break;
      }
      case "list": {
        const items = (g.items ?? []).filter((x) => x.trim());
        if (!items.length) break;
        const x = 90 * s;
        const y0 = h * (portrait ? (edl.talking ? 0.12 : 0.27) : 0.18) * k;
        const first = y0 + (g.text ? 110 * s : 0);
        const gap = Math.min(0.5, Math.max(0.25, (dur - 1) / Math.max(1, items.length)));
        out.push({
          ...base,
          kind: "list",
          x: r2(x),
          y: r2(y0),
          lines: [],
          ...(g.text ? { title: g.text.toUpperCase() } : {}),
          items,
          gap: r2(gap),
          band: band(y0, first + (items.length - 1) * 104 * s + 82 * s),
          motion: [[0, 0.2], ...items.map((_, i): [number, number] => [r2(0.3 + i * gap), r2(0.3 + i * gap + 0.34)]), exit("list")],
        });
        break;
      }
      case "emphasis": {
        if (!g.text.trim()) break;
        const y = h * centreY * k;
        out.push({ ...base, kind: "emphasis", x: r2(W / 2), y: r2(y), lines: [g.text.toUpperCase()], band: band(y - 160 * s, y + 160 * s), motion: [[0, 0.42], exit("emphasis")] });
        break;
      }
      case "cta": {
        if (!g.text.trim()) break;
        const y = h * (portrait ? 0.8 : 0.86) * k;
        const pulse: Array<[number, number]> = dur > 2.2 ? [[1.1, 1.5]] : [];
        out.push({ ...base, kind: "cta", x: r2(W / 2), y: r2(y), lines: [g.text], band: band(y - 150 * s, y), motion: [[0, 0.3], ...pulse, exit("cta")] });
        break;
      }
    }
  }
  return out;
}

/**
 * The frames (0-based, at `fps`, over `frames` frames) whose picture differs from the frame before: the first frame,
 * then any frame whose time span touches a moving stretch. Every other frame repeats the one before it.
 */
export function changingFrames(motion: Array<[number, number]>, fps: number, frames: number): number[] {
  const out: number[] = [];
  for (let f = 0; f < frames; f++) {
    if (f === 0) {
      out.push(0);
      continue;
    }
    const a = (f - 1) / fps;
    const b = f / fps;
    if (motion.some(([m0, m1]) => a < m1 && b > m0)) out.push(f);
  }
  return out;
}
