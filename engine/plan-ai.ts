import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { config } from "./config";
import { candidates, keepAudioFor, wordsFor, type DraftPlan, type PlanContext } from "./plan-common";
import { allowedEffects, allowedTransitions } from "./presets";
import { GRAPHIC_TYPES, GraphicSchema, type Graphic, type Segment, type Shot, type Usage } from "./types";
import { clamp } from "./util";

/** Keep only well-formed graphics from an AI response (final clean-up happens in finalize). */
export function toGraphics(raw: Array<{ type: string } & Omit<Graphic, "type">>): Graphic[] {
  return raw.filter((g): g is Graphic => (GRAPHIC_TYPES as readonly string[]).includes(g.type));
}

const MAX_MOMENTS = 120;

const AiPlanSchema = z.object({
  title: z.string(),
  shots: z.array(
    z.object({
      moment: z.string(),
      in: z.number(),
      out: z.number(),
      effect: z.string(),
      transitionIn: z.string(),
    }),
  ),
  texts: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })).default([]),
  graphics: z.array(GraphicSchema.extend({ type: z.string() })).default([]),
});

/** JSON schema for motion graphics, shared with the revision planner. */
export const GRAPHICS_JSON_SCHEMA = {
  type: "array",
  description: "Motion graphics on the OUTPUT timeline (seconds from the start of the edit).",
  items: {
    type: "object",
    properties: {
      type: { type: "string", enum: [...GRAPHIC_TYPES] },
      start: { type: "number" },
      end: { type: "number" },
      text: { type: "string", description: "hook/callout/emphasis/cta text, number label, or list title. Max 7 words, no emojis or hashtags." },
      value: { type: "string", description: "number only: the value, e.g. 10K, $5,000, 73%" },
      items: { type: "array", items: { type: "string" }, description: "list only: 2-5 items, max 5 words each" },
    },
    required: ["type", "start", "end", "text"],
  },
};

export const GRAPHICS_GUIDE = [
  "Motion graphics (only if motionGraphics is not 'off'; 'subtle' = 1-3, 'rich' = up to 6):",
  "- hook: 3-7 punchy words in the first 0-2.5 s that make people keep watching. Base it ONLY on what the footage/speech shows — never invent facts, names or numbers.",
  "- number: when a number is spoken or clearly shown; value + 1-3 word label, starting when it's said.",
  "- callout: short label for a place, person, step or day (e.g. 'Day 1', 'Leg day').",
  "- list: when the speaker lists tips/steps (title + items).",
  "- emphasis: ONE word at a peak/funny moment (e.g. 'WAIT', 'BOOM'). Use sparingly.",
  "- cta: only for 'rich', in the last 2 s (e.g. 'Follow for part 2').",
  "- progress: only for 'rich', from 0 to the end.",
].join("\n");

function responseSchema(effects: string[], transitions: string[]) {
  return {
    type: "object",
    properties: {
      title: { type: "string", description: "Short internal title for this edit (max 6 words)." },
      shots: {
        type: "array",
        description: "The edit, in playback order.",
        items: {
          type: "object",
          properties: {
            moment: { type: "string", description: "Id of the moment this shot comes from, e.g. m4." },
            in: { type: "number", description: "Start time in the source clip (seconds), inside the moment." },
            out: { type: "number", description: "End time in the source clip (seconds), inside the moment." },
            effect: { type: "string", enum: effects },
            transitionIn: { type: "string", enum: transitions, description: "Transition into this shot. First shot must be cut." },
          },
          required: ["moment", "in", "out", "effect", "transitionIn"],
        },
      },
      graphics: GRAPHICS_JSON_SCHEMA,
    },
    required: ["title", "shots", "graphics"],
  };
}

function momentPayload(ctx: PlanContext, segs: Segment[], ids: Map<string, Segment>) {
  return segs.map((s, i) => {
    const id = `m${i + 1}`;
    ids.set(id, s);
    const words = wordsFor(ctx, s.assetId).filter((w) => w.start >= s.start - 0.1 && w.end <= s.end + 0.1);
    return {
      id,
      clip: s.assetId,
      start: Number(s.start.toFixed(2)),
      end: Number(s.end.toFixed(2)),
      what: s.description,
      tags: s.tags,
      interest: Number(s.interest.toFixed(2)),
      quality: Number(s.quality.toFixed(2)),
      motion: s.motion,
      speech: words.length
        ? {
            text: words
              .slice(0, 40)
              .map((w) => w.text)
              .join(" "),
            firstWordAt: Number(words[0]!.start.toFixed(2)),
            lastWordEndsAt: Number(words[Math.min(words.length, 40) - 1]!.end.toFixed(2)),
          }
        : null,
    };
  });
}

/** The AI editor: picks moments, order, cut points, effects and optional text. Output is validated by finalize.ts. */
export async function planWithAi(ctx: PlanContext, usage: Usage): Promise<DraftPlan> {
  const { preset, options } = ctx;
  const level = options.animation;
  const effects = allowedEffects(preset, level);
  const transitions = allowedTransitions(preset, level);

  const segs = candidates(ctx)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MOMENTS)
    .map((c) => c.seg)
    .sort((a, b) => a.assetId.localeCompare(b.assetId, undefined, { numeric: true }) || a.start - b.start);
  if (!segs.length) throw new Error("No usable moments");
  const ids = new Map<string, Segment>();

  const brief = {
    targetSeconds: options.length,
    vibe: { name: preset.label, style: preset.description },
    order: preset.order === "story" ? "Keep the story in recorded order (clip a1 before a2, earlier before later), except the hook." : "Order for maximum impact.",
    shotLength:
      ctx.beatInterval !== null
        ? `Music at ${Math.round(60 / ctx.beatInterval)} BPM (one beat = ${ctx.beatInterval.toFixed(3)}s). Shot lengths should be ${preset.shotBeats.join("/")} beats.`
        : `No music grid. Shot lengths ${preset.shotSeconds[0]}-${preset.shotSeconds[1]}s.`,
    animationLevel: level,
    motionGraphics: options.graphics,
    keepSpeech: preset.keepSpeech ? "Keep spoken sentences whole: start a speech shot just before the first word and end it after the last word of a sentence." : "Speech is not important for this vibe.",
    userNote: options.note || null,
    clips: ctx.analyses.map((a) => ({ id: a.assetId, summary: a.summary })),
    moments: momentPayload(ctx, segs, ids),
  };

  const prompt = [
    "You are an expert short-form video editor (Reels, TikTok, Shorts). Plan an edit from the raw moments below.",
    "Rules:",
    "1. The first shot is the hook: use the most attention-grabbing moment. Viewers decide in 1.5 seconds.",
    "2. The total of (out - in) over all shots should equal targetSeconds (within 1 second).",
    "3. Never reuse the same footage twice. Every shot's in/out must lie inside its moment.",
    "4. Prefer high interest and high quality moments; skip boring or low-quality ones. Vary the shots (don't put near-identical shots back to back).",
    "5. Build a flow: hook, then momentum, then a strong last shot.",
    "6. Use effects and transitions to match the vibe and animation level, but don't put a transition on every cut.",
    "7. If the user note asks for something specific, follow it.",
    GRAPHICS_GUIDE,
    "",
    JSON.stringify(brief),
  ].join("\n");

  const ai = new GoogleGenAI({ apiKey: config.geminiKey });
  const res = await ai.models.generateContent({
    model: config.plannerModel,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: responseSchema(effects, transitions),
      temperature: 0.7,
      seed: options.seed,
    },
  });
  usage.geminiInputTokens += res.usageMetadata?.promptTokenCount ?? 0;
  usage.geminiOutputTokens += (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0);
  if (!res.text) throw new Error("Planner returned an empty response");
  const plan = AiPlanSchema.parse(JSON.parse(res.text));

  const strength = { minimal: 0.3, medium: 0.6, max: 0.9 }[level];
  const shots: Shot[] = [];
  for (const s of plan.shots) {
    const seg = ids.get(s.moment);
    if (!seg) continue;
    // Allow a little slack outside the moment, never outside the clip.
    const asset = ctx.assets.find((a) => a.id === seg.assetId)!;
    const a = clamp(Math.min(s.in, s.out), Math.max(0, seg.start - 0.5), asset.duration);
    const b = clamp(Math.max(s.in, s.out), 0, Math.min(asset.duration, seg.end + 0.5));
    if (b - a < 0.35) continue;
    shots.push({
      assetId: seg.assetId,
      in: a,
      out: b,
      speed: 1,
      cx: seg.subjectX,
      cy: seg.subjectY,
      effect: (effects as string[]).includes(s.effect) ? (s.effect as Shot["effect"]) : "none",
      strength,
      transitionIn: (transitions as string[]).includes(s.transitionIn) ? (s.transitionIn as Shot["transitionIn"]) : "cut",
      keepAudio: keepAudioFor(ctx, seg),
    });
  }
  if (!shots.length) throw new Error("Planner produced no valid shots");
  return { shots, texts: plan.texts, graphics: toGraphics(plan.graphics), title: plan.title || `${preset.label} edit` };
}
