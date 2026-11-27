/**
 * Builds a pro sound library with ElevenLabs text-to-sound: a few variations of every category the editor uses, made
 * once and kept in assets/sfx/pro (a category it fills takes over from the SFX Kit and the built-in sounds).
 *
 *   npm run sfx:library                 shows what it would make and what it costs
 *   npm run sfx:library -- --yes        makes it (needs ELEVENLABS_API_KEY on a paid plan for commercial use)
 *   npm run sfx:library -- --yes --only whoosh,impact,pop
 *
 * About 200 credits per sound (Starter: 30k credits for $6/month, so the whole library fits in one month).
 * Safe to stop and run again: sounds already made are kept.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { config, loadEnv } from "../engine/config";
import { readWav } from "../engine/dsp";
import { ffmpeg } from "../engine/ffmpeg";
import { CATEGORY, SOUND_CATEGORIES, type Intensity, type SoundCategory } from "../engine/sfx-catalog";
import { measure, proDir } from "../engine/sfx-library";

loadEnv();
const yes = process.argv.includes("--yes");
const onlyArg = process.argv[process.argv.indexOf("--only") + 1];
const only = process.argv.includes("--only") && onlyArg ? new Set(onlyArg.split(",")) : null;

/** Variations per category: the intensity it is filed under and how the prompt changes. */
const VARIANTS: Array<{ intensity: Intensity; tweak: string }> = [
  { intensity: "medium", tweak: "" },
  { intensity: "soft", tweak: ", soft and subtle, lower volume" },
  { intensity: "hard", tweak: ", powerful and punchy" },
];
const MANY = new Set<SoundCategory>(["whoosh", "swoosh", "impact", "pop", "boom", "riser", "glitch", "click", "ding", "zoom-in"]);

interface ProRecord {
  id: string;
  category: SoundCategory;
  file: string;
  duration: number;
  sync: number;
  lufs: number;
  intensity: Intensity;
  prompt: string;
  underVoice: number;
}

async function generate(prompt: string, seconds: number, out: string): Promise<void> {
  const r = await fetch(`https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": config.elevenLabsKey, "Content-Type": "application/json" },
    body: JSON.stringify({ text: prompt, model_id: config.sfxModel, duration_seconds: Math.min(30, Math.max(0.5, seconds)), prompt_influence: 0.55 }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 200)}`);
  const mp3 = `${out}.mp3`;
  await writeFile(mp3, Buffer.from(await r.arrayBuffer()));
  const tmp = `${out}.part.wav`;
  await ffmpeg(["-v", "error", "-i", mp3, "-af", "silenceremove=start_periods=1:start_threshold=-55dB,aresample=48000", "-ac", "2", "-c:a", "pcm_s16le", tmp]);
  await rename(tmp, out);
}

async function main() {
  const dir = proDir();
  const plan: Array<{ category: SoundCategory; n: number; intensity: Intensity; prompt: string; seconds: number }> = [];
  for (const c of SOUND_CATEGORIES) {
    if (only && !only.has(c)) continue;
    const count = MANY.has(c) ? 3 : 2;
    for (let n = 0; n < count; n++) plan.push({ category: c, n: n + 1, intensity: VARIANTS[n]!.intensity, prompt: `${CATEGORY[c].prompt}${VARIANTS[n]!.tweak}`, seconds: CATEGORY[c].seconds });
  }
  const manifestFile = path.join(dir, "manifest.json");
  const existing: ProRecord[] = existsSync(manifestFile) ? ((JSON.parse(await readFile(manifestFile, "utf8")) as { sounds: ProRecord[] }).sounds ?? []) : [];
  const todo = plan.filter((p) => !existing.some((e) => e.id === `${p.category}-${p.n}`) || !existsSync(path.join(dir, `${p.category}-${p.n}.wav`)));
  console.log(`${plan.length} sounds in the plan, ${todo.length} to make: about ${(todo.length * 200).toLocaleString()} ElevenLabs credits (model ${config.sfxModel}).`);
  if (!yes) {
    console.log("Nothing made yet. Run again with --yes to make them.");
    return;
  }
  if (!config.elevenLabsKey) throw new Error("Set ELEVENLABS_API_KEY in .env first (a paid plan is needed to use the sounds commercially).");
  await mkdir(dir, { recursive: true });
  const records = existing.filter((e) => existsSync(path.join(dir, e.file)));
  let made = 0;
  const failures: string[] = [];
  const queue = [...todo];
  // ElevenLabs allows 4+ sound generations at once on every plan.
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        const id = `${p.category}-${p.n}`;
        const file = path.join(dir, `${id}.wav`);
        try {
          await generate(p.prompt, p.seconds, file);
          const m = measure(await readWav(file), p.category);
          records.push({ id, category: p.category, file: `${id}.wav`, ...m, intensity: p.intensity, prompt: p.prompt, underVoice: -3 });
          made++;
          process.stdout.write(`\rmade ${made}/${todo.length}`);
        } catch (e) {
          failures.push(`${id}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }),
  );
  records.sort((a, b) => a.id.localeCompare(b.id));
  await writeFile(manifestFile, JSON.stringify({ source: "ElevenLabs text-to-sound", model: config.sfxModel, made: new Date().toISOString(), sounds: records }, null, 1));
  console.log(`\nDone: ${made} made, ${failures.length} failed. Library in ${path.relative(process.cwd(), dir)} (${records.length} sounds).`);
  if (failures.length) console.log(failures.slice(0, 8).join("\n"));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
