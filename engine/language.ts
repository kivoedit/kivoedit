import type { CaptionLanguage } from "./types";

/** Caption languages named in plain words (browser-safe: the editor checks requests before sending them). */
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
