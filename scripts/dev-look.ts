/**
 * Dev tool: render a designed look over a talking clip, with a hand-made edit that has every graphic type and every
 * variant, then pull frames from it to look at. No AI calls: the clip's words come from the transcript cache (an edit of
 * the clip made once, or .volt/bench's words script, puts them there).
 *
 *   npx tsx scripts/dev-look.ts <clip> [--design chrome] [--from 0] [--to 85] [-o out.mp4] [--frames 1,5.2,12] [--png dir] [--graphics none]
 *
 * The graphics are timed for the 85 s talk in .volt/bench/talk2 (talk85.mp4); on another clip they still cover every type
 * and variant, at the same times.
 */
import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { config, loadEnv } from "../engine/config";
import { DESIGN_INFO, isDesign } from "../engine/design";
import { ffmpeg } from "../engine/ffmpeg";
import { ingestFiles } from "../engine/ingest";
import { renderEdl } from "../engine/render";
import type { Design } from "../engine/design";
import type { EDL, Graphic, TimelineWord, Word } from "../engine/types";

/**
 * Every type, unset and with each variant that suits it, at moments of the talk that fit the words. A sample made for
 * some looks only (a variant only they draw) names them, so two looks' samples of one moment never pile up.
 */
export const EVERY_GRAPHIC: Array<Graphic & { looks?: Design[] }> = [
  { type: "progress", start: 0, end: 85, text: "" },
  { type: "hook", start: 0.1, end: 2.8, text: "The morning routine that changed my life" },
  { type: "callout", start: 4, end: 6.2, text: "Wake up at 6" },
  { type: "number", start: 10.8, end: 13, text: "minutes of sunlight", value: "10", variant: "chart" },
  { type: "emphasis", start: 14.4, end: 16.2, text: "energy" },
  { type: "callout", start: 17.4, end: 20.2, text: "The biggest money mistake", variant: "scene" },
  { type: "list", start: 21.1, end: 25.4, text: "Most people", items: ["Get paid", "Spend", "Save the rest"] },
  { type: "number", start: 26.1, end: 28.8, text: "into savings first", value: "20%" },
  { type: "callout", start: 30.9, end: 34, text: "Savings up 20% a year", variant: "chart" },
  { type: "emphasis", start: 36.1, end: 38.4, text: "focus", variant: "scene" },
  { type: "number", start: 40.5, end: 43, text: "every morning", value: "2 hours", variant: "crowd" },
  { type: "number", start: 43.6, end: 46.4, text: "days", value: "30", variant: "scene" },
  { type: "callout", start: 48.5, end: 51, text: "Most people do this", variant: "crowd" },
  { type: "hook", start: 52, end: 54.6, text: "I forgot to add water", variant: "chip" },
  { type: "list", start: 55.8, end: 58.4, text: "Kitchen chaos", items: ["Smoke", "Alarm", "Pizza"], variant: "chip" },
  { type: "emphasis", start: 59.2, end: 60.6, text: "pizza", variant: "chart" },
  { type: "callout", start: 61.5, end: 63.6, text: "Lesson learned" },
  { type: "emphasis", start: 68.1, end: 69.6, text: "motivation" },
  { type: "callout", start: 70.5, end: 72.3, text: "You need a system", variant: "scene" },
  { type: "callout", start: 72.6, end: 79.6, text: "Write one sentence → Do one push up → Start", variant: "steps" },
  { type: "list", start: 79.9, end: 81.9, text: "Start small", items: ["Write one sentence", "Do one push up"], variant: "scene" },
  { type: "cta", start: 82.3, end: 84.6, text: "Save this video" },
  { type: "list", start: 6.6, end: 10.4, text: "Before my phone", items: ["Phone", "Water"], variant: "versus", looks: ["notebook"] },
  { type: "callout", start: 65.3, end: 67.9, text: "What's the best advice ever?", variant: "search", looks: ["notebook"] },
  { type: "list", start: 6.6, end: 10.7, text: "Before I touch my phone", items: ["No phone", "Water", "Step outside"], variant: "orb", looks: ["gilded", "velvet"] },
  { type: "hook", start: 65.3, end: 68, text: "The best advice I ever got", variant: "page", looks: ["gilded", "velvet"] },
  // The variants Pulse and Glass added: a toggle, numbered cards, a button clicked, a search bar typing.
  { type: "callout", start: 6.5, end: 8.3, text: "Phone off", variant: "toggle", looks: ["pulse", "glass"] },
  { type: "list", start: 8.4, end: 10.7, text: "First thing", items: ["Water", "Outside"], variant: "stack", looks: ["pulse", "glass"] },
  { type: "callout", start: 28.9, end: 30.8, text: "Savings first", variant: "click", looks: ["pulse", "glass"] },
  { type: "callout", start: 65.3, end: 68, text: "the best advice I ever got", variant: "search", looks: ["pulse", "glass"] },
];

const FRAMES = [1.2, 5.2, 12.4, 15.4, 18.9, 23.6, 27.6, 33, 37.4, 42.2, 45.4, 50.2, 53.4, 57.4, 71.6, 76.4, 81, 83.8];

async function main() {
  loadEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      design: { type: "string", default: "chrome" },
      from: { type: "string", default: "0" },
      to: { type: "string" },
      out: { type: "string", short: "o" },
      frames: { type: "string" },
      png: { type: "string" },
      // none: the words alone, no hand-made graphics (what a look makes of the talk by itself).
      graphics: { type: "string" },
    },
  });
  const clip = positionals[0];
  const design = values.design!;
  if (!clip || !isDesign(design)) throw new Error("usage: dev-look.ts <clip> --design <look> [--from s] [--to s] [-o out.mp4] [--frames a,b] [--png dir]");
  const { assets } = await ingestFiles([path.resolve(clip)], 1);
  const a = assets[0]!;
  const cached = path.join(config.workDir, "cache", `words-${a.sha256}.json`);
  if (!existsSync(cached)) throw new Error(`no transcript cached for this clip (${cached}): edit it once, or run its words script`);
  const said = JSON.parse(readFileSync(cached, "utf8")) as Word[];
  const from = Number(values.from);
  const to = Math.min(a.duration, Number(values.to ?? a.duration));
  const D = Math.round((to - from) * 1000) / 1000;
  const words: TimelineWord[] = said.filter((w) => w.start >= from && w.end <= to).map((w) => ({ ...w, start: w.start - from, end: w.end - from, assetId: a.id, src: w.start }));
  const graphics: Graphic[] = EVERY_GRAPHIC.filter((g) => values.graphics !== "none" && (!g.looks || g.looks.includes(design)) && g.end > from && g.start < to)
    .map(({ looks: _, ...g }) => ({ ...g, start: Math.max(0, g.start - from), end: Math.min(D, g.end - from) }));
  const edl: EDL = {
    version: 1,
    width: 1080,
    height: 1920,
    fps: 30,
    duration: D,
    shots: [{ assetId: a.id, in: from, out: to, speed: 1, cx: 0.5, cy: 0.35, effect: "none", strength: 0, transitionIn: "cut", keepAudio: true }],
    graphics,
    accent: "#FFD400",
    sfx: true,
    music: null,
    originalAudioVolume: 1,
    captions: { enabled: true, style: DESIGN_INFO[design].caption, position: "bottom", size: 1 },
    watermark: false,
    planner: "rules",
    title: `${design} look check`,
    talking: true,
    words,
    sources: [{ id: a.id, name: path.basename(clip), duration: a.duration, width: a.width, height: a.height, hasAudio: a.hasAudio }],
    design,
  };
  const out = path.resolve(values.out ?? path.join(config.workDir, "dev-look", `${design}.mp4`));
  const jobDir = path.join(path.dirname(out), `${path.basename(out, ".mp4")}-job`);
  await mkdir(jobDir, { recursive: true });
  const t0 = performance.now();
  const r = await renderEdl(edl, assets, said, jobDir, out, { onStep: () => undefined });
  const secs = (performance.now() - t0) / 1000;
  console.log(`rendered ${r.output} (${D}s of video) in ${secs.toFixed(1)} s`);
  console.log("stages (ms):", JSON.stringify(r.timings));
  // Frames to look at.
  const png = values.png ? path.resolve(values.png) : path.join(path.dirname(out), `${design}-frames`);
  await mkdir(png, { recursive: true });
  const at = (values.frames ? values.frames.split(",").map(Number) : FRAMES).map((t) => t - from).filter((t) => t >= 0 && t < D);
  for (const t of at) {
    const file = path.join(png, `${design}-${t.toFixed(1).padStart(4, "0")}.png`);
    await ffmpeg(["-v", "error", "-y", "-ss", t.toFixed(3), "-i", out, "-frames:v", "1", "-vf", "scale=540:-2", file]);
  }
  console.log(`${at.length} frames in ${png}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
