import { z } from "zod";
import { addUsage, generate, ThinkingLevel } from "./ai";
import { inPart, partLabel, partRequest, partSpan, replacePart, type Part } from "./part";
import { candidates, keepAudioFor, offShape, wordsFor, type PlanContext } from "./plan-common";
import { anchorGraphics, GRAPHICS_JSON_SCHEMA, LooseGraphicsSchema, looseText, toGraphics } from "./plan-ai";
import { RevisionNotUnderstood } from "./plan-revise";
import { allowedEffects, allowedTransitions, VIBE_PRESETS } from "./presets";
import { shotDuration, type EDL, type Graphic, type ManualEdit, type Segment, type Shot, type Usage } from "./types";
import { clamp, overlap } from "./util";

/** Longest video a part change may make (the engine's limit, or the video's own length if it's already longer). */
const MAX_SECONDS = 180;

const AiPartSchema = z.object({
  reply: looseText(400).transform((t) => t ?? "Done."),
  /** false: the request is about the whole video, or impossible here. Nothing changes and the reply says why. */
  applies: z.preprocess((v) => !(v === false || v === "false"), z.boolean()),
  // Not cleaned like the rest: an unreadable list must fail the request, never read as "remove the part".
  shots: z.array(
    z.object({
      from: z.coerce.string(),
      in: z.coerce.number(),
      out: z.coerce.number(),
      effect: z.string().catch("none"),
      transitionIn: z.string().catch("cut"),
      fit: z.string().optional().catch(undefined),
    }),
  ),
  graphics: LooseGraphicsSchema,
});

function schema(effects: string[], transitions: string[], types: string[], talking: boolean) {
  const g = GRAPHICS_JSON_SCHEMA.items;
  return {
    type: "object",
    properties: {
      reply: { type: "string", description: "One or two friendly sentences to the user saying what you changed in this part, naming shots by number (shot 3), never by ids like s3 or m12. Be honest if something isn't possible." },
      applies: { type: "boolean", description: "false when the request is about the whole video (its length, style, music, captions, format or look) or can't be done in this part: nothing changes then." },
      shots: {
        type: "array",
        description: "The complete new list of shots for THIS PART only, in playback order. An empty list removes the part.",
        items: {
          type: "object",
          properties: {
            from: { type: "string", description: talking ? "The id of one of the part's shots, e.g. s3." : "s3 = shot 3 of the part (kept, maybe trimmed); m12 = footage from moment m12." },
            in: { type: "number", description: "Start in the source clip (seconds)." },
            out: { type: "number", description: "End in the source clip (seconds)." },
            effect: { type: "string", enum: effects },
            transitionIn: { type: "string", enum: transitions, description: "Transition into this shot." },
            fit: { type: "string", enum: ["crop", "blur"], description: "crop fills the frame; blur shows the whole shot over a blurred copy (only matters for clips filmed in another shape)" },
          },
          required: ["from", "in", "out", "effect", "transitionIn"],
        },
      },
      graphics: {
        type: "array",
        description: "The complete list of text and graphics for this part, in seconds from the START OF THE PART (0 = where it begins).",
        items: {
          ...g,
          properties: {
            ...g.properties,
            type: { type: "string", enum: types },
            start: { type: "number", description: "Seconds from the start of the part." },
            end: { type: "number", description: "Seconds from the start of the part." },
            moment: { type: "string", description: "callout, number or emphasis: the id of the shot it describes (s3 or m12), so it shows on that picture." },
          },
        },
      },
    },
    required: ["reply", "applies", "shots", "graphics"],
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** A shot as text whatever order its fields were set in (unset fields left out). */
const canon = (s: Shot) =>
  JSON.stringify(
    Object.keys(s)
      .sort()
      .filter((k) => s[k as keyof Shot] !== undefined)
      .map((k) => [k, s[k as keyof Shot]]),
  );

/**
 * Change one part of an edit (shots `part.from`..`part.to`) from a request in words. The AI sees the part, a little
 * of what's around it and the footage it could use, and returns the part's new shots and text. Everything outside the
 * part stays exactly as it was: the result is a hand edit, rendered as arranged. Throws RevisionNotUnderstood (nothing
 * is charged) when the request is about the whole video, can't be done, or changes nothing.
 */
export async function planPart(ctx: PlanContext, previous: EDL, instruction: string, part: Part, usage: Usage): Promise<{ reply: string; edit: ManualEdit }> {
  const { options } = ctx;
  const n = previous.shots.length;
  const label = partLabel(part);
  if (part.to > n) throw new RevisionNotUnderstood(`This version has ${n} shot${n === 1 ? "" : "s"}, so ${label} isn't there. Select the part again.`);
  // A talking edit is cut on the words: only its own shots, so no sentence gets cut in half by other footage.
  const talking = Boolean(previous.talking);
  const own = previous.shots.slice(part.from - 1, part.to);
  const effects = [...new Set<string>([...allowedEffects(VIBE_PRESETS[options.vibe], "max"), ...own.map((s) => s.effect)])];
  const transitions = [...new Set<string>([...allowedTransitions(VIBE_PRESETS[options.vibe], "max"), ...own.map((s) => s.transitionIn)])];
  const types = ["callout", "number", "list", "emphasis", ...(part.from === 1 ? ["hook"] : []), ...(part.to === n ? ["cta"] : [])];

  const segments = (assetId: string): Segment[] => ctx.analyses.find((a) => a.assetId === assetId)?.segments ?? [];
  const describe = (s: Shot) => {
    let best: Segment | null = null;
    let bestOv = 0;
    for (const seg of segments(s.assetId)) {
      const ov = overlap(seg.start, seg.end, s.in, s.out);
      if (ov > bestOv) [best, bestOv] = [seg, ov];
    }
    return best?.description ?? "";
  };
  const says = (s: Shot) =>
    wordsFor(ctx, s.assetId)
      .filter((w) => w.start >= s.in - 0.05 && w.end <= s.out + 0.05)
      .map((w) => w.text)
      .join(" ")
      .slice(0, 240);
  const brief = (s: Shot, k: number) => {
    const said = says(s);
    return { id: `s${k}`, clip: s.assetId, in: r2(s.in), out: r2(s.out), seconds: r2(shotDuration(s)), effect: s.effect, transitionIn: s.transitionIn, ...(s.fit ? { fit: s.fit } : {}), what: describe(s), ...(said ? { says: said } : {}) };
  };
  const around = (s: Shot, k: number) => ({ id: `s${k}`, seconds: r2(shotDuration(s)), what: describe(s) });

  const ids = new Map<string, Segment>();
  const moments = talking
    ? []
    : candidates(ctx)
        .sort((a, b) => b.score - a.score)
        .slice(0, 80)
        .map((c) => c.seg)
        .sort((a, b) => a.assetId.localeCompare(b.assetId, undefined, { numeric: true }) || a.start - b.start)
        .map((s, i) => {
          ids.set(`m${i + 1}`, s);
          return { id: `m${i + 1}`, clip: s.assetId, start: r2(s.start), end: r2(s.end), what: s.description, interest: r2(s.interest), speech: s.hasSpeech };
        });

  const span = partSpan(previous.shots.map(shotDuration), part);
  const partText = (previous.graphics ?? [])
    .filter((g) => inPart(g, span))
    .map((g) => ({ type: g.type, start: r2(g.start - span.start), end: r2(g.end - span.start), text: g.text, ...(g.value ? { value: g.value } : {}), ...(g.items?.length ? { items: g.items } : {}) }));
  const data = {
    instruction,
    part: { shots: label, seconds: r2(span.end - span.start), startsAt: r2(span.start), videoSeconds: r2(previous.duration) },
    settings: { style: options.vibe, animation: options.animation, format: options.aspect, captions: options.captions.enabled ? options.captions.style : "off", motionGraphics: options.graphics, look: options.design },
    before: previous.shots.slice(Math.max(0, part.from - 4), part.from - 1).map((s, i) => around(s, Math.max(1, part.from - 3) + i)),
    partShots: own.map((s, i) => brief(s, part.from + i)),
    after: previous.shots.slice(part.to, part.to + 3).map((s, i) => around(s, part.to + 1 + i)),
    partText,
    moments,
  };
  const prompt = [
    `You are KivoEdit, an AI video editor. The user selected one part of their edit (${label}) and wants to change only that part.`,
    "Return the new shots for THAT PART only, in playback order. The shots before and after it stay exactly as they are, and so do the settings (style, music, captions, format and look).",
    talking
      ? "This is a talking video, cut on the words: use only the part's own shots (from = s3 and so on), in their order. You may drop a shot, trim it inside its own in/out, or change its effect, transition or fit."
      : "To keep one of the part's shots, use its id (e.g. s3) as from, with its in/out: you may trim it inside its clip and change its effect, transition or fit. For other footage, use a moment id (e.g. m12) as from, with in/out inside that moment (seconds in the source clip).",
    "Change only what they asked for and keep the rest of the part as it is. A shorter or longer part is fine when they ask for it. An empty list removes the part, only when they ask for that.",
    "graphics: the complete list of text and graphics for this part, in seconds from the start of the part. Keep the current ones (partText) unless asked.",
    "In the reply, say what changed in plain words and call shots by their number (shot 3); never mention ids like s3 or m12.",
    "If the request is about the whole video (its length, style, music, captions, format or look) or can't be done in this part, set applies to false, keep the part as it is, and say in the reply that they can clear the selection to change the whole video.",
    `Text types: callout (a 1-3 word label for what's on screen), number (a value and a 1-3 word label, when a number is said or shown), list (a title and 2-5 short items), emphasis (ONE word at a peak moment, sparingly)${part.from === 1 ? ", hook (2-7 punchy words in the first 2.5 s of the video)" : ""}${part.to === n ? ", cta (a short ask in the last 2 s of the video)" : ""}. Base every text on what the footage or speech shows; never invent facts, names or numbers.`,
    "",
    JSON.stringify(data),
  ].join("\n");

  const { res } = await generate({
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: schema(effects, transitions, types, talking), temperature: 0.4, seed: options.seed },
    thinking: ThinkingLevel.MEDIUM,
    timeoutMs: 75_000,
  });
  addUsage(usage, res);
  if (!res.text) throw new Error("Empty AI response");
  const out = AiPartSchema.parse(JSON.parse(res.text));
  if (!out.applies) throw new RevisionNotUnderstood(out.reply);

  const strength = { minimal: 0.3, medium: 0.6, max: 0.9 }[options.animation];
  const shots: Shot[] = [];
  const spans = new Map<string, { start: number; end: number }>();
  let at = 0;
  for (const s of out.shots) {
    const id = s.from.trim().toLowerCase();
    const effect = effects.includes(s.effect) ? (s.effect as Shot["effect"]) : null;
    const transitionIn = transitions.includes(s.transitionIn) ? (s.transitionIn as Shot["transitionIn"]) : null;
    let shot: Shot;
    const kept = /^s(\d+)$/.exec(id);
    if (kept) {
      const k = Number(kept[1]);
      if (k < part.from || k > part.to) continue;
      const orig = previous.shots[k - 1]!;
      const asset = ctx.assets.find((x) => x.id === orig.assetId);
      if (!asset) continue;
      let a = Math.min(s.in, s.out);
      let b = Math.max(s.in, s.out);
      // The brief rounds times: a shot handed back as it was keeps its exact cut.
      if (!Number.isFinite(a) || !Number.isFinite(b) || (Math.abs(a - orig.in) < 0.02 && Math.abs(b - orig.out) < 0.02)) [a, b] = [orig.in, orig.out];
      const [lo, hi] = talking ? [orig.in, orig.out] : [0, asset.duration];
      a = clamp(a, lo, hi);
      b = clamp(b, lo, hi);
      if (b - a < 0.35) continue;
      // An intro freeze belongs to the shot as it was cut.
      const { intro, ...rest } = orig;
      shot = { ...rest, ...(intro && a === orig.in && b === orig.out ? { intro } : {}), in: a, out: b, effect: effect ?? orig.effect, transitionIn: transitionIn ?? orig.transitionIn };
      if (s.fit === "crop") delete shot.fit;
      else if (s.fit === "blur" && offShape(asset, options.aspect)) shot.fit = "blur";
    } else {
      const seg = ids.get(id);
      if (!seg) continue;
      const asset = ctx.assets.find((x) => x.id === seg.assetId);
      if (!asset) continue;
      const a = clamp(Math.min(s.in, s.out), Math.max(0, seg.start - 0.5), asset.duration);
      const b = clamp(Math.max(s.in, s.out), 0, Math.min(asset.duration, seg.end + 0.5));
      if (b - a < 0.35) continue;
      shot = {
        assetId: seg.assetId,
        in: a,
        out: b,
        speed: 1,
        cx: seg.subjectX,
        cy: seg.subjectY,
        effect: effect ?? "none",
        strength,
        transitionIn: transitionIn ?? "cut",
        keepAudio: keepAudioFor(ctx, seg),
        ...(s.fit === "blur" && offShape(asset, options.aspect) ? { fit: "blur" as const } : {}),
      };
    }
    shots.push(shot);
    const d = shotDuration(shot);
    if (!spans.has(id)) spans.set(id, { start: at, end: at + d });
    at += d;
  }
  // The video opens on a cut.
  if (part.from === 1 && shots[0]) shots[0] = { ...shots[0], transitionIn: "cut" };
  // Never longer than the engine allows: the part loses shots from its end.
  const rest = previous.duration - (span.end - span.start);
  const cap = Math.max(MAX_SECONDS, previous.duration);
  while (shots.length && rest + shots.reduce((t, s) => t + shotDuration(s), 0) > cap + 0.01) shots.pop();
  if (!shots.length && part.from === 1 && part.to === n) throw new RevisionNotUnderstood("That would remove the whole video. Select fewer shots, or ask for a change instead.");

  const graphics: Graphic[] = toGraphics(anchorGraphics(out.graphics.map((g) => ({ ...g, moment: g.moment?.trim().toLowerCase() })), spans));
  const same =
    shots.length === own.length &&
    shots.every((s, i) => canon(s) === canon(own[i]!)) &&
    graphics.length === partText.length &&
    graphics.every((g, i) => g.type === partText[i]!.type && g.text === partText[i]!.text && Math.abs(g.start - partText[i]!.start) < 0.05 && Math.abs(g.end - partText[i]!.end) < 0.05);
  if (same) {
    throw new RevisionNotUnderstood(`I couldn't find anything to change in ${label} for that. Try saying what should be different, like “more motion here” or “use a different shot”.`);
  }
  return { reply: out.reply.slice(0, 400), edit: { ...replacePart(previous, part, shots, graphics), summary: partRequest(part, instruction).slice(0, 200) } };
}
