/** Proves the premium guardrails in engine/quality.ts. Run: npm run quality:check */
import assert from "node:assert";
import { dedupeGraphics, longestInternalSilence, supportingGraphicGaps, HERO_MAX_WIDTH, CAPTION_MAX_WORDS } from "../engine/quality";

assert.equal(HERO_MAX_WIDTH, 0.86);
assert.equal(CAPTION_MAX_WORDS, 3);
const g = (type: string, start: number, end: number, text: string) => ({ type, start, end, text }) as never;
const deduped = dedupeGraphics([g("callout", 1, 3, "Growth"), g("emphasis", 1, 3, "growth"), g("list", 4, 6, "Three steps")]);
assert.equal(deduped.length, 2);
assert.equal(deduped[0]!.type, "emphasis");
assert.equal(supportingGraphicGaps([g("emphasis", 0, 2, "x")], 20).length, 1);
assert.equal(supportingGraphicGaps([g("list", 3, 5, "x"), g("number", 10, 12, "5")], 16).length, 0);
assert.ok(Math.abs(longestInternalSilence([{ start: 0, end: 2 }, { start: 5, end: 5.4 }, { start: 19, end: 20 }], 20) - 0.4) < 1e-9);
console.log("quality-check: all guardrails pass");
