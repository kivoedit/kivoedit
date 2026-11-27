import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";
import type { Asset } from "./types";

/**
 * Studio sound: ElevenLabs' voice isolator strips room echo, traffic, fans and music from a talking clip, leaving
 * only the voice (like Descript's Studio Sound or Adobe Enhance). Opt-in with VOICE_ISOLATION=elevenlabs because it is
 * billed per minute of source audio (about $0.12/min, Nov 2026). Cached by the clip's hash, so a clip is cleaned once
 * however many versions are rendered. Any failure just keeps the original sound (the FFmpeg clean-up still runs).
 */
const ENDPOINT = "https://api.elevenlabs.io/v1/audio-isolation";
const MAX_SECONDS = 10 * 60;

export const voiceIsolationOn = () => config.voiceIsolation === "elevenlabs";

/** The cleaned voice for a clip (48 kHz stereo WAV, same length as the clip), or null. */
export async function isolatedVoice(asset: Asset, cacheDir: string, jobDir: string): Promise<string | null> {
  if (!asset.hasAudio) return null;
  const out = path.join(cacheDir, `voice-iso-${asset.sha256}.wav`);
  if (existsSync(out)) return out;
  if (!voiceIsolationOn() || asset.duration > MAX_SECONDS) return null;
  // Upload a compact copy (mono 128 kb/s MP3): the isolator works on speech, and small uploads are quicker.
  const upload = path.join(jobDir, "audio", `${asset.id}-iso-in.mp3`);
  await ffmpeg(["-v", "error", "-i", asset.path, "-vn", "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "128k", upload]);
  const form = new FormData();
  form.append("audio", new Blob([new Uint8Array(await readFile(upload))], { type: "audio/mpeg" }), `${asset.id}.mp3`);
  const r = await fetch(ENDPOINT, { method: "POST", headers: { "xi-api-key": config.elevenLabsKey }, body: form, signal: AbortSignal.timeout(180_000) });
  if (!r.ok) throw new Error(`ElevenLabs voice isolator ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const raw = path.join(jobDir, "audio", `${asset.id}-iso-out`);
  await writeFile(raw, Buffer.from(await r.arrayBuffer()));
  // Same length as the clip, so shot times line up exactly.
  const tmp = `${out}.part.wav`;
  await ffmpeg(["-v", "error", "-i", raw, "-af", `aresample=48000,apad,atrim=end=${asset.duration.toFixed(3)}`, "-ac", "2", "-c:a", "pcm_s16le", tmp]);
  await rename(tmp, out);
  return out;
}
