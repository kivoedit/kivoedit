import { assSizeFactor, fontName, styleFont } from "./fonts";
import { canvasFor, dialogue, escapeText, inlineColor, styleLine, wrap, type Canvas } from "./ass";
import type { SubjectBox } from "./cutout";
import { introTitleY, introWindow } from "./intro";
import type { EDL, Graphic, GraphicsLevel, Word } from "./types";
import { clamp } from "./num";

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

// Not counting the progress bar. "subtle" leaves room for a hook plus three point labels (a typical 3-tips video).
const LIMITS: Record<Exclude<GraphicsLevel, "off">, number> = { subtle: 4, rich: 7 };
/** On longer videos, at most one graphic every this many seconds (never fewer than LIMITS). */
const SPACING: Record<Exclude<GraphicsLevel, "off">, number> = { subtle: 18, rich: 9 };
const MIN_DUR: Record<Graphic["type"], number> = { hook: 1.4, callout: 1.4, number: 1.3, list: 2, emphasis: 0.7, cta: 1.5, progress: 1 };
const CENTER = new Set<Graphic["type"]>(["number", "emphasis", "list"]);

/* ---------------- rules (no AI) ---------------- */

const NUM_RE = /^[$₹€£]?\d[\d,.]*(k|m|b|%|x|\+)?$/i;
const STOP = new Set(["the", "a", "an", "and", "of", "to", "in", "on", "for", "is", "it", "that", "my", "i", "we", "you", "before", "after", "per", "every", "by", "with", "at", "from", "than", "about", "around", "this", "today", "so", "then"]);
const clean = (t: string) => t.replace(/^[“"']+|[.,!?;:"”']+$/g, "");

/** Graphics KivoEdit can place without AI: spoken numbers become count-ups; "rich" adds a progress bar and an end card. */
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

/**
 * Clamp, de-overlap and cap graphics so the screen never gets cluttered. `talking`: labels, numbers, lists and emphasis
 * share the top band on talking videos, so they never overlap there. `dense`: a designed look, which puts a beat on
 * every key phrase (they arrive already one at a time). Any other field on a graphic is kept, so a caller can tell which
 * of its graphics survived (lib/timeline-ops.ts).
 */
export function sanitizeGraphics<G extends Graphic>(graphics: G[], duration: number, level: GraphicsLevel, talking = false, dense = false): G[] {
  if (level === "off") return [];
  const minDur = (t: Graphic["type"]) => (dense && t !== "hook" && t !== "cta" && t !== "progress" ? Math.min(MIN_DUR[t], 0.9) : MIN_DUR[t]);
  const limit = dense ? Math.max(LIMITS[level], Math.ceil(duration / 2) + 3) : Math.max(LIMITS[level], Math.round(duration / SPACING[level]));
  const sorted = graphics
    .map((g) => ({
      ...g,
      text: escapeText(g.text ?? "").slice(0, 80),
      value: g.value ? escapeText(g.value).slice(0, 16) : undefined,
      items: g.items?.map((i) => escapeText(i).slice(0, 42)).filter(Boolean).slice(0, 5),
      start: clamp(g.start, 0, duration),
      end: clamp(g.end, 0, duration),
    }))
    .map((g) => (g.end - g.start < minDur(g.type) ? { ...g, end: Math.min(duration, g.start + minDur(g.type)) } : g))
    .filter((g) => g.end - g.start >= 0.5)
    .filter((g) => (g.type === "number" ? Boolean(g.value) : g.type === "list" ? Boolean(g.items?.length) : g.type === "progress" ? true : Boolean(g.text)))
    .sort((a, b) => a.start - b.start);

  const out: G[] = [];
  // The hook owns the opening: nothing else pops up while it's on screen. A place label waits for it to finish;
  // numbers and emphasis words are tied to the moment they're said, so they're dropped instead.
  const hookEnd = sorted.find((g) => g.type === "hook" && g.start < 1)?.end ?? 0;
  for (const raw of sorted) {
    let g = raw;
    if (g.type === "progress") {
      if (!out.some((x) => x.type === "progress")) out.push({ ...g, start: 0, end: duration });
      continue;
    }
    if (g.type !== "hook" && g.type !== "cta" && g.start < hookEnd) {
      const len = Math.max(g.end - g.start, minDur(g.type));
      if (g.type !== "callout" || hookEnd + 0.15 + len > duration) continue;
      g = { ...g, start: hookEnd + 0.15, end: hookEnd + 0.15 + len };
    }
    // Never two centre graphics, two hooks or two callouts on screen at once (on talking videos, nothing in the top band).
    const band = (type: Graphic["type"]) => CENTER.has(type) || (talking && type === "callout");
    const clash = out.some((x) => x.start < g.end && g.start < x.end && (x.type === g.type || (band(x.type) && band(g.type))));
    if (clash) continue;
    out.push(g);
  }
  // Over the cap: the hook and the call to action stay, and the rest are thinned evenly over the video (keeping the
  // first ones put every graphic of a long video in its first twenty seconds).
  const counted = out.filter((g) => g.type !== "progress");
  if (counted.length <= limit) return out;
  const keep = new Set(counted.filter((g) => g.type === "hook" || g.type === "cta"));
  const rest = counted.filter((g) => !keep.has(g));
  const n = Math.max(0, limit - keep.size);
  for (let k = 0; k < n; k++) {
    const target = ((k + 0.5) / n) * duration;
    let best: G | null = null;
    for (const g of rest) if (!keep.has(g) && (!best || Math.abs(g.start - target) < Math.abs(best.start - target))) best = g;
    if (best) keep.add(best);
  }
  return out.filter((g) => g.type === "progress" || keep.has(g));
}

/* ---------------- rendering ---------------- */

const KICKER_WORDS = new Set(
  "how to why what when the my a an this that your our i we you day of in on for with best top build make use get stop start own things ways tips reasons secrets only just is are was it its it's real new first".split(" "),
);

/**
 * Poster hooks: the small lead-in words become a handwritten kicker, the rest the headline —
 * "3 things I wish I knew" → "3 things" / I WISH I KNEW; "how to study smarter" → "how to" / STUDY SMARTER.
 * Short or punchy hooks ("HEAVY LEG DAY") stay headline-only.
 */
export function splitHook(text: string): { kicker: string; title: string } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 3) return { kicker: "", title: text.trim() };
  let k = 0;
  // A leading number takes its noun with it ("3 things", "ten ways").
  if (/^(\d|one$|two$|three$|four$|five$|six$|seven$|eight$|nine$|ten$)/i.test(words[0]!)) k = 2;
  else while (k < 3 && k < words.length - 1 && KICKER_WORDS.has(words[k]!.toLowerCase().replace(/[^a-z']/g, ""))) k++;
  if (k === 0 || k >= words.length) return { kicker: "", title: text.trim() };
  return { kicker: words.slice(0, k).join(" ").toLowerCase(), title: words.slice(k).join(" ") };
}

export function parseValue(v: string) {
  const m = v.match(/^([^\d]*)([\d][\d,]*\.?\d*)(.*)$/);
  if (!m) return null;
  const raw = m[2]!;
  const decimals = raw.includes(".") ? raw.split(".")[1]!.length : 0;
  return { prefix: m[1]!, n: Number(raw.replace(/,/g, "")), suffix: m[3]!, decimals, commas: raw.includes(",") };
}

export function formatNumber(n: number, p: NonNullable<ReturnType<typeof parseValue>>) {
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
    styleLine({ name: "GHook", font: FONT_NAME, size: 98 * t, color: INK, outlineColor: accent, box: true, outline: 22 * t, shadow: 0, alignment: 8 }),
    // Labels read at a glance on a phone: about the size of the app's own text stickers.
    styleLine({ name: "GCallout", font: FONT_NAME, size: 72 * t, color: INK, outlineColor: WHITE, box: true, outline: 18 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GNumber", font: FONT_NAME, size: 230 * t, color: accent, outlineColor: "#000000", outline: 9 * t, shadow: 6 * t, backColor: "#000000", backAlpha: 0x60, alignment: 5 }),
    styleLine({ name: "GLabel", font: FONT_NAME, size: 56 * t, color: WHITE, outlineColor: "#000000", outlineAlpha: 0x30, box: true, outline: 14 * t, shadow: 0, alignment: 5 }),
    styleLine({ name: "GList", font: FONT_NAME, size: 52 * t, color: INK, outlineColor: WHITE, box: true, outline: 15 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GListNum", font: FONT_NAME, size: 52 * t, color: INK, outlineColor: accent, box: true, outline: 15 * t, shadow: 0, alignment: 7 }),
    styleLine({ name: "GTitle", font: FONT_NAME, size: 60 * t, color: WHITE, outlineColor: "#000000", outline: 7 * t, shadow: 3 * t, alignment: 7 }),
    styleLine({ name: "GEmph", font: FONT_NAME, size: 210 * t, color: WHITE, outlineColor: accent, outline: 12 * t, shadow: 8 * t, backColor: "#000000", backAlpha: 0x50, alignment: 5 }),
    styleLine({ name: "GCta", font: FONT_NAME, size: 70 * t, color: INK, outlineColor: accent, box: true, outline: 22 * t, shadow: 0, alignment: 2 }),
    styleLine({ name: "GBar", font: fontName("sans"), size: 20, color: accent, outlineColor: "#000000", outline: 0, shadow: 0, alignment: 7, marginL: 0, marginR: 0 }),
    // Hook variants: creator poster (kicker + headline), wide cinematic title, handwritten vlog title, comic-book title.
    // Display faces ship in one weight: bold: false stops libass faking a wider, blurrier "bold" of them.
    styleLine({ name: "GHookPoster", font: styleFont("Anton", "display"), size: 186 * t, color: accent, outlineColor: "#000000", outline: 7 * t, shadow: 7 * t, alignment: 8, bold: false }),
    styleLine({ name: "GHookKicker", font: styleFont("Poppins ExtraBold", "display"), size: 70 * t, color: WHITE, outlineColor: "#000000", outline: 4 * t, shadow: 4 * t, alignment: 8, bold: false }),
    styleLine({ name: "GHookCinema", font: styleFont("Bebas Neue", "display"), size: 150 * t, color: WHITE, outlineColor: "#000000", outline: 0, shadow: 3 * t, spacing: 9 * t, alignment: 8, bold: false }),
    styleLine({ name: "GHookMarker", font: styleFont("Permanent Marker", "display"), size: 108 * t, color: WHITE, outlineColor: "#000000", outline: 4 * t, shadow: 5 * t, alignment: 8, bold: false }),
    styleLine({ name: "GHookComic", font: styleFont("Bangers", "display"), size: 140 * t, color: accent, outlineColor: "#000000", outline: 8 * t, shadow: 7 * t, spacing: 2 * t, alignment: 8, bold: false }),
    // Character intro title: a huge condensed name over the frozen frame, and a small tracked line above it.
    styleLine({ name: "GIntro", font: styleFont("Anton", "display"), size: 200 * t * assSizeFactor(styleFont("Anton", "display")), color: WHITE, outlineColor: "#000000", outlineAlpha: 0x50, outline: 4 * t, shadow: 8 * t, backColor: "#000000", backAlpha: 0x40, spacing: 2 * t, alignment: 5, bold: false }),
    styleLine({ name: "GIntroKicker", font: styleFont("Poppins ExtraBold", "display"), size: 60 * t * assSizeFactor(styleFont("Poppins ExtraBold", "display")), color: WHITE, outlineColor: "#000000", outlineAlpha: 0x50, outline: 3 * t, shadow: 4 * t, spacing: 8 * t, alignment: 5, bold: false }),
  ];
}

/**
 * The Character intro's title (engine/intro.ts): the hook's words slam in over the frozen frame, line by line, with a
 * jolt, a small kicker line above and a bar in the edit's accent wiping out under them. It goes where the subject
 * leaves room.
 */
function introTitle(edl: EDL, g: Graphic, cv: Canvas, box: SubjectBox | null): string[] {
  const { w, h, text: t } = cv;
  const { kicker, title } = splitHook(g.text);
  const narrow = cv.portrait ? 0 : 8;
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
  const lineH = Math.round(fs * 0.94 * t);
  const kickerH = kicker ? Math.round(84 * t) : 0;
  const barGap = Math.round(30 * t);
  const barH = Math.max(6, Math.round(12 * t));
  const blockH = kickerH + lines.length * lineH + barGap + barH;
  const top = Math.round(introTitleY(box, blockH / h) * h - blockH / 2);
  const x = Math.round(w / 2);
  const ev: string[] = [];
  // Sizes are the letters' em: libass folds the font's line height into its own size.
  const size = fs === 200 ? "" : `\\fs${Math.round(fs * t * assSizeFactor(styleFont("Anton", "display")))}`;
  if (kicker) ev.push(dialogue(6, g.start, g.end, "GIntroKicker", `{\\an5\\pos(${x},${top + Math.round(kickerH / 2)})\\alpha&HFF&\\t(150,280,\\alpha&H00&)\\fad(0,140)}${kicker.toUpperCase()}`));
  lines.forEach((line, i) => {
    const y = top + kickerH + i * lineH + Math.round(lineH / 2);
    ev.push(
      dialogue(
        6,
        g.start + i * 0.07,
        g.end,
        "GIntro",
        `{\\an5\\pos(${x},${y})${size}\\fax-0.08\\fscx250\\fscy250\\alpha&HFF&\\t(0,90,\\alpha&H00&\\fscx94\\fscy94)\\t(90,170,\\fscx100\\fscy100)\\t(170,215,\\frz2)\\t(215,260,\\frz-1.5)\\t(260,300,\\frz0)\\fad(0,140)}${line}`,
      ),
    );
  });
  const barW = Math.round(w * (cv.portrait ? 0.34 : 0.2));
  const barY = top + kickerH + lines.length * lineH + barGap + Math.round(barH / 2);
  const bar = edl.fx?.neon ?? edl.accent;
  ev.push(dialogue(6, g.start, g.end, "GBar", `{\\an5\\pos(${x},${barY})\\c${inlineColor(bar)}\\fscx0\\t(150,330,\\fscx100)\\fad(0,140)\\p1}m 0 0 l ${barW} 0 ${barW} ${barH} 0 ${barH}{\\p0}`));
  return ev;
}

/** Dialogue events for every graphic. Layers 4+ sit above the captions. `introBox` = where a Character intro's subject is. */
export function graphicsEvents(edl: EDL, graphics: Graphic[], extras: { introBox?: SubjectBox | null } = {}): string[] {
  const cv = canvasFor(edl);
  const { w, h, text: t } = cv;
  const ev: string[] = [];
  const accent = edl.accent;
  const intro = introWindow(edl);
  // Big centre graphics (numbers, emphasis words) sit mid-frame on montages; on talking videos that's the speaker's
  // face, so they move to the top band (or the lower band when the captions are up there).
  const captionsUp = edl.captions.enabled && edl.captions.position === "top";
  const centreY = cv.portrait ? (edl.talking ? (captionsUp ? 0.62 : 0.15) : 0.4) : edl.talking ? 0.2 : 0.42;

  for (const g of graphics) {
    const dur = g.end - g.start;
    switch (g.type) {
      case "hook": {
        // The hook that lands on a Character intro's freeze is its title.
        if (intro && g.start >= intro.start - 0.2 && g.start < intro.end) {
          ev.push(...introTitle(edl, g, cv, extras.introBox ?? null));
          break;
        }
        const lines = wrap(g.text.toUpperCase(), cv.portrait ? 12 : 22); // banner <=86% width with margins
        // Captions moved to the top take the hook's usual place, so the hook sits below them.
        const captionsOnTop = edl.captions.enabled && edl.captions.position === "top";
        const y = Math.round(h * (cv.portrait ? (captionsOnTop ? 0.27 : 0.15) : captionsOnTop ? 0.26 : 0.1));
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
        const style = edl.hookStyle ?? "box";
        const ms = Math.round(dur * 1000);
        if (style === "poster") {
          // Small handwritten kicker, then the headline punches in line by line (huge, condensed, accent colour).
          const { kicker, title } = splitHook(g.text);
          // Up to 2 lines at full size, 3 stacked lines a little smaller, anything longer smaller still.
          let lines = wrap(title.toUpperCase(), cv.portrait ? 12 : 22);
          let fs = 186;
          if (lines.length === 3) fs = 160;
          else if (lines.length > 3) {
            lines = wrap(title.toUpperCase(), cv.portrait ? 16 : 28);
            fs = 138;
          }
          const size = fs === 186 ? "" : `\\fs${Math.round(fs * t)}`;
          const lineH = Math.round(fs * 0.93 * t);
          let top = Math.round(h * (cv.portrait ? (captionsOnTop ? 0.27 : 0.085) : captionsOnTop ? 0.26 : 0.07));
          if (kicker) {
            ev.push(dialogue(5, g.start, g.end, "GHookKicker", `{\\an8\\pos(${w / 2},${top})\\frz-3\\alpha&HFF&\\t(0,160,\\alpha&H00&)\\fad(0,180)}${kicker}`));
            top += Math.round(92 * t);
          }
          lines.forEach((line, i) => {
            const at = (kicker ? 0.12 : 0) + i * 0.14;
            ev.push(
              dialogue(5, g.start + at, g.end, "GHookPoster", `{\\an8\\pos(${w / 2},${top + i * lineH})${size}\\fscx72\\fscy72\\t(0,150,\\fscx106\\fscy106)\\t(150,240,\\fscx100\\fscy100)\\fad(0,180)}${line}`),
            );
          });
        } else if (style === "cinema") {
          // Slow fade and drift: a film title, not a sticker.
          const plain = wrap(g.text.toUpperCase(), cv.portrait ? 18 : 30).join("\\N");
          ev.push(dialogue(5, g.start, g.end, "GHookCinema", `{\\an8\\pos(${w / 2},${y})\\fad(320,320)\\fscx96\\fscy96\\t(0,${ms},\\fscx103\\fscy103)}${plain}`));
        } else if (style === "marker") {
          const plain = wrap(g.text, cv.portrait ? 18 : 30).join("\\N");
          ev.push(dialogue(5, g.start, g.end, "GHookMarker", `{\\an8\\pos(${w / 2},${y})\\frz-4\\fscx70\\fscy70\\t(0,180,\\fscx106\\fscy106)\\t(180,280,\\fscx100\\fscy100)\\fad(0,200)}${plain}`));
        } else if (style === "comic") {
          ev.push(dialogue(5, g.start, g.end, "GHookComic", `{\\an8\\pos(${w / 2},${y})\\frz-3\\fscx40\\fscy40\\t(0,140,\\fscx115\\fscy115)\\t(140,240,\\fscx100\\fscy100)\\fad(0,160)}${body}`));
        } else {
          const longest = Math.max(...lines.map((l) => l.length), 1);
          const capScale = Math.min(100, Math.floor((0.86 * w * 100) / (longest * 0.58 * 98 * t + 44 * t)));
          ev.push(dialogue(5, g.start, g.end, "GHook", `{\\an8\\pos(${w / 2},${y})\\frz-2\\fscx${Math.round(capScale * 0.72)}\\fscy${Math.round(capScale * 0.72)}\\t(0,170,\\fscx${capScale}\\fscy${capScale})\\fad(0,180)}${body}`));
        }
        break;
      }
      case "callout": {
        const x = Math.round(80 * t);
        const y = Math.round(h * (cv.portrait ? (edl.talking ? (captionsUp ? 0.62 : 0.12) : 0.3) : 0.2));
        ev.push(dialogue(5, g.start, g.end, "GCallout", `{\\an7\\move(${x - Math.round(140 * t)},${y},${x},${y},0,260)\\fad(140,180)}${g.text}`));
        // Accent bar to the left of the label.
        const bh = Math.round(77 * t);
        const bw = Math.round(16 * t);
        ev.push(
          dialogue(5, g.start, g.end, "GBar", `{\\an7\\move(${x - Math.round(176 * t)},${y - Math.round(10 * t)},${x - Math.round(36 * t)},${y - Math.round(10 * t)},0,260)\\fad(140,180)\\p1}m 0 0 l ${bw} 0 ${bw} ${bh} 0 ${bh}{\\p0}`),
        );
        break;
      }
      case "number": {
        const p = parseValue(g.value ?? "");
        if (!p) break;
        const x = w / 2;
        const y = Math.round(h * centreY);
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
        let y = Math.round(h * (cv.portrait ? (edl.talking ? 0.12 : 0.27) : 0.18));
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
        const y = Math.round(h * centreY);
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
