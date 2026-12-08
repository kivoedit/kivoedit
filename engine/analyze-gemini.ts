import { readFile, stat } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { createPartFromBase64, createPartFromUri, createUserContent, FileState, GoogleGenAI, MediaResolution } from "@google/genai";
import type { Part } from "@google/genai";
import { raceSignal, withJob } from "./abort";
import { config } from "./config";
import { addUsage, geminiClient, generate, ThinkingLevel } from "./ai";
import { SegmentSchema, type Asset, type ClipAnalysis, type Segment, type Usage } from "./types";
import { clamp, round3 } from "./util";
import { z } from "zod";

const INLINE_LIMIT_BYTES = 14 * 1024 * 1024;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "One sentence describing what the clip shows." },
    hasSpeech: { type: "boolean", description: "True if a person speaks words anywhere in the clip." },
    segments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          start: { type: "number", description: "Start time in seconds." },
          end: { type: "number", description: "End time in seconds." },
          description: { type: "string", description: "What happens in this moment, max 15 words." },
          tags: { type: "array", items: { type: "string" }, description: "2-5 short tags, e.g. food, close-up, people, landscape, action, funny." },
          interest: { type: "number", minimum: 0, maximum: 1, description: "How well this moment would hold a viewer's attention in a short-form video." },
          quality: { type: "number", minimum: 0, maximum: 1, description: "Technical quality: sharpness, stability, exposure. Blurry/shaky/dark = low." },
          motion: { type: "string", enum: ["low", "medium", "high"] },
          subjectX: { type: "number", minimum: 0, maximum: 1, description: "Horizontal center of the main subject (0 = left edge, 1 = right edge)." },
          subjectY: { type: "number", minimum: 0, maximum: 1, description: "Vertical center of the main subject (0 = top, 1 = bottom)." },
          hasSpeech: { type: "boolean", description: "Someone is speaking during this moment." },
          shaky: { type: "boolean", description: "The camera visibly shakes (handheld walking, jitter). Steady, gimbal or tripod footage = false." },
          bestMoment: { type: "number", description: "The single most visually striking timestamp (seconds) within this moment." },
          hookScore: {
            type: "number",
            minimum: 0,
            maximum: 1,
            description: "How well this moment works as the FIRST shot of a reel: the subject and the action are clearly visible right away, with motion or emotion. An empty scene, a static setup or someone getting ready scores low.",
          },
        },
        required: ["start", "end", "description", "tags", "interest", "quality", "motion", "subjectX", "subjectY", "hasSpeech", "bestMoment", "hookScore"],
      },
    },
  },
  required: ["summary", "hasSpeech", "segments"],
};

const ResponseSchema = z.object({
  summary: z.string(),
  hasSpeech: z.boolean(),
  segments: z.array(SegmentSchema.extend({ interest: z.number(), quality: z.number(), subjectX: z.number(), subjectY: z.number(), hookScore: z.number().optional() })),
});

function prompt(asset: Asset): string {
  return [
    "You are the assistant of a professional short-form video editor (Reels, TikTok, Shorts).",
    `Watch this raw phone clip. It is ${asset.duration.toFixed(1)} seconds long.`,
    "Split it into moments of 1 to 6 seconds that an editor could use. Cover all usable footage, in order, without overlaps.",
    "Skip unusable parts (accidental recording, pocket shots, black frames, extreme blur) — do not return them as moments.",
    "If something important happens (a reveal, a reaction, a punchline, a beautiful shot), make it its own moment and rate its interest high.",
    "Rate interest honestly: most ordinary footage is 0.3-0.6; only truly attention-grabbing moments are above 0.8.",
    "Times are in seconds from the start of this clip and must be within 0 and the clip length.",
  ].join("\n");
}

/** The video as a request part: inline when small, else uploaded to Gemini's file store (call cleanup afterwards). */
export async function videoPart(ai: GoogleGenAI, file: string): Promise<{ part: Part; cleanup?: () => Promise<void> }> {
  const size = (await stat(file)).size;
  if (size <= INLINE_LIMIT_BYTES) {
    const data = (await readFile(file)).toString("base64");
    return { part: createPartFromBase64(data, "video/mp4") };
  }
  // Uploads take no abort signal: stop waiting after 5 minutes or at the job's deadline (an unfinished upload is
  // deleted by Gemini after 48 hours).
  let uploaded = await raceSignal(
    ai.files.upload({ file, config: { mimeType: "video/mp4", httpOptions: { timeout: 120_000 } } }),
    withJob(AbortSignal.timeout(5 * 60_000)),
    "the upload to Gemini took over 5 minutes",
  );
  const deadline = Date.now() + 120_000;
  while (uploaded.state === FileState.PROCESSING && Date.now() < deadline) {
    await sleep(2000, undefined, { signal: withJob() });
    uploaded = await ai.files.get({ name: uploaded.name!, config: { abortSignal: withJob(AbortSignal.timeout(30_000)) } });
  }
  if (uploaded.state !== FileState.ACTIVE || !uploaded.uri) throw new Error(`Gemini file processing failed (${uploaded.state})`);
  const name = uploaded.name!;
  return {
    part: createPartFromUri(uploaded.uri, uploaded.mimeType ?? "video/mp4"),
    cleanup: async () => {
      await ai.files.delete({ name, config: { abortSignal: AbortSignal.timeout(15_000) } }).catch(() => undefined);
    },
  };
}

/**
 * Gemini "watches" the proxy and returns usable moments with scores and subject position. `quick`: another viewer is
 * standing by (the vision model), so a slow or queued Gemini is given up on sooner instead of stalling the edit.
 */
export async function analyzeGemini(asset: Asset, proxy: string, usage: Usage, quick = false): Promise<ClipAnalysis> {
  const ai = geminiClient();
  const { part, cleanup } = await videoPart(ai, proxy);
  try {
    const { res, provider } = await generate({
      model: config.geminiModel,
      contents: createUserContent([part, prompt(asset)]),
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: RESPONSE_SCHEMA,
        // Medium detail for normal-length clips (tells "empty machine" from "man pressing"); low for long ones.
        mediaResolution: asset.duration <= 90 ? MediaResolution.MEDIA_RESOLUTION_MEDIUM : MediaResolution.MEDIA_RESOLUTION_LOW,
        temperature: 0.2,
      },
      thinking: ThinkingLevel.LOW,
      timeoutMs: quick ? 40_000 : 90_000,
      ...(quick ? { maxAttempts: 2 } : {}),
    });
    addUsage(usage, provider, res);
    const text = res.text;
    if (!text) throw new Error("Gemini returned an empty response");
    const parsed = ResponseSchema.parse(JSON.parse(text));

    const segments: Segment[] = [];
    for (const s of parsed.segments.sort((a, b) => a.start - b.start)) {
      const start = clamp(s.start, 0, asset.duration);
      const end = clamp(s.end, 0, asset.duration);
      if (end - start < 0.4) continue;
      segments.push({
        ...s,
        id: `${asset.id}s${segments.length + 1}`,
        assetId: asset.id,
        start: round3(start),
        end: round3(end),
        interest: clamp(s.interest, 0, 1),
        quality: clamp(s.quality, 0, 1),
        subjectX: clamp(s.subjectX, 0, 1),
        subjectY: clamp(s.subjectY, 0, 1),
        bestMoment: round3(clamp(s.bestMoment, start, end)),
        ...(s.hookScore !== undefined ? { hookScore: clamp(s.hookScore, 0, 1) } : {}),
        tags: s.tags.slice(0, 6),
      });
    }
    if (!segments.length) throw new Error("Gemini found no usable moments");
    return {
      assetId: asset.id,
      sha256: asset.sha256,
      source: "gemini",
      summary: parsed.summary,
      hasSpeech: parsed.hasSpeech || segments.some((s) => s.hasSpeech),
      segments,
      words: [],
    };
  } finally {
    await cleanup?.();
  }
}
