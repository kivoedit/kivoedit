import { readFile, stat } from "node:fs/promises";
import { withJob } from "./abort";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";
import type { Asset, Usage, Word } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;

interface GroqResponse {
  duration?: number;
  words?: Array<{ word: string; start: number; end: number }>;
}

/** Word-level transcript via Groq Whisper (large-v3-turbo). Audio is sent as 16 kHz mono FLAC. */
export async function transcribe(asset: Asset, audioPath: string, usage: Usage): Promise<Word[]> {
  // FLAC is lossless but big (~0.7 MB a minute); past 15 minutes the audio goes up as 32 kb/s Opus (~0.25 MB a
  // minute), which Whisper reads just as well, so an hour still fits one request.
  const long = asset.duration > 900;
  if (long) audioPath = audioPath.replace(/\.[a-z0-9]+$/i, ".ogg");
  await ffmpeg(["-y", "-i", asset.path, "-vn", "-ac", "1", "-ar", "16000", ...(long ? ["-c:a", "libopus", "-b:a", "32k"] : ["-c:a", "flac"]), audioPath]);
  if ((await stat(audioPath)).size > MAX_UPLOAD_BYTES) throw new Error(`${asset.name}: audio too long to transcribe in one request`);

  const form = new FormData();
  form.append("file", new Blob([await readFile(audioPath)], { type: long ? "audio/ogg" : "audio/flac" }), `${asset.id}.${long ? "ogg" : "flac"}`);
  form.append("model", "whisper-large-v3-turbo");
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "word");
  form.append("temperature", "0");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}` },
    body: form,
    signal: withJob(AbortSignal.timeout(120_000)),
  });
  if (!res.ok) throw new Error(`Groq transcription failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as GroqResponse;
  // Groq bills a 10 s minimum per request.
  usage.whisperSeconds += Math.max(10, json.duration ?? asset.duration);

  const words = (json.words ?? [])
    .map((w) => ({ text: w.word.trim(), start: w.start, end: Math.max(w.end, w.start + 0.05) }))
    .filter((w) => w.text.length > 0);
  // Whisper hallucinates a word or two on music/noise; ignore near-empty transcripts.
  return words.length >= 2 ? words : [];
}
