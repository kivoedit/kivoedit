import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generate, ThinkingLevel } from "./ai";
import { config } from "./config";
import { CAPTION_LANGUAGES, LANGUAGE_NAMES, type CaptionLanguage, type Word } from "./types";

export { LANGUAGE_NAMES };

/**
 * Captions in another language: the transcript is cut into phrases, the AI planner model translates them as subtitles,
 * and each translated phrase is spread over the time its original was spoken (longer words get more time), so the
 * captions still pop on the beat of the speech. One small text request per edit (well under a cent), cached by phrase
 * text, so a re-render after a chat edit costs nothing.
 *
 * Languages are the ones the caption fonts can draw: Latin-script languages and Hindi (Noto Sans Devanagari).
 */

const ALIASES: Array<[RegExp, CaptionLanguage]> = [
  [/\b(english|inglés|ingles)\b/, "en"],
  [/\b(spanish|español|espanol|castellano)\b/, "es"],
  [/\b(portuguese|português|portugues|brazilian)\b/, "pt"],
  [/\b(french|français|francais)\b/, "fr"],
  [/\b(german|deutsch)\b/, "de"],
  [/\b(italian|italiano)\b/, "it"],
  [/\b(indonesian|bahasa)\b/, "id"],
  [/\b(hindi|हिंदी|हिन्दी)\b/, "hi"],
];

/**
 * A request about the captions' language in plain words: "captions in Spanish", "translate the subtitles to Hindi",
 * "Hindi captions". "original" goes back to the spoken language. null when the text isn't about that.
 */
export function captionLanguageRequest(text: string): CaptionLanguage | "original" | null {
  const t = text.toLowerCase();
  const about = /\b(caption|captions|subtitle|subtitles|subs|text|translate|translation)\b/.test(t);
  if (!about) return null;
  if (/\b(original|spoken) language\b|\b(no|remove|undo|without) (the )?translation\b|\bdon'?t translate\b/.test(t)) return "original";
  for (const [re, lang] of ALIASES) if (re.test(t)) return lang;
  return null;
}

export const isCaptionLanguage = (v: unknown): v is CaptionLanguage => typeof v === "string" && (CAPTION_LANGUAGES as readonly string[]).includes(v);

/**
 * What gets translated as one piece: a whole sentence (word order changes between languages, so half a sentence can't
 * be translated on its own), or the words up to a clear pause, at most 22 words. The caption layer still shows them a
 * few words at a time.
 */
function phrases<W extends Word>(words: W[]): W[][] {
  const out: W[][] = [];
  let cur: W[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const end = !next || /[.!?…]["')\]]?$/.test(w.text) || next.start - w.end > 0.6 || cur.length >= 22;
    if (end) {
      out.push(cur);
      cur = [];
    }
  });
  return out;
}

/** The translated phrase laid over the original's time: each word gets time in proportion to its length. */
function spread<W extends Word>(group: W[], text: string): W[] {
  const parts = text.split(/\s+/).filter(Boolean);
  if (!parts.length) return [];
  const start = group[0]!.start;
  const end = group[group.length - 1]!.end;
  const weights = parts.map((p) => Math.max(2, p.length));
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  return parts.map((p, i) => {
    const d = ((end - start) * weights[i]!) / total;
    // Keep the source word's other fields (clip id, source time) from the word spoken at about the same moment.
    const src = group[Math.min(group.length - 1, Math.floor((i / parts.length) * group.length))]!;
    const w = { ...src, text: p, start: t, end: t + d * 0.94 };
    t += d;
    return w;
  });
}

/**
 * The captions' words in `lang`. Falls back to the original words if the AI isn't available, so a translation failure
 * never fails the render.
 */
export async function translateWords<W extends Word>(words: W[], lang: CaptionLanguage, onWarn?: (m: string) => void): Promise<W[]> {
  if (!words.length) return words;
  const groups = phrases(words);
  const lines = groups.map((g) => g.map((w) => w.text).join(" "));
  const dir = path.join(config.workDir, "cache", "translate");
  const key = createHash("sha1").update(JSON.stringify({ v: 4, lang, lines })).digest("hex").slice(0, 16);
  const file = path.join(dir, `${key}.json`);
  let out: string[] | null = null;
  if (existsSync(file)) out = JSON.parse(await readFile(file, "utf8")) as string[];
  if (!out) {
    try {
      // Every line has its own numbered slot (a model asked for a list sometimes merges two lines); a slot that
      // still comes back empty is asked for once more, then keeps its original words.
      out = await translateLines(lines, lang);
      const missing = out.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
      if (missing.length) {
        const again = await translateLines(missing.map((i) => lines[i]!), lang).catch(() => missing.map(() => ""));
        missing.forEach((i, k) => (out![i] = again[k] ?? ""));
      }
      // A line that repeats the one before it (a model sometimes puts a whole sentence in two slots) keeps only its own part.
      for (let i = 1; i < out.length; i++) {
        const prev = out[i - 1]!.replace(/[.,!?।]+$/u, "").trim();
        if (prev.length > 8 && out[i]!.startsWith(prev)) out[i] = out[i]!.slice(prev.length).replace(/^[\s,.;:!?।]+/u, "").trim();
      }
      const done = out.filter(Boolean).length;
      if (done < lines.length * 0.6) throw new Error(`only ${done} of ${lines.length} lines came back`);
      if (done < lines.length) onWarn?.(`${lines.length - done} caption line${lines.length - done > 1 ? "s" : ""} kept the original words (no translation came back)`);
      await mkdir(dir, { recursive: true });
      await writeFile(file, JSON.stringify(out), "utf8");
    } catch (e) {
      onWarn?.(`Couldn't translate the captions to ${LANGUAGE_NAMES[lang]}, kept the original words: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
      return words;
    }
  }
  return groups.flatMap((g, i) => (out![i] ? spread(g, out![i]!) : g));
}

/** For the offline skills check: the phrase split and the timing spread, without the AI call. */
export const translateInternals = { phrases, spread };

/** One request: each input line in its own numbered slot (l1, l2…), so lines can't merge; "" where one is missing. */
async function translateLines(lines: string[], lang: CaptionLanguage): Promise<string[]> {
  const keys = lines.map((_, i) => `l${i + 1}`);
  const prompt = [
    `Translate the video subtitles below into ${LANGUAGE_NAMES[lang]}. Each key is one subtitle line.`,
    "Rules: return the same keys; each value translates ONLY its own line (never repeat or include another line); natural, spoken and short; keep names, brands and numbers as they are; no numbering, notes or quotes in the text.",
    JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, lines[i]]))),
  ].join("\n");
  const { res } = await generate({
    model: config.plannerModel,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: { type: "object", properties: Object.fromEntries(keys.map((k) => [k, { type: "string" }])), required: keys },
      temperature: 0.2,
    },
    thinking: ThinkingLevel.LOW,
    timeoutMs: 45_000,
  });
  const parsed = JSON.parse(res.text ?? "{}") as Record<string, unknown>;
  // Models sometimes echo the line's number ("3. …" or "l3: …"); it never belongs in a caption.
  return keys.map((k) => (typeof parsed[k] === "string" ? (parsed[k] as string).replace(/^\s*(?:l?\d{1,3}\s*[.):\-–]\s*)+/i, "").trim() : ""));
}
