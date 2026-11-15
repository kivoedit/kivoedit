import { fontName, styleFont } from "./fonts";
import { canvasFor, dialogue, escapeText, inlineColor, styleLine, wrap, type Canvas } from "./ass";
import type { EDL, Graphic, GraphicsLevel, Word } from "./types";
import { clamp } from "./util";

/**
 * Motion graphics, rendered as animated ASS over the video (sharp at any resolution, no extra render pass):
 *  hook      kinetic headline, words pop in one by one on an accent box
 *  callout   lower-third label that slides in (place, name, "Day 1")
 *  number    big number that counts up, with a label ("10,000 · steps")
 *  list      numbered items that appear one by one
 *  emphasis  one giant word with an impact shake ("WAIT", "BOOM")
 *  cta       end card ("Follow for part 2")
 *  progress  retention bar across the top for the whole video
 * Fonts come from engine/fonts.ts (bundled Poppins Black; platform display font as a fallback).
 */
/** Motion-graphics font: bundled Poppins Black (same on every machine), else the platform display font. */
const graphicsFont = () => styleFont("Poppins Black", "display");
const INK = "#111111";
const WHITE = "#FFFFFF";

const LIMITS: Record<Exclude<GraphicsLevel, "off">, number> = { subtle: 3, rich: 7 };
const MIN_DUR: Record<Graphic["type"], number> = { hook: 1.4, callout: 1.4, number: 1.3, list: 2, emphasis: 0.7, cta: 1.5, progress: 1 };
const CENTER = new Set<Graphic["type"]>(["number", "emphasis", "list"]);

/* ---------------- rules (no AI) ---------------- */

const NUM_RE = /^[$₹€£]?\d[\d,.]*(k|m|b|%|x|\+)?$/i;
const STOP = new Set(["the", "a", "an", "and", "of", "to", "in", "on", "for", "is", "it", "that", "my", "i", "we", "you", "before", "after", "per", "every", "by", "with", "at", "from", "than", "about", "around", "this", "today", "so", "then"]);
const clean = (t: string) => t.replace(/^[“"']+|[.,!?;:"”']+$/g, "");

/** Graphics Volt can place without AI: spoken numbers become count-ups; "rich" adds a progress bar and an end card. */
export function rulesGraphics(duration: number, words: Word[], level: GraphicsLevel): Graphic[] {
  if (level === "off") return [];
  const out: Graphic[] = [];
  let last = -10;
  for (let i = 0; i < words.length && out.length < (level === "rich" ? 3 : 2); i++) {
    const w = words[i]!;
    const value = clean(w.text);
    if (!NUM_RE.test(value) || Number(value.replace(/[^\d.]/g, "")) < 2) continue;
    if (w.start - last < 4 || w.start > duration - 1.4) continue;
    // Label = the next one or two words, stopping at the first filler/preposition ("10,000 steps before 9am" -> "steps").
    const labelWords: string[] = [];
    for (const x of words.slice(i + 1, i + 3)) {
      const s = clean(x.text);
      if (!s || STOP.has(s.toLowerCase()) || NUM_RE.test(s)) break;
      labelWords.push(s);
      if (/[.,!?]$/.test(x.text)) break;
    }
    const label = labelWords.join(" ");
    out.push({ type: "number", start: w.start, end: Math.min(duration, w.start + 1.9), text: label, value });
    last = w.start;
  }
  if (level === "rich") {
    out.push({ type: "progress", start: 0, end: duration, text: "" });
    if (duration >= 10) out.push({ type: "cta", start: duration - 2.2, end: duration, text: "Follow for more" });
  }
  return out;
}

/** Clamp, de-overlap and cap graphics so the screen never gets cluttered. */
export function sanitizeGraphics(graphics: Graphic[], duration: number, level: GraphicsLevel): Graphic[] {
  if (level === "off") return [];
  const sorted = graphics
    .map((g) => ({
      ...g,
      text: escapeText(g.text ?? "").slice(0, 80),
      value: g.value ? escapeText(g.value).slice(0, 16) : undefined,
      items: g.items?.map((i) => escapeText(i).slice(0, 42)).filter(Boolean).slice(0, 5),
      start: clamp(g.start, 0, duration),
      end: clamp(g.end, 0, duration),
    }))
    .map((g) => (g.end - g.start < MIN_DUR[g.type] ? { ...g, end: Math.min(duration, g.start + MIN_DUR[g.type]) } : g))
    .filter((g) => g.end - g.start >= 0.5)
    .filter((g) => (g.type === "number" ? Boolean(g.value) : g.type === "list" ? Boolean(g.items?.length) : g.type === "progress" ? true : Boolean(g.text)))
    .sort((a, b) => a.start - b.start);

  const out: Graphic[] = [];
  let count = 0;
  for (const g of sorted) {
    if (g.type === "progress") {
      if (!out.some((x) => x.type === "progress")) out.push({ ...g, start: 0, end: duration });
      continue;
    }
    if (count >= LIMITS[level]) continue;
    // Never two centre graphics, two hooks or two callouts on screen at once.
    const clash = out.some(
      (x) => x.start < g.end && g.start < x.end && (x.type === g.type || (CENTER.has(x.type) && CENTER.has(g.type))),
    );
    if (clash) continue;
    out.push(g);
    count++;
  }
  return out;
}

/* ---------------- rendering ---------------- */

function parseValue(v: string) {
  const m = v.match(/^([^\d]*)([\d][\d,]*\.?\d*)(.*)$/);
  if (!m) return null;
  const raw = m[2]!;
  const decimals = raw.includes(".") ? raw.split(".")[1]!.length : 0;
  return { prefix: m[1]!, n: Number(raw.replace(/,/g, "")), suffix: m[3]!, decimals, commas: raw.includes(",") };
}

function formatNumber(n: number, p: NonNullable<ReturnType<typeof parseValue>>) {
  const fixed = n.toFixed(p.decimals);
  const out = p.commas ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals }) : fixed;
  return `${p.prefix}${out}${p.suffix}`;
}

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const ms = (s: number) => Math.round(s * 1000);

export function graphicsStyles(cv: Canvas, accent: string): string[] {
  const FONT_NAME = graphicsFont();
  const t = cv.text;
  return [
    styleLine({ name: "GHook", font: FONT_NAME, size: 82 * t, color: INK, outlineColor: accent, box: true, outline: 22 * t, shadow: 0, alignment: 8 }),
    styleLine({ name: "GCallout", font: FONT_NAME, size: 62 * t, color: INK, outlineColor: WHITE, box: true, outline: 16 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GNumber", font: FONT_NAME, size: 230 * t, color: accent, outlineColor: "#000000", outline: 9 * t, shadow: 6 * t, backColor: "#000000", backAlpha: 0x60, alignment: 5 }),
    styleLine({ name: "GLabel", font: FONT_NAME, size: 56 * t, color: WHITE, outlineColor: "#000000", outlineAlpha: 0x30, box: true, outline: 14 * t, shadow: 0, alignment: 5 }),
    styleLine({ name: "GList", font: FONT_NAME, size: 52 * t, color: INK, outlineColor: WHITE, box: true, outline: 15 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GListNum", font: FONT_NAME, size: 52 * t, color: INK, outlineColor: accent, box: true, outline: 15 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GTitle", font: FONT_NAME, size: 60 * t, color: WHITE, outlineColor: "#000000", outline: 7 * t, shadow: 3 * t, alignment: 7 }),
    styleLine({ name: "GEmph", font: FONT_NAME, size: 210 * t, color: WHITE, outlineColor: accent, outline: 12 * t, shadow: 8 * t, backColor: "#000000", backAlpha: 0x50, alignment: 5 }),
    styleLine({ name: "GCta", font: FONT_NAME, size: 70 * t, color: INK, outlineColor: accent, box: true, outline: 22 * t, shadow: 0, alignment: 2 }),
    styleLine({ name: "GBar", font: fontName("sans"), size: 20, color: accent, outlineColor: "#000000", outline: 0, shadow: 0, alignment: 7, marginL: 0, marginR: 0 }),
  ];
}

/** Dialogue events for every graphic. Layers 4+ sit above the captions. */
export function graphicsEvents(edl: EDL, graphics: Graphic[]): string[] {
  const cv = canvasFor(edl);
  const { w, h, text: t } = cv;
  const ev: string[] = [];
  const accent = edl.accent;

  for (const g of graphics) {
    const dur = g.end - g.start;
    switch (g.type) {
      case "hook": {
        const lines = wrap(g.text.toUpperCase(), cv.portrait ? 16 : 26);
        const y = Math.round(h * (cv.portrait ? 0.15 : 0.1));
        let i = 0;
        const body = lines
          .map((line) =>
            line
              .split(" ")
              .map((word) => {
                const at = i++ * 90;
                return `{\\alpha&HFF&\\t(${at},${at + 70},\\alpha&H00&)}${word}`;
              })
              .join(" "),
          )
          .join("\\N");
        ev.push(dialogue(5, g.start, g.end, "GHook", `{\\an8\\pos(${w / 2},${y})\\frz-2\\fscx72\\fscy72\\t(0,170,\\fscx104\\fscy104)\\t(170,260,\\fscx100\\fscy100)\\fad(0,180)}${body}`));
        break;
      }
      case "callout": {
        const x = Math.round(80 * t);
        const y = Math.round(h * (cv.portrait ? 0.3 : 0.2));
        ev.push(dialogue(5, g.start, g.end, "GCallout", `{\\an7\\move(${x - Math.round(140 * t)},${y},${x},${y},0,260)\\fad(140,180)}${g.text}`));
        // Accent bar to the left of the label.
        const bh = Math.round(66 * t);
        const bw = Math.round(14 * t);
        ev.push(
          dialogue(5, g.start, g.end, "GBar", `{\\an7\\move(${x - Math.round(176 * t)},${y - Math.round(10 * t)},${x - Math.round(36 * t)},${y - Math.round(10 * t)},0,260)\\fad(140,180)\\p1}m 0 0 l ${bw} 0 ${bw} ${bh} 0 ${bh}{\\p0}`),
        );
        break;
      }
      case "number": {
        const p = parseValue(g.value ?? "");
        if (!p) break;
        const x = w / 2;
        const y = Math.round(h * (cv.portrait ? 0.4 : 0.42));
        const count = Math.min(0.55, dur * 0.4);
        const steps = 14;
        for (let k = 0; k < steps; k++) {
          const s0 = g.start + (k / steps) * count;
          const s1 = g.start + ((k + 1) / steps) * count;
          ev.push(dialogue(6, s0, s1, "GNumber", `{\\an5\\pos(${x},${y})}${formatNumber(p.n * easeOut(k / steps), p)}`));
        }
        ev.push(
          dialogue(6, g.start + count, g.end, "GNumber", `{\\an5\\pos(${x},${y})\\t(0,110,\\fscx114\\fscy114)\\t(110,240,\\fscx100\\fscy100)\\fad(0,160)}${formatNumber(p.n, p)}`),
        );
        if (g.text) {
          const ly = y + Math.round(170 * t);
          ev.push(dialogue(6, g.start + count * 0.6, g.end, "GLabel", `{\\an5\\move(${x},${ly + Math.round(30 * t)},${x},${ly},0,220)\\fad(160,160)}${g.text.toUpperCase()}`));
        }
        break;
      }
      case "list": {
        const items = g.items ?? [];
        const x = Math.round(90 * t);
        let y = Math.round(h * (cv.portrait ? 0.27 : 0.18));
        if (g.text) {
          ev.push(dialogue(6, g.start, g.end, "GTitle", `{\\an7\\pos(${x},${y})\\fad(160,160)}${g.text.toUpperCase()}`));
          y += Math.round(110 * t);
        }
        const gap = Math.min(0.5, Math.max(0.25, (dur - 1) / Math.max(1, items.length)));
        items.forEach((item, i) => {
          const s = g.start + 0.3 + i * gap;
          const iy = y + Math.round(i * 104 * t);
          const slide = `\\move(${x - Math.round(60 * t)},${iy},${x},${iy},0,200)\\fad(140,160)`;
          ev.push(dialogue(6, s, g.end, "GListNum", `{\\an7${slide}}${i + 1}`));
          const tx = x + Math.round(92 * t);
          ev.push(dialogue(6, s, g.end, "GList", `{\\an7\\move(${tx - Math.round(60 * t)},${iy},${tx},${iy},0,200)\\fad(140,160)}${item}`));
        });
        break;
      }
      case "emphasis": {
        const y = Math.round(h * 0.42);
        ev.push(
          dialogue(
            6,
            g.start,
            g.end,
            "GEmph",
            `{\\an5\\pos(${w / 2},${y})\\fscx40\\fscy40\\t(0,110,\\fscx118\\fscy118)\\t(110,220,\\fscx100\\fscy100)\\t(220,280,\\frz6)\\t(280,340,\\frz-5)\\t(340,400,\\frz0)\\fad(0,150)}${g.text.toUpperCase()}`,
          ),
        );
        break;
      }
      case "cta": {
        const y = Math.round(h * (cv.portrait ? 0.8 : 0.86));
        ev.push(dialogue(5, g.start, g.end, "GCta", `{\\an2\\pos(${w / 2},${y})\\fscx60\\fscy60\\t(0,180,\\fscx106\\fscy106)\\t(180,280,\\fscx100\\fscy100)\\fad(80,0)}${g.text}`));
        break;
      }
      case "progress": {
        const bh = Math.max(6, Math.round(10 * t));
        const shape = `m 0 0 l ${w} 0 ${w} ${bh} 0 ${bh}`;
        ev.push(dialogue(4, g.start, g.end, "GBar", `{\\an7\\pos(0,0)\\c${inlineColor("#000000")}\\alpha&H90&\\p1}${shape}{\\p0}`));
        ev.push(dialogue(4, g.start, g.end, "GBar", `{\\an7\\pos(0,0)\\fscx0\\t(0,${ms(dur)},\\fscx100)\\p1}${shape}{\\p0}`));
        break;
      }
    }
  }
  return ev;
}
