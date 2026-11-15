import { canvasFor, dialogue, escapeText, EVENT_FORMAT, inlineColor, STYLE_FORMAT, styleLine } from "./ass";
import { CAPTION_STYLES } from "./captionStyles";
import { fontName, hasBundledFont, styleFont } from "./fonts";
import { graphicsEvents, graphicsStyles } from "./graphics";
import { shotDuration, type ClipAnalysis, type EDL, type Word } from "./types";

export { assColor } from "./ass";

/** Map each clip's transcript onto the output timeline (only for shots whose original audio is audible). */
export function timelineWords(edl: Pick<EDL, "shots">, analyses: ClipAnalysis[]): Word[] {
  const out: Word[] = [];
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
        if (end > start) out.push({ text: w.text, start, end });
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

function chunkWords(words: Word[], perChunk: number, duration: number): Chunk[] {
  const chunks: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) chunks.push({ words: cur, end: cur[cur.length - 1]!.end + 0.15 });
    cur = [];
  };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    if (cur.length && (cur.length >= perChunk || (prev && w.start - prev.end > 0.6))) flush();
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

/** Build the ASS file: animated captions, motion graphics and the free-plan watermark. */
export function buildAss(edl: EDL, words: Word[]): string {
  const cv = canvasFor(edl);
  const cap = CAPTION_STYLES[edl.captions.style];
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
      size: cap.size * cv.text,
      color: cap.color,
      outlineColor: cap.outlineColor,
      // Bundled families are already the right weight; asking libass for bold would fake-embolden them.
      bold: hasBundledFont(cap.family) ? false : cap.bold,
      spacing: cap.spacing,
      italic: cap.italic,
      box: cap.boxed,
      outline: cap.outline,
      shadow: cap.shadow,
      alignment: 2,
      marginV: cap.marginV * cv.margin,
    }),
    styleLine({ name: "Mark", font: fontName("sans"), size: 38 * cv.text, color: "#FFFFFF", outlineColor: "#000000", outline: 1, shadow: 1, alignment: 3, marginV: 50 }),
    ...graphicsStyles(cv, edl.accent),
    "",
    "[Events]",
    EVENT_FORMAT,
  ];

  if (edl.captions.enabled && words.length) {
    const highlight = cap.highlight.toUpperCase() !== cap.color.toUpperCase();
    const glow = cap.glow ? `\\blur${cap.glow}` : "";
    for (const chunk of chunkWords(words, cap.wordsPerChunk, edl.duration)) {
      const texts = chunk.words.map((w) => escapeText(cap.uppercase ? w.text.toUpperCase() : w.text));
      const pop = cap.pop ? "\\fscx82\\fscy82\\t(0,90,\\fscx100\\fscy100)" : "\\fad(60,0)";
      if (!highlight) {
        lines.push(dialogue(1, chunk.words[0]!.start, chunk.end, "Caption", `{${glow}${pop}}${texts.join(" ")}`));
        continue;
      }
      chunk.words.forEach((w, k) => {
        const end = k < chunk.words.length - 1 ? chunk.words[k + 1]!.start : chunk.end;
        if (end <= w.start) return;
        const body = texts.map((t, j) => (j === k ? `{\\c${inlineColor(cap.highlight)}}${t}{\\c${inlineColor(cap.color)}}` : t)).join(" ");
        const tags = `${glow}${k === 0 ? pop : ""}`;
        lines.push(dialogue(1, w.start, end, "Caption", `${tags ? `{${tags}}` : ""}${body}`));
      });
    }
  }

  lines.push(...graphicsEvents(edl, edl.graphics ?? []));
  if (edl.watermark) lines.push(dialogue(9, 0, edl.duration, "Mark", "{\\alpha&H60&}Made with Volt"));
  return lines.join("\n") + "\n";
}
