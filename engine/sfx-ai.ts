import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { readWav } from "./dsp";
import { ffmpeg } from "./ffmpeg";
import { CATEGORY, type SoundCategory } from "./sfx-catalog";
import { measure, type SoundFile } from "./sfx-library";

/**
 * AI sound effects: a sound made from a text prompt by ElevenLabs (text-to-sound), for moments the library has
 * nothing specific for ("a door slamming", "crowd gasping"). Cached by prompt, so a prompt is paid for once.
 * Only used when ELEVENLABS_API_KEY is set; every caller falls back to a library sound.
 *
 * Terms (checked Nov 2026): output may be used commercially on any paid ElevenLabs plan (Starter and up); the Free
 * plan is non-commercial and needs a credit. ~200 credits per sound (Starter: 30k credits for $6/month).
 */
const ENDPOINT = "https://api.elevenlabs.io/v1/sound-generation";

export const aiSfxAvailable = () => Boolean(config.elevenLabsKey) && config.sfxAi;

const keyOf = (prompt: string, seconds: number | undefined) =>
  createHash("sha1")
    .update(`${config.sfxModel}|${prompt.trim().toLowerCase()}|${seconds ?? ""}`)
    .digest("hex")
    .slice(0, 16);

/** A sound for `prompt` (cached, or made now). Returns null without a key; throws if ElevenLabs refuses. */
export async function aiSound(prompt: string, category: SoundCategory, seconds?: number): Promise<{ sound: SoundFile; generated: boolean } | null> {
  const id = keyOf(prompt, seconds);
  const dir = path.join(config.workDir, "cache", "sfx-ai");
  const wav = path.join(dir, `${id}.wav`);
  const meta = path.join(dir, `${id}.json`);
  if (existsSync(wav) && existsSync(meta)) return { sound: { ...(JSON.parse(await readFile(meta, "utf8")) as SoundFile), file: wav }, generated: false };
  if (!aiSfxAvailable()) return null;
  await mkdir(dir, { recursive: true });
  const r = await fetch(`${ENDPOINT}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": config.elevenLabsKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: prompt.slice(0, 450),
      model_id: config.sfxModel,
      prompt_influence: 0.5,
      ...(seconds ? { duration_seconds: Math.min(30, Math.max(0.5, Math.round(seconds * 10) / 10)) } : {}),
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!r.ok) throw new Error(`ElevenLabs sound effects ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const mp3 = path.join(dir, `${id}.mp3`);
  await writeFile(mp3, Buffer.from(await r.arrayBuffer()));
  // Trim the silence a generated sound can start with, then 48 kHz stereo like every other sound.
  await ffmpeg(["-v", "error", "-y", "-i", mp3, "-af", "silenceremove=start_periods=1:start_threshold=-55dB,aresample=48000", "-ac", "2", "-c:a", "pcm_s16le", wav]);
  const m = measure(await readWav(wav), category);
  const sound: SoundFile = { id: `ai:${id}`, category, file: wav, ...m, underVoice: -4, intensity: "medium", source: "ai", rate: [1, 1], fits: CATEGORY[category].align === "peak" ? m.sync : m.duration };
  await writeFile(meta, JSON.stringify({ ...sound, prompt }));
  return { sound, generated: true };
}
