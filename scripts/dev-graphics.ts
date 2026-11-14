/** Dev tool: render every motion-graphic type over an existing edit, to check how they look. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "../engine/config";
import { renderEdl } from "../engine/render";
import { ingestFiles } from "../engine/ingest";
import type { EDL } from "../engine/types";

async function main() {
  loadEnv();
  const [jobDir, out, aspect] = process.argv.slice(2);
  const edl = JSON.parse(readFileSync(path.join(jobDir!, "edl.json"), "utf8")) as EDL;
  const report = JSON.parse(readFileSync(path.join(jobDir!, "report.json"), "utf8"));
  void report;
  if (aspect === "16:9") Object.assign(edl, { width: 1920, height: 1080 });
  edl.graphics = [
    { type: "progress", start: 0, end: edl.duration, text: "" },
    { type: "hook", start: 0, end: 2.6, text: "I tried waking up at 5am for 30 days" },
    { type: "callout", start: 3, end: 5.4, text: "Day 1 · Bali" },
    { type: "list", start: 6, end: 10, text: "My morning", items: ["Cold shower", "10 min walk", "No phone"] },
    { type: "emphasis", start: 10.4, end: 11.6, text: "wait" },
    { type: "number", start: 11.8, end: 13.4, text: "followers", value: "$12.5K" },
    { type: "cta", start: edl.duration - 1.6, end: edl.duration, text: "Follow for part 2" },
  ];
  const { assets } = await ingestFiles(
    readdirClips(),
    2,
  );
  const r = await renderEdl(edl, assets, [], path.join(jobDir!, "gfx"), out!);
  console.log("rendered", r.output);
}
function readdirClips() {
  const dir = path.resolve("samples/clips");
  return readdirSync(dir).filter((f: string) => f.endsWith(".mp4")).sort().map((f: string) => path.join(dir, f));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
