import { canvasFor, dialogue, escapeText, EVENT_FORMAT, inlineColor, STYLE_FORMAT, styleLine } from "./ass";
import { CAPTION_STYLES } from "./captionStyles";
import { lookSays } from "./design";
import { assSizeFactor, fontName, hasBundledFont, styleFont } from "./fonts";
import type { SubjectBox } from "./cutout";
import { graphicsEvents, graphicsStyles } from "./graphics";
import { shotDuration, type CaptionEdit, type ClipAnalysis, type EDL, type TimelineWord, type Word } from "./types";

export { assColor } from "./ass";

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Map each clip's transcript onto the output timeline (only for shots whose original audio is audible).
 * Words the user corrected in the transcript editor replace the recognised text; text "" removes the word.
 */
export function timelineWords(edl: Pick<EDL, "shots">, analyses: Pick<ClipAnalysis, "assetId" | "words">[], edits: CaptionEdit[] = []): TimelineWord[] {
  const fixes = new Map(edits.map((e) => [`${e.assetId}@${Math.round(e.start * 100)}`, e.text]));
  const out: TimelineWord[] = [];
  let t = 0;
  for (const shot of edl.shots) {
    const dur = shotDuration(shot);
    if (shot.keepAudio) {
      const words = analyses.find((a) => a.assetId === shot.assetId)?.words ?? [];
      for (const w of words) {
        const mid = (w.start + w.end) / 2;
        if (mid < shot.in || mid > shot.out) continue;
        const start = t + Math.max(0, w.start - shot.in) / shot.speed;
        const end = t + Math.min(shot.out - shot.in, w.end - shot.in) / shot.speed;
        const fixed = fixes.get(`${shot.assetId}@${Math.round(w.start * 100)}`);
        const text = (fixed ?? w.text).trim();
        if (end > start && text) out.push({ text, start: r3(start), end: r3(end), assetId: shot.assetId, src: r3(w.start) });
      }
    }
    t += dur;
  }
  return out;
}

interface Chunk {
  words: Word[];
  end: number;
}

/** `maxChars`: a chunk also ends before it would get wider than one line at this caption size. */
function chunkWords(words: Word[], perChunk: number, duration: number, maxChars = Infinity): Chunk[] {
  const chunks: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) chunks.push({ words: cur, end: cur[cur.length - 1]!.end + 0.15 });
    cur = [];
  };
  const width = (ws: Word[]) => ws.reduce((n, x) => n + x.text.length, 0) + Math.max(0, ws.length - 1);
  words.forEach((w, i) => {
    const prev = words[i - 1];
    if (cur.length && (cur.length >= perChunk || (prev && w.start - prev.end > 0.35) || width([...cur, w]) > maxChars)) flush();
    cur.push(w);
    if (/[.!?]$/.test(w.text)) flush();
  });
  flush();
  chunks.forEach((c, i) => {
    const next = chunks[i + 1];
    c.end = Math.min(c.end, next ? next.words[0]!.start : duration, duration);
  });
  return chunks;
}

/**
 * Build the ASS file: animated captions, motion graphics and the free-plan watermark. `introBox` = where a Character
 * intro found its subject (the title goes where the subject leaves room).
 */
export function buildAss(edl: EDL, words: Word[], extras: { introBox?: SubjectBox | null } = {}): string {
  const cv = canvasFor(edl);
  const cap = CAPTION_STYLES[edl.captions.style];
  const position = edl.captions.position ?? "bottom";
  const scale = edl.captions.size ?? 1;
  // ASS numpad alignment: 2 = bottom centre, 5 = middle, 8 = top (margin from the top, clear of the app's top bar).
  const alignment = position === "top" ? 8 : position === "middle" ? 5 : 2;
  const marginV = position === "top" ? Math.round(cv.h * 0.13) : position === "middle" ? 0 : cap.marginV * cv.margin;
  const lines: string[] = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${cv.w}`,
    `PlayResY: ${cv.h}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    STYLE_FORMAT,
    styleLine({
      name: "Caption",
      font: styleFont(cap.family, cap.font),
      // Sizes are CSS-style (what the web preview shows); libass needs the font's line height folded in to match.
      size: cap.size * cv.text * scale * assSizeFactor(styleFont(cap.family, cap.font)),
      color: cap.color,
      outlineColor: cap.outlineColor,
      // Bundled families are already the right weight; asking libass for bold would fake-embolden them.
      bold: hasBundledFont(cap.family) ? false : cap.bold,
      spacing: cap.spacing,
      italic: cap.italic,
      box: cap.boxed,
      outline: cap.outline,
      shadow: cap.shadow,
      alignment,
      marginV,
    }),
    styleLine({ name: "Mark", font: fontName("sans"), size: 38 * cv.text, color: "#FFFFFF", outlineColor: "#000000", outline: 1, shadow: 1, alignment: 3, marginV: 50 }),
    ...graphicsStyles(cv, edl.accent),
    "",
    "[Events]",
    EVENT_FORMAT,
  ];

  // A look that shows every word itself (Headline) has no captions over it.
  if (edl.captions.enabled && words.length && !lookSays(edl)) {
    const highlight = cap.highlight.toUpperCase() !== cap.color.toUpperCase();
    const glow = cap.glow ? `\\blur${cap.glow}` : "";
    // Key words (numbers, names, the point of the sentence) stay in the style's second colour, a touch bigger.
    const keys = new Set(cap.keyword ? (edl.keywords ?? []) : []);
    const isKey = (w: Word) => keys.size > 0 && "assetId" in w && keys.has(`${(w as TimelineWord).assetId}@${(w as TimelineWord).src}`);
    const keyed = (t: string) => `{\\c${inlineColor(cap.keyword!)}\\fscx108\\fscy108}${t}{\\c${inlineColor(cap.color)}\\fscx100\\fscy100}`;
    // Keep every chunk on one line: estimate the text width from the em size (condensed faces are ~0.46 em per
    // capital, heavy capitals ~0.68, mixed case ~0.58) against the space between the side margins.
    const em = cap.size * cv.text * scale;
    const perChar = /Anton|Bebas/.test(cap.family ?? "") ? 0.46 : cap.uppercase ? 0.68 : 0.58;
    const maxChars = Math.max(8, Math.floor((cv.w - 140) / (em * perChar)));
    for (const chunk of chunkWords(words, Math.min(cap.wordsPerChunk, 3), edl.duration, maxChars)) {
      const texts = chunk.words.map((w) => escapeText(cap.uppercase ? w.text.toUpperCase() : w.text));
      const pop = cap.pop ? "\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100)" : "\\fad(60,0)";
      if (!highlight) {
        lines.push(dialogue(1, chunk.words[0]!.start, chunk.end, "Caption", `{${glow}${pop}}${texts.map((t, j) => (isKey(chunk.words[j]!) ? keyed(t) : t)).join(" ")}`));
        continue;
      }
      chunk.words.forEach((w, k) => {
        const end = k < chunk.words.length - 1 ? chunk.words[k + 1]!.start : chunk.end;
        if (end <= w.start) return;
        const body = texts
          .map((t, j) => (isKey(chunk.words[j]!) ? keyed(t) : j === k ? `{\\c${inlineColor(cap.highlight)}}${t}{\\c${inlineColor(cap.color)}}` : t))
          .join(" ");
        const tags = `${glow}${k === 0 ? pop : ""}`;
        lines.push(dialogue(1, w.start, end, "Caption", `${tags ? `{${tags}}` : ""}${body}`));
      });
    }
  }

  lines.push(...graphicsEvents(edl, edl.graphics ?? [], extras));
  if (edl.watermark) lines.push(dialogue(9, 0, edl.duration, "Mark", "{\\alpha&H60&}Made with KivoEdit"));
  return lines.join("\n") + "\n";
}
