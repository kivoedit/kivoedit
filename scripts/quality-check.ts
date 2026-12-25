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
import { staggerStarts, tooBriefGraphics, easeOutCubic } from "../engine/quality";
assert.deepEqual(staggerStarts(1, 6).map((x) => Math.round(x * 1000)), [1160, 1320, 1480, 1640]);
assert.equal(tooBriefGraphics([g("list", 0, 0.5, "x"), g("list", 0, 2, "y")]).length, 1);
assert.ok(easeOutCubic(0) === 0 && easeOutCubic(1) === 1);
console.log("fx timing grammar: pass");
import { stackedTextClutter, heroInkOverlapOk, captionDensityOk, validateFramePlan } from "../engine/quality";
assert.equal(stackedTextClutter([g("hook",0,3,"A"),g("callout",0,3,"B"),g("list",0,3,"C")]).length, 1);
assert.equal(stackedTextClutter([g("hook",0,3,"A"),g("callout",0,3,"B")]).length, 0);
assert.ok(heroInkOverlapOk(0.1) && !heroInkOverlapOk(0.2));
assert.ok(captionDensityOk(6,10) && !captionDensityOk(3,10));
assert.equal(validateFramePlan([{keywordIndex:2,enterFrame:30,exitFrame:90,skill:"headline"}]).length,0);
assert.equal(validateFramePlan([{keywordIndex:-1,enterFrame:30,exitFrame:40,skill:"pulse"}]).length,2);
console.log("power v2 QA: pass");
