/**
 * KivoEdit CLI — Phase 0 tool. Edit a folder of raw clips into a finished vertical video.
 *
 *   npm run edit -- ./my-clips --vibe hype --length 30 --animation max
 *   npm run edit -- clip1.mp4 clip2.mov --vibe vlog --captions karaoke --note "start with the sunset"
 */
import { readdirSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { withAiTier } from "../engine/ai";
import { loadEnv } from "../engine/config";
import { VIDEO_EXTENSIONS } from "../engine/ingest";
import { runEdit } from "../engine/pipeline";
import { VIBE_PRESETS } from "../engine/presets";
import { ANIMATION_LEVELS, CAPTION_STYLE_IDS, DESIGNS, MUSIC_MODES, NO_FX, VIBES, type CaptionStyleId, type Fx, type GraphicsLevel, type Vibe } from "../engine/types";
import { FORMATS } from "../lib/formats";

const HELP = `
KivoEdit — raw clips in, finished vertical video out.

Usage: npm run edit -- <folder or files...> [options]

  --vibe        ${VIBES.join(" | ")}            (default: hype)
  --length      target seconds, e.g. 15 30 45 60 90           (default: 30)
  --animation   ${ANIMATION_LEVELS.join(" | ")}                         (default: medium)
  --captions    ${CAPTION_STYLE_IDS.join(" | ")} | off | auto (default: auto = vibe's style)
  --music       ${MUSIC_MODES.join(" | ")}                         (default: auto)
  --note        free text for the AI, e.g. "start with the sunset shot"
  --design      depth: giant words behind the person (Depth word)
  --brief       a format's style brief (what the app's format cards send), e.g. "Gym montage: hard cuts on every beat"
  --template    a template card (car, velocity, viral, gym, cinematic, ...): its style, length, captions, effects,
                music feel and brief, as when you pick it in the app (flags given here still win)
  --fx          effects on top, comma-separated: velocity, flash, shake, letterbox, intro, outline, clones;
                no-<effect> turns one off, e.g. --fx intro,no-velocity
  --res        1080p | 720p                                   (default: 1080p)
  --watermark   add the free-plan watermark
  --seed        number; change it to get a different edit      (default: 1)
  --pro         plan like a Pro account: the CLAUDE_PRO_MODEL (Sonnet) plans, not CLAUDE_PLANNER_MODEL
  --no-claude   view and plan with Groq alone, as before Claude (default: Claude first, then Groq, as in the app)
  --director    KivoEdit's director on: Claude finishes the draft in the template's style with the editing skills,
                then checks the render and fixes what it sees (default: AI_DIRECTOR); --no-director turns it off
  --music-dir   folder with manifest.json + tracks             (default: assets/music)
  -o, --out     output file                                    (default: .volt/jobs/<id>/final.mp4)
`;

function collectFiles(inputs: string[]): string[] {
  const files: string[] = [];
  for (const input of inputs) {
    const p = path.resolve(input);
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st) throw new Error(`Not found: ${input}`);
    if (st.isDirectory()) {
      const inDir = readdirSync(p)
        .filter((f) => VIDEO_EXTENSIONS.includes(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((f) => path.join(p, f));
      files.push(...inDir);
    } else files.push(p);
  }
  return files;
}

async function main() {
  loadEnv();
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      vibe: { type: "string" },
      length: { type: "string" },
      animation: { type: "string" },
      captions: { type: "string" },
      template: { type: "string" },
      fx: { type: "string" },
      music: { type: "string", default: "auto" },
      note: { type: "string" },
      brief: { type: "string" },
      design: { type: "string" },
      res: { type: "string", default: "1080p" },
      watermark: { type: "boolean", default: false },
      seed: { type: "string", default: "1" },
      pro: { type: "boolean", default: false },
      "no-claude": { type: "boolean", default: false },
      director: { type: "boolean" },
      "no-director": { type: "boolean" },
      graphics: { type: "string" },
      aspect: { type: "string", default: "9:16" },
      "no-sfx": { type: "boolean", default: false },
      "music-dir": { type: "string" },
      out: { type: "string", short: "o" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  // Groq alone, as before Claude, for side-by-side comparisons (the Claude key is hidden from this run).
  if (values["no-claude"]) process.env.ANTHROPIC_API_KEY = "";
  if (values.help || !positionals.length) {
    console.log(HELP);
    process.exit(values.help ? 0 : 1);
  }
  if (values["music-dir"]) process.env.MUSIC_DIR = values["music-dir"];

  const files = collectFiles(positionals);
  if (!files.length) throw new Error("No video files found.");
  // A template sets what its card sets in the app; flags given on the command line win.
  const card = values.template ? FORMATS.find((f) => f.id === values.template) : undefined;
  if (values.template && !card) throw new Error(`Unknown template "${values.template}". Use one of: ${FORMATS.map((f) => f.id).join(", ")}`);
  values.vibe ??= card ? String(card.vibe) : "hype";
  values.length ??= card ? String(card.length) : "30";
  values.animation ??= card?.animation ?? "medium";
  values.captions ??= card && card.captions !== "auto" ? card.captions : "auto";
  values.graphics ??= card?.graphics ?? "subtle";
  values.brief ??= card?.brief || undefined;
  if (card?.design && !values.design) values.design = card.design;
  const fx: Fx = { ...NO_FX, ...card?.fx };
  for (const raw of (values.fx ?? "").split(",").map((x) => x.trim()).filter(Boolean)) {
    const off = raw.startsWith("no-");
    const key = off ? raw.slice(3) : raw;
    if (!(key in NO_FX)) throw new Error(`Unknown effect "${raw}". Use: ${Object.keys(NO_FX).join(", ")}`);
    (fx as Record<string, unknown>)[key] = !off;
  }
  const effects = Object.entries(fx).flatMap(([k, v]) => (v === true ? [k] : []));
  // "auto" works like the app: the engine picks the style / length after watching the footage.
  const autoVibe = values.vibe === "auto";
  const autoLength = values.length === "auto";
  const vibe = (autoVibe ? "hype" : values.vibe) as Vibe;
  if (!VIBES.includes(vibe)) throw new Error(`Unknown vibe "${values.vibe}". Use one of: ${VIBES.join(", ")}, auto`);
  const captionArg = values.captions!;
  const captions =
    captionArg === "off"
      ? { enabled: false, style: VIBE_PRESETS[vibe].defaultCaption }
      : { enabled: true, style: (captionArg === "auto" ? VIBE_PRESETS[vibe].defaultCaption : captionArg) as CaptionStyleId };

  console.log(`\nVolt: ${files.length} clip(s) → ${values.length}s ${vibe} edit (${values.animation} animation)${card ? `, ${card.label} template` : ""}${effects.length ? `, effects: ${effects.join(" ")}` : ""}\n`);
  const started = Date.now();
  let lastStage = "";
  const result = await withAiTier(values.pro ? "pro" : "standard", () => runEdit({
    files,
    output: values.out,
    ...(values.director ? { director: true } : values["no-director"] ? { director: false } : {}),
    options: {
      vibe,
      autoVibe,
      length: autoLength ? 30 : Number(values.length),
      autoLength,
      animation: values.animation as (typeof ANIMATION_LEVELS)[number],
      captions,
      captionsAuto: captionArg === "auto",
      music: values.music as (typeof MUSIC_MODES)[number],
      note: values.note,
      brief: values.brief,
      ...(values.design ? { design: values.design as (typeof DESIGNS)[number] } : {}),
      resolution: values.res as "720p" | "1080p",
      watermark: values.watermark,
      seed: Number(values.seed),
      graphics: values.graphics as GraphicsLevel,
      aspect: values.aspect as "9:16" | "1:1" | "16:9",
      fx,
      ...(card?.musicMood ? { musicMood: card.musicMood } : {}),
      sfx: !values["no-sfx"],
    },
    onProgress: (p) => {
      const line = `  [${String(Math.round(p.pct * 100)).padStart(3)}%] ${p.message}`;
      if (process.stdout.isTTY) process.stdout.write(`\r${line.padEnd(60)}`);
      else if (p.stage !== lastStage) console.log(line);
      lastStage = p.stage;
    },
  }));
  if (process.stdout.isTTY) process.stdout.write("\n");

  const { edl } = result;
  console.log(`\n✔ Done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`  Output:   ${result.output}`);
  console.log(`  Video:    ${edl.duration.toFixed(1)}s, ${edl.shots.length} shots, ${edl.width}x${edl.height}, planner=${edl.planner}`);
  console.log(`  Music:    ${edl.music ? `${edl.music.trackId} (${edl.music.bpm} BPM)` : "none"}`);
  console.log(`  Timings:  ${Object.entries(result.timingsMs).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}s`).join(" · ")}`);
  const u = result.usage;
  console.log(
    `  AI cost:  ~$${result.costUsd.toFixed(4)} (claude ${u.claudeInputTokens}/${u.claudeOutputTokens} tokens $${u.claudeUsd.toFixed(4)}, groq ${u.groqInputTokens}/${u.groqOutputTokens} tokens, whisper ${Math.round(u.whisperSeconds)}s)`,
  );
  console.log(`  AI steps: ${u.ai.join(" · ") || "none"}`);
  // The director's own line, from the job's report.
  const directed = JSON.parse(await readFile(path.join(result.jobDir, "report.json"), "utf8").catch(() => "{}")) as { director?: { model: string; usd: number; seconds: number; steps: number; skills: string[]; fixed: boolean; note: string } };
  if (directed.director) {
    const d = directed.director;
    console.log(`  Director: ${d.model}, $${d.usd.toFixed(4)}, ${d.seconds}s, ${d.steps} steps${d.fixed ? ", fixed after its check" : ""}; skills read: ${d.skills.join(", ") || "none"}`);
    console.log(`            "${d.note}"`);
  }
  if (result.warnings.length) {
    console.log("\n  Notes:");
    for (const w of result.warnings) console.log(`   - ${w}`);
  }
  console.log(`\n  Job files (EDL, analysis, report): ${result.jobDir}\n`);
}

main().catch((e) => {
  console.error(`\n✖ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
