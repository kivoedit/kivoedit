import { HttpError, json, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

/**
 * POST /api/transcribe — voice typing fallback for browsers without built-in speech recognition.
 * Takes a short recording (≤ 60 s, ≤ 8 MB) and returns the text, via Groq Whisper.
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("voice", user.id);
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new HttpError(503, "Voice typing in this browser needs speech recognition (Groq) set up. Chrome and Edge work without it.", "voice_unavailable");
  const form = await req.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) throw new HttpError(400, "No audio received.");
  if (audio.size > 8 * 1024 * 1024) throw new HttpError(413, "That recording is too long — keep it under a minute.");
  const out = new FormData();
  out.append("file", audio, "voice.webm");
  out.append("model", "whisper-large-v3-turbo");
  out.append("response_format", "json");
  out.append("temperature", "0");
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: out,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!r || !r.ok) throw new HttpError(502, "Couldn't turn that into text. Try again.");
  const j = (await r.json().catch(() => ({}))) as { text?: string };
  return json({ text: (j.text ?? "").trim().slice(0, 1000) });
});
