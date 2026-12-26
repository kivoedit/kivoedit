import { z } from "zod";
import { generate, ThinkingLevel } from "./ai";
import { candidates, keepAudioFor, offShape, wordsFor, type DraftPlan, type PlanContext } from "./plan-common";
import { hookFromNote } from "./plan-rules";
import { referenceContractFor } from "./editor-skills";
import { allowedEffects, allowedTransitions, shotBeatsFor } from "./presets";
import { GRAPHIC_TYPES, GraphicSchema, shotDuration, type Graphic, type Segment, type Shot, type Usage } from "./types";
import { clamp } from "./util";

/** Keep only well-formed graphics from an AI response (final clean-up happens in finalize). */
export function toGraphics(raw: Array<{ type: string } & Omit<Graphic, "type">>): Graphic[] {
  return raw.filter((g): g is Graphic => (GRAPHIC_TYPES as readonly string[]).includes(g.type));
}

const MAX_MOMENTS = 120;

/**
 * Model answers vary: an empty object where a list belongs, a number where text belongs, a title that's too long,
 * null for an optional field. One odd field must never sink a whole plan, so answers are cleaned, not rejected.
 */
export const looseText = (max: number) => z.preprocess((v) => (v == null ? undefined : String(v).slice(0, max)), z.string().optional());
const looseList = z.preprocess(
  (v) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.slice(0, 48)).slice(0, 5) : undefined),
  z.array(z.string()).optional(),
);
export const LooseGraphicSchema = z.object({
  type: z.coerce.string(),
  start: z.coerce.number().catch(0),
  end: z.coerce.number().catch(0),
  text: looseText(90).transform((t) => t ?? ""),
  value: looseText(24),
  items: looseList,
  moment: looseText(12),
});
export const LooseGraphicsSchema = z.array(LooseGraphicSchema).catch([]).default([]);

const AiPlanSchema = z.object({
  title: looseText(80).transform((t) => t ?? ""),
  shots: z.array(
    z.object({
      moment: z.coerce.string(),
      in: z.coerce.number(),
      out: z.coerce.number(),
      effect: z.string().catch("none"),
      transitionIn: z.string().catch("cut"),
      speed: z.coerce.number().optional().catch(undefined),
      fit: z.string().optional().catch(undefined),
    }),
  ),
  texts: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })).catch([]).default([]),
  graphics: LooseGraphicsSchema,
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
      moment: { type: "string", description: "callout, number or emphasis about something on screen: the id of the moment (e.g. m4) whose shot it describes. It then appears when that shot starts and ends with it." },
    },
    required: ["type", "start", "end", "text"],
  },
};

export const GRAPHICS_GUIDE = [
  "Motion graphics (only if motionGraphics is not 'off'; 'subtle' = 1-3, 'rich' = up to 6):",
  "- hook: 2-7 punchy words in the first 0-2.5 s that make people keep watching. Base it ONLY on what the footage/speech shows — never invent facts, names or numbers.",
  "- number: when a number is spoken or clearly shown; value + 1-3 word label, starting when it's said.",
  "- callout: a 1-3 word label naming the place, person, step or exercise visible in that shot.",
  "- list: when the speaker lists tips/steps (title + items).",
  "- emphasis: ONE word that fits this footage, at its peak or funny moment. Use sparingly.",
  "- cta: only for 'rich', in the last 2 s: a short ask that fits the video (follow, save, try it).",
  "- progress: only for 'rich', from 0 to the end.",
  "- moment: give callouts, numbers and emphasis the id of the moment whose shot they describe, so the text lands on the right picture.",
  "Write every text for THIS footage. Never reuse wording from these instructions.",
].join("\n");

/**
 * Graphics the planner tied to a moment ("moment": "m4") start when that moment's shot starts on the finished
 * timeline and end with it. Models guess absolute times (and shot counts) badly, so a label about a punch could land
 * on the next clip; the moment id is the same handle the model used to pick the shot, so text and picture stay
 * together. `spans` maps each used moment to its shot's start and end on the output timeline.
 */
export function anchorGraphics<G extends { start: number; end: number; moment?: string }>(raw: G[], spans: Map<string, { start: number; end: number }>): Array<Omit<G, "moment">> {
  return raw.map(({ moment, ...g }) => {
    const span = moment ? spans.get(moment.trim()) : undefined;
    if (!span) return g;
    const start = span.start + 0.08;
    const len = Math.max(0.7, g.end - g.start);
    return { ...g, start, end: Math.max(start + 0.7, Math.min(start + len, span.end)) };
  });
}

function responseSchema(effects: string[], transitions: string[], offerFit = false) {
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
            speed: { type: "number", minimum: 0.5, maximum: 1.5, description: "Playback speed, 1 = normal. Use 0.5-0.7 for at most ONE slow-motion highlight in hype, fitness or cinematic edits, on a striking moment without speech, and only from a clip with slowMotionOk." },
            ...(offerFit ? { fit: { type: "string", enum: ["crop", "blur"], description: "Only for clips marked offShape: 'crop' fills the frame around the subject (default; one clear subject), 'blur' shows the whole shot over a blurred copy of itself (wide scenery, groups, screens, anything cropping would cut off)." } } : {}),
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
      ...(s.hookScore !== undefined ? { hook: Number(s.hookScore.toFixed(2)) } : {}),
      best: Number(s.bestMoment.toFixed(2)),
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
  const offerFit = ctx.assets.some((a) => offShape(a, options.aspect));
  const silent = !ctx.analyses.some((a) => a.segments.some((s) => s.hasSpeech));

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
        ? `Music at ${Math.round(60 / ctx.beatInterval)} BPM (one beat = ${ctx.beatInterval.toFixed(3)}s). Shot lengths should be ${shotBeatsFor(preset, ctx.beatInterval).join("/")} beats${preset.pace ? ` (the user's reference video cuts every ${preset.pace.toFixed(1)}s)` : ""}.`
        : `No music grid. Shot lengths ${preset.shotSeconds[0]}-${preset.shotSeconds[1]}s.`,
    animationLevel: level,
    motionGraphics: options.graphics,
    keepSpeech: preset.keepSpeech ? "Keep spoken sentences whole: start a speech shot just before the first word and end it after the last word of a sentence." : "Speech is not important for this vibe.",
    userNote: options.note || null,
    styleBrief: options.brief || null,
    referenceContract: referenceContractFor(options.design),
    clips: ctx.analyses.map((a) => {
      const asset = ctx.assets.find((x) => x.id === a.assetId);
      return { id: a.assetId, summary: a.summary, slowMotionOk: (asset?.fps ?? 30) >= 48, ...(asset && offShape(asset, options.aspect) ? { offShape: true } : {}) };
    }),
    footage: silent ? "No speech in any clip: the on-screen text carries the story." : "Some clips have speech.",
    moments: momentPayload(ctx, segs, ids),
  };

  const prompt = [
    "You are an expert short-form video editor (Reels, TikTok, Shorts). Plan an edit from the raw moments below.",
    "Rules:",
    "1. The first shot is the hook: viewers decide in 1.5 seconds. Use the moment with the highest hook score (else the most interesting one) and cut it around its best timestamp, so the subject and action are visible from the very first frame. Never open on an empty scene or someone getting ready.",
    "2. The total of (out - in) over all shots should equal targetSeconds (within 1 second).",
    "3. Never reuse the same footage twice. Every shot's in/out must lie inside its moment.",
    "4. Prefer high interest and high quality moments; skip boring or low-quality ones. Vary the shots (don't put near-identical shots back to back).",
    "5. Build a flow: hook, then momentum, then a strong last shot.",
    "6. Use effects and transitions to match the vibe and animation level, but don't put a transition on every cut.",
    "7. If the user note asks for something specific, follow it. styleBrief describes the format the user picked: follow its pacing, order and look, but never copy its words into on-screen text (the hook and labels must come from the footage).",
    "For a selected look, use referenceContract to choose its specific visual states and graphics. Keep its recognizable treatment while writing every label from this upload's footage. A graphic state must have content; never leave an empty board or scene.",
    "8. The hook must fit your FIRST shot (it reads as true over that picture) but sound like a creator wrote it: punchy and about the payoff or the feeling, never a literal description of the picture. Patterns that work: a bold promise about the result, 'POV:' plus the situation, a short question the video answers, a feeling in two or three words. It must suit this subject (a recipe hook talks about the food, a trip hook about the place).",
    "9. With no speech, on-screen text tells the story: after the hook, add callouts that name what is happening (the exercise, the step, the place, the moment) about every 3-5 s, each tied to the moment id of the shot it describes, plus one emphasis word on the strongest beat. Describe only what is visible.",
    ...(offerFit ? ["10. Clips marked offShape are filmed in a different shape than the edit. Choose fit per shot: crop when one subject carries the shot, blur when the whole frame matters."] : []),
    GRAPHICS_GUIDE,
    "",
    JSON.stringify(brief),
  ].join("\n");

  const { res } = await generate({
    task: "plan",
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: responseSchema(effects, transitions, offerFit), temperature: 0.7, seed: options.seed },
    thinking: ThinkingLevel.MEDIUM,
    timeoutMs: 90_000,
    usage,
  });
  if (!res.text) throw new Error("Planner returned an empty response");
  const plan = AiPlanSchema.parse(JSON.parse(res.text));

  const strength = { minimal: 0.3, medium: 0.6, max: 0.9 }[level];
  const shots: Shot[] = [];
  const spans = new Map<string, { start: number; end: number }>();
  let at = 0;
  for (const s of plan.shots) {
    const seg = ids.get(s.moment);
    if (!seg) continue;
    // Allow a little slack outside the moment, never outside the clip.
    const asset = ctx.assets.find((a) => a.id === seg.assetId)!;
    const a = clamp(Math.min(s.in, s.out), Math.max(0, seg.start - 0.5), asset.duration);
    const b = clamp(Math.max(s.in, s.out), 0, Math.min(asset.duration, seg.end + 0.5));
    if (b - a < 0.35) continue;
    // Slow motion only stays smooth on high-frame-rate footage; on 24-30 fps clips it stutters.
    const speed = clamp(s.speed ?? 1, 0.5, 1.5);
    shots.push({
      assetId: seg.assetId,
      in: a,
      out: b,
      speed: speed < 1 && (asset.fps ?? 30) < 48 ? 1 : speed,
      cx: seg.subjectX,
      cy: seg.subjectY,
      effect: (effects as string[]).includes(s.effect) ? (s.effect as Shot["effect"]) : "none",
      strength,
      transitionIn: (transitions as string[]).includes(s.transitionIn) ? (s.transitionIn as Shot["transitionIn"]) : "cut",
      keepAudio: keepAudioFor(ctx, seg),
      ...(s.fit === "blur" && offShape(asset, options.aspect) ? { fit: "blur" as const } : {}),
    });
    const d = shotDuration(shots[shots.length - 1]!);
    if (!spans.has(s.moment)) spans.set(s.moment, { start: at, end: at + d });
    at += d;
  }
  if (!shots.length) throw new Error("Planner produced no valid shots");

  // Hook text the user asked for ("hook: NO DAYS OFF", `add "DAY 47"`) is used exactly as written.
  let graphics = toGraphics(anchorGraphics(plan.graphics, spans));
  const asked = hookFromNote(options.note);
  if (asked && options.graphics !== "off") graphics = [{ type: "hook", start: 0, end: 2.5, text: asked }, ...graphics.filter((g) => g.type !== "hook")];
  return { shots: keepPace(ctx, shots, effects), texts: plan.texts, graphics, title: plan.title || `${preset.label} edit` };
}

/**
 * Models don't always respect the style's pacing (a 4 s shot in a hype reel kills it). Silent shots that run well
 * past the style's longest shot are cut into a few pieces with alternating framing — the punch-in pattern editors
 * use on long takes. Speech shots are left whole so no word is cut.
 */
function keepPace(ctx: PlanContext, shots: Shot[], effects: readonly string[]): Shot[] {
  const { preset } = ctx;
  const beats = ctx.beatInterval ? shotBeatsFor(preset, ctx.beatInterval) : preset.shotBeats;
  const longest = ctx.beatInterval ? Math.max(...beats) * ctx.beatInterval : preset.shotSeconds[1];
  const piece = ctx.beatInterval ? Math.max(0.5, (beats[0] ?? 2) * ctx.beatInterval) : (preset.shotSeconds[0] + preset.shotSeconds[1]) / 2;
  const looks = (["punch_in", "zoom_in", "none"] as Shot["effect"][]).filter((e) => e === "none" || effects.includes(e));
  const out: Shot[] = [];
  for (const s of shots) {
    const dur = shotDuration(s);
    if (s.keepAudio || dur <= longest * 1.35 || dur < 1.2) {
      out.push(s);
      continue;
    }
    const n = Math.max(2, Math.round(dur / piece));
    const step = (s.out - s.in) / n;
    for (let i = 0; i < n; i++) {
      out.push({ ...s, in: s.in + i * step, out: s.in + (i + 1) * step, effect: i === 0 ? s.effect : looks[i % looks.length]!, transitionIn: i === 0 ? s.transitionIn : "cut" });
    }
  }
  return out;
}
