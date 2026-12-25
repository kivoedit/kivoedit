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
import { echoHeroDuplicates, captionHeroDuplication, heroWidthOk, bottomCaptionOk, transitionOk } from "../engine/quality";
import { chooseAutoSkill, diversityOk, supportingDensityOk, variationFor, planSeed } from "../engine/diversity";
assert.equal(echoHeroDuplicates([g("emphasis",0,2,"COFFEE"),g("callout",0.5,1.5,"coffee")]).length,1);
assert.equal(captionHeroDuplication([g("emphasis",0,2,"PEOPLE"),g("hook",0,2,"people")]).length,1);
assert.ok(heroWidthOk(0.86) && !heroWidthOk(0.95));
assert.ok(bottomCaptionOk(true,true) && !bottomCaptionOk(false,true));
assert.ok(transitionOk("whip-blur") && !transitionOk("crossfade"));
assert.equal(chooseAutoSkill("best coffee product review buy now").skill,"poster");
assert.equal(chooseAutoSkill("car drift phonk exhaust").skill,"pulse");
assert.equal(chooseAutoSkill("how science works explain steps").skill,"notebook");
assert.equal(chooseAutoSkill("documentary investigation evidence").kind,"documentary");
assert.notEqual(chooseAutoSkill("road ride in the city").kind,"ad");
assert.notEqual(chooseAutoSkill("hello everyone today","job-2","headline").skill,"headline");
const v1=variationFor(planSeed("a"),"poster"), v2=variationFor(planSeed("b"),"glass");
assert.ok(diversityOk(v1,v2)); assert.ok(supportingDensityOk(3,9) && !supportingDensityOk(1,9));
console.log("power v3 diversity: pass");

import { FORMATS } from "../lib/formats";
for (const f of FORMATS) assert.ok(f.brief.length <= 10000, `${f.id} brief ${f.brief.length} > 10000`);
console.log("brief length guard: pass");

import { heroLettersTop, heroHeadOverlap, bannerWidthOk, takeoverOk, captionBaselineOk, dedupeCaptionWords, CAPTION_BASELINE } from "../engine/quality";
assert.ok(heroHeadOverlap(heroLettersTop(400, 200), 200, 400) <= 0.12 + 1e-9);
assert.ok(heroHeadOverlap(400 - 200 * 0.55, 200, 400) > 0.12); // old Chrome placement fails
assert.ok(bannerWidthOk(0.86) && !bannerWidthOk(1));
assert.ok(takeoverOk(0.9) && !takeoverOk(1.5) && takeoverOk(1.5, true));
assert.ok(captionBaselineOk(CAPTION_BASELINE.top, CAPTION_BASELINE.bottom) && !captionBaselineOk(0.635, 0.745));
assert.deepEqual(dedupeCaptionWords([{text:"TONY"},{text:"glasses"}], ["TONY STARK"]).map((x) => x.text), ["glasses"]);
console.log("legibility enforcement: pass");

import { revisionMayRecut, revisionPreservationOk, shotSimilarity } from "../engine/quality";
const prev=[{assetId:"a",in:0,out:2},{assetId:"a",in:2,out:4}];
assert.equal(shotSimilarity(prev,prev),1);
assert.ok(!revisionPreservationOk("make captions bigger",0.2));
assert.ok(revisionPreservationOk("make it shorter",0.2));
assert.ok(revisionPreservationOk("change music only",0.99));
assert.ok(!revisionMayRecut("remove captions") && !revisionMayRecut("add a callout") && !revisionMayRecut("make text bigger"));
assert.ok(revisionMayRecut("remove the second shot") && revisionMayRecut("make it shorter"));
console.log("chat edit preservation: pass");
