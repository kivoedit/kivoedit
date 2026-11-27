/**
 * Writes docs/mcp-evaluation.xml: 10 read-only questions an AI agent should be able to answer with KivoEdit's MCP tools
 * (the mcp-builder evaluation format). Answers come from the same data the tools serve, so they stay correct when
 * styles change — re-run `npx tsx scripts/make-mcp-eval.ts` after editing presets or caption styles.
 */
import { writeFileSync } from "node:fs";
import { CAPTION_STYLES } from "../engine/captionStyles";
import { VIBE_PRESETS } from "../engine/presets";
import { ASPECTS, CAPTION_STYLE_IDS, GRAPHICS_LEVELS, VIBES } from "../engine/types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pick = <T,>(arr: readonly T[], i: number) => arr[i % arr.length]!;
const cap = (id: (typeof CAPTION_STYLE_IDS)[number]) => CAPTION_STYLES[id].label;

const qa: Array<[string, string]> = [
  ["Using KivoEdit's tools, how many caption styles can a KivoEdit video use? Answer with a number.", String(CAPTION_STYLE_IDS.length)],
  ["How many editing styles does KivoEdit list, not counting 'auto'? Answer with a number.", String(VIBES.length)],
  [`In KivoEdit, what is the display label of the caption style whose id is '${pick(CAPTION_STYLE_IDS, 3)}'?`, cap(pick(CAPTION_STYLE_IDS, 3))],
  [`Which KivoEdit caption style id has the label '${cap(pick(CAPTION_STYLE_IDS, 7))}'?`, pick(CAPTION_STYLE_IDS, 7)],
  ["KivoEdit can render three output formats. Which one is meant for YouTube (landscape)? Answer with the format string.", ASPECTS.find((a) => a === "16:9") ?? "16:9"],
  ["What are KivoEdit's motion-graphics levels, in the order the tool lists them? Answer comma-separated, no spaces.", GRAPHICS_LEVELS.join(",")],
  [`Which KivoEdit editing style is described as: "${VIBE_PRESETS[pick(VIBES, 4)].description}"? Answer with the style id.`, pick(VIBES, 4)],
  [`Which KivoEdit editing style is described as: "${VIBE_PRESETS[pick(VIBES, 6)].description}"? Answer with the style id.`, pick(VIBES, 6)],
  ["How many caption style ids start with the letter 'b'? Answer with a number.", String(CAPTION_STYLE_IDS.filter((c) => c.startsWith("b")).length)],
  ["What is the first output format KivoEdit lists (the one for Reels, TikTok and Shorts)?", ASPECTS[0]!],
];

const xml = `<evaluation>\n${qa.map(([q, a]) => `  <qa_pair>\n    <question>${esc(q)}</question>\n    <answer>${esc(a)}</answer>\n  </qa_pair>`).join("\n")}\n</evaluation>\n`;
writeFileSync("docs/mcp-evaluation.xml", xml);
console.log(`Wrote ${qa.length} questions to docs/mcp-evaluation.xml`);
