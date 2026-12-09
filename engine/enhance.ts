import { brollAvailable, fetchBroll, planBrollRules } from "./broll";
import { emojiAvailable } from "./emoji-files";
import { planFinish, retimeBroll, wantsBroll } from "./finish";
import type { Broll, EDL, EditOptions } from "./types";

export { emojisSuit, planKeywords, planZooms, retimeBroll } from "./finish";

export interface EnhanceResult {
  notes: string[];
}

/**
 * Plan the finishing layer onto an edit whose words are known (edl.words): engine/finish.ts, plus the footage for
 * B-roll cutaways. B-roll the AI planner chose is in edl.broll (anchored to words); without it the transcript rules
 * pick the moments. `fetch: false` (hand edits) only re-times cutaways that already have footage. Mutates the EDL;
 * never throws.
 */
export async function enhanceEdl(edl: EDL, options: EditOptions, warnings: string[], o: { fetch?: boolean } = {}): Promise<EnhanceResult> {
  const notes: string[] = [];
  const words = edl.words ?? [];
  const planned = edl.broll ?? [];
  let found: Broll[] = [];
  // B-roll first: zooms and emojis keep clear of the cutaways.
  if (words.length >= 6 && wantsBroll(edl, options)) {
    const max = Math.max(1, Math.min(6, Math.round(edl.duration / (options.graphics === "rich" ? 9 : 12))));
    if (o.fetch === false) found = retimeBroll(planned.filter((b) => b.file), words);
    else if (!brollAvailable()) notes.push("broll_no_source");
    else {
      const wanted = planned.length ? retimeBroll(planned, words).slice(0, max) : planBrollRules(words, edl.graphics ?? [], edl.duration, max);
      found = await fetchBroll(wanted, warnings);
    }
  }
  planFinish(edl, options, found, { emojis: emojiAvailable() });
  return { notes };
}
