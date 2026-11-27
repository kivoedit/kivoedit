import { guessIcon, isIcon } from "./icons";
import type { Graphic, Word } from "./types";

/**
 * Beats for the designed looks: something on screen for every key phrase, not two or three graphics per video.
 * The planner picks most of them (with icons); this fills the gaps it left from the transcript, so even an edit planned
 * without AI gets a pop every few seconds, each landing on the word it shows.
 */

const STOP = new Set(
  (
    "the a an and or but to of in on for with my your i you we is are was were be been this that these those it its it's " +
    "how what why when where who do does did so just at by from all get got me our us they them their there here then " +
    "than as if not no yes can could would should will about into out up down over very really actually like also " +
    "going gonna wanna want one thing things something stuff way lot lots kind sort okay ok yeah oh um uh right well " +
    "have has had make made take took know think see say said go goes went come came give gave let lets let's put " +
    "because while still even only every each any some more most much many other another first second third last next " +
    "i'm you're we're they're that's there's don't doesn't didn't can't won't i've you've i'll you'll"
  ).split(" "),
);
const NUM = /^[$₹€£]?\d[\d,.]*(k|m|b|%|x|\+)?$/i;
const clean = (t: string) => t.replace(/^[“"'(\[]+|[.,!?;:"”')\]]+$/g, "");

function wordScore(w: Word, i: number, words: Word[]): number {
  const c = clean(w.text);
  const lc = c.toLowerCase();
  if (!c) return -1;
  if (NUM.test(c)) return 6 + Math.min(2, c.length / 3);
  if (c.length < 4 || STOP.has(lc)) return -1;
  const prev = words[i - 1];
  const next = words[i + 1];
  const sentenceStart = !prev || /[.!?]$/.test(prev.text);
  let s = Math.min(c.length, 11) / 3.2;
  if (/^[A-Z]/.test(c) && !sentenceStart) s += 1.6; // a name, brand or place
  if (/[.!?]$/.test(w.text)) s += 1.6; // the end of a sentence carries its stress ("…sounds certain.")
  else if (!next || next.start - w.end > 0.22 || /[,;:]$/.test(w.text)) s += 0.8; // stressed before a pause
  if (/(ing|ed|ly)$/.test(lc)) s -= 0.6; // verbs and adverbs make weaker labels than nouns
  return s;
}

/** The best 1-3 word label among these words, and the word it should land on. */
export function keyPhrase(words: Word[]): { text: string; at: number } | null {
  let best = -1;
  let bestScore = 0;
  words.forEach((w, i) => {
    const s = wordScore(w, i, words);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  });
  if (best < 0) return null;
  const parts = [clean(words[best]!.text)];
  let at = words[best]!.start;
  // Take the word before it when it belongs to the phrase ("huge boost", "11 labs"): both content words, no pause.
  const prev = words[best - 1];
  if (prev && !/[.!?,;:]$/.test(prev.text) && words[best]!.start - prev.end < 0.25) {
    const p = clean(prev.text);
    if (p && (NUM.test(p) || (p.length >= 3 && !STOP.has(p.toLowerCase()))) && p.length + parts[0]!.length <= 18) {
      parts.unshift(p);
      at = prev.start;
    }
  }
  const text = parts.join(" ");
  return { text: text.charAt(0).toUpperCase() + text.slice(1), at };
}

/**
 * Fill the gaps between planned graphics with key-phrase callouts (designed looks only). `spacing`: roughly one beat
 * every this many seconds. Each new callout starts as its word is said and ends before the next graphic.
 */
export function fillBeats(graphics: Graphic[], words: Word[], duration: number, spacing: number): Graphic[] {
  const out = [...graphics];
  const busy = (t: number) => out.some((g) => g.type !== "progress" && g.type !== "hook" && t >= g.start - 0.3 && t < g.end + 0.2);
  const hookEnd = Math.max(0, ...out.filter((g) => g.type === "hook").map((g) => g.end));
  const ctaStart = Math.min(duration, ...out.filter((g) => g.type === "cta").map((g) => g.start));
  const times = () =>
    out
      .filter((g) => g.type !== "progress")
      .map((g) => g.start)
      .sort((a, b) => a - b);
  // t = where the last beat started; the next lands about `spacing` later, on the best phrase said around then.
  let t = hookEnd + 0.15 - spacing * 0.75;
  for (let guard = 0; guard < 300; guard++) {
    const lo = t + spacing * 0.75;
    if (lo > ctaStart - 1.2) break;
    const next = times().find((x) => x > lo - 0.3) ?? ctaStart;
    if (next - lo < spacing * 0.6) {
      // A planned beat lands soon: count from it instead.
      t = Math.max(next, t + 0.3);
      continue;
    }
    const hi = Math.min(next - 1.1, t + spacing * 1.35);
    const cand = hi >= lo ? words.filter((w) => w.start >= lo && w.start <= hi && !busy(w.start)) : [];
    const pick = cand.length ? keyPhrase(cand) : null;
    if (!pick) {
      t += spacing * 0.5;
      continue;
    }
    const start = Math.max(0, pick.at - 0.06);
    const end = Math.min(next - 0.12, start + 1.9, duration);
    if (end - start >= 1) out.push({ type: "callout", start, end, text: pick.text, icon: guessIcon(pick.text) });
    t = Math.max(start, t + 0.3);
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Designed looks show one beat at a time: each ends just before the next begins (min 1 s on screen, else the later one
 * goes). Hooks, progress bars and end cards keep their own times. Icons are checked, or guessed from the text.
 */
export function sequenceBeats(graphics: Graphic[]): Graphic[] {
  const fixed = graphics.filter((g) => g.type === "progress" || g.type === "cta" || g.type === "hook");
  // A label that only repeats the hook adds nothing.
  const norm = (t: string | undefined) => (t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const hooks = new Set(fixed.filter((g) => g.type === "hook").map((g) => norm(g.text)));
  const beats = graphics.filter((g) => !fixed.includes(g) && !(g.type === "callout" && hooks.has(norm(g.text)))).sort((a, b) => a.start - b.start);
  const out: Graphic[] = [];
  for (const g of beats) {
    const prev = out[out.length - 1];
    if (prev && g.start < prev.end + 0.08) {
      if (g.start - prev.start < 1) continue;
      prev.end = g.start - 0.08;
    }
    const icon = isIcon(g.icon) ? g.icon : g.type === "callout" || g.type === "number" || g.type === "cta" ? guessIcon(`${g.text} ${g.value ?? ""}`) : undefined;
    out.push({ ...g, ...(icon ? { icon } : { icon: undefined }) });
  }
  return [...fixed, ...out].sort((a, b) => a.start - b.start).map((g) => (g.icon === undefined ? (({ icon: _i, ...rest }) => rest)(g) : g));
}
