import { z } from "zod";
import { captionLanguageRequest, LANGUAGE_NAMES } from "./translate";
import { DESIGN_INFO, DESIGNS, lookMenu, lookRequest } from "./design";
import { generate, ThinkingLevel } from "./ai";
import { candidates, keepAudioFor, offShape, type DraftPlan, type PlanContext } from "./plan-common";
import { allowedEffects, allowedTransitions, VIBE_PRESETS } from "./presets";
import { anchorGraphics, GRAPHICS_GUIDE, GRAPHICS_JSON_SCHEMA, LooseGraphicsSchema, looseText, toGraphics } from "./plan-ai";
import {
  shotDuration,
  ANIMATION_LEVELS,
  ASPECTS,
  CAPTION_STYLE_IDS,
  GRAPHICS_LEVELS,
  GraphicSchema,
  VIBES,
  CAPTION_LANGUAGES,
  GRADE_IDS,
  MUSIC_MODES,
  FX_INFO,
  FX_KEYS,
  GRADE_INFO,
  type AnimationLevel,
  type EDL,
  type EditOptions,
  type GradeId,
  type Segment,
  type Shot,
  type Usage,
} from "./types";
import { clamp, overlap } from "./util";
import { revisionMayRecut } from "./quality";

export type OptionsPatch = Partial<Pick<EditOptions, "length" | "vibe" | "animation" | "aspect" | "music" | "seed" | "musicSeed" | "graphics" | "emojis" | "zooms" | "broll" | "sfx" | "design" | "colorGrade">> & {
  captions?: Partial<EditOptions["captions"]>;
  /** Effects to switch on or off, and a colour grade (null: back to the style's own). */
  fx?: Partial<Omit<EditOptions["fx"], "grade">> & { grade?: GradeId | null };
};

/** Settings set exactly, for a restyle (an agent's kivoedit_restyle, or the AI editor's restyle tool). */
export const SettingsInput = z
  .object({
    design: z.enum(["none", ...DESIGNS]).optional(),
    vibe: z.enum(VIBES).optional(),
    length: z.number().int().min(5).max(180).optional(),
    graphics: z.enum(GRAPHICS_LEVELS).optional(),
    music: z.enum(MUSIC_MODES).optional(),
    captions: z.object({ enabled: z.boolean().optional(), style: z.enum(CAPTION_STYLE_IDS).optional(), language: z.enum(CAPTION_LANGUAGES).optional() }).strict().optional(),
    /** A colour grade by name: auto = the style's own, none = no grade. */
    grade: z.enum(["auto", ...GRADE_IDS, "none"]).optional(),
    /** Template effects to switch on (true) or off (false). */
    fx: z
      .object({
        velocity: z.boolean().optional(),
        flash: z.boolean().optional(),
        shake: z.boolean().optional(),
        letterbox: z.boolean().optional(),
        intro: z.boolean().optional(),
        outline: z.boolean().optional(),
        clones: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .refine((v) => Object.values(v).some((x) => x !== undefined && (typeof x !== "object" || Object.keys(x).length > 0)), "Choose at least one setting to change.");

/** The settings that were given, as an options patch (keys left undefined are dropped, captions included). */
export function settingsPatch(v: z.infer<typeof SettingsInput>): OptionsPatch {
  const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined)) as Partial<T>;
  const { captions, grade, fx, ...rest } = v;
  const caps = captions ? defined(captions) : {};
  // A grade by name turns grading on; "auto" goes back to the style's own (null survives the job's JSON).
  const effects = { ...(fx ? defined(fx) : {}), ...(grade && grade !== "none" ? { grade: grade === "auto" ? null : grade } : {}) };
  return {
    ...defined(rest),
    ...(Object.keys(caps).length ? { captions: caps } : {}),
    ...(grade ? { colorGrade: grade !== "none" } : {}),
    ...(Object.keys(effects).length ? { fx: effects } : {}),
  };
}

/**
 * Requests about the captions and the finishing switches that plain words settle on their own: the captions' language,
 * size and place, and emojis, zooms, B-roll and sound effects on or off. They're applied whichever editor (AI or rules)
 * answers the rest of the request. `done` lists what changed, for the reply.
 */
export function quickTweaks(text: string, o: EditOptions): { patch: OptionsPatch; done: string[] } {
  const t = text.toLowerCase();
  const patch: OptionsPatch = {};
  const done: string[] = [];
  const caps = "(caption|captions|subtitle|subtitles|subs|text)";
  const lang = captionLanguageRequest(text);
  if (lang) {
    patch.captions = { ...patch.captions, enabled: true, language: lang === "original" ? undefined : lang };
    done.push(lang === "original" ? "captions in the spoken language" : `captions in ${LANGUAGE_NAMES[lang]}`);
  }
  const size = o.captions.size ?? 1;
  if (new RegExp(`\\b(bigger|larger|huge|giant|bolder)\\b.*\\b${caps}\\b|\\b${caps}\\b.*\\b(bigger|larger)\\b`).test(t)) {
    patch.captions = { ...patch.captions, enabled: true, size: Math.min(1.6, Math.round(size * 1.25 * 100) / 100) };
    done.push("bigger captions");
  } else if (new RegExp(`\\b(smaller|tiny|less big)\\b.*\\b${caps}\\b|\\b${caps}\\b.*\\bsmaller\\b`).test(t)) {
    patch.captions = { ...patch.captions, enabled: true, size: Math.max(0.6, Math.round((size / 1.25) * 100) / 100) };
    done.push("smaller captions");
  }
  const at = t.match(new RegExp(`\\b${caps}\\b[^.]*\\b(?:at|to|on|in) the (top|middle|center|centre|bottom)\\b|\\b(top|middle|center|centre|bottom) ${caps}\\b`));
  if (at) {
    const where = (at[2] ?? at[3] ?? "").replace(/center|centre/, "middle") as "top" | "middle" | "bottom";
    if (where) {
      patch.captions = { ...patch.captions, enabled: true, position: where };
      done.push(`captions at the ${where}`);
    }
  }
  const toggle = (key: "emojis" | "zooms" | "broll" | "sfx", words: string, label: string) => {
    if (new RegExp(`\\b(no|remove|without|turn off|hide|stop)\\b[^.]*\\b(${words})\\b`).test(t)) {
      patch[key] = false;
      done.push(`no ${label}`);
    } else if (new RegExp(`\\b(add|more|turn on|with|put)\\b[^.]*\\b(${words})\\b`).test(t) && !o[key]) {
      patch[key] = true;
      done.push(label);
    }
  };
  toggle("emojis", "emoji|emojis", "emojis");
  toggle("zooms", "zoom|zooms|zoom-ins|punch-ins", "zooms");
  toggle("broll", "b-roll|broll|b roll|cutaways|stock footage", "B-roll");
  toggle("sfx", "sound effects|sfx|sounds", "sound effects");
  const effect = (key: "velocity" | "flash" | "shake" | "letterbox" | "intro" | "outline" | "clones", words: string, label: string) => {
    if (new RegExp(`\\b(no|remove|without|turn off|stop|less)\\b[^.]*\\b(${words})\\b`).test(t)) {
      patch.fx = { ...patch.fx, [key]: false };
      done.push(`no ${label}`);
    } else if (new RegExp(`\\b(add|more|turn on|with|put|use)\\b[^.]*\\b(${words})\\b`).test(t)) {
      patch.fx = { ...patch.fx, [key]: true };
      done.push(label);
    }
  };
  effect("velocity", "speed ramps?|velocity|ramps?", "speed ramps");
  effect("flash", "flash|flashes|strobe", "beat flashes");
  effect("shake", "shake|shakes|camera shake", "beat shake");
  effect("letterbox", "cinema bars|black bars|letterbox", "cinema bars");
  effect("intro", "character intro|intro freeze|freeze frame intro|freeze-frame intro|freeze intro|player intro|car intro", "a character intro");
  effect("outline", "neon outlines?|glow outlines?|glowing outlines?|beat outlines?|outline effect", "a beat outline");
  effect("clones", "clone trail|clone effect|clones|echo trail|ghost trail|afterimages?|motion trail", "a clone trail");
  // A designed look by name ("make it a gilded edit", "velvet look", "text behind me"), with that look's captions.
  const look = lookRequest(text);
  if (look && look !== o.design) {
    Object.assign(patch, withLook(patch, look, o));
    done.push(look === "none" ? "no designed look" : `the ${DESIGN_INFO[look].label} look`);
  }
  return { patch, done };
}

/**
 * Switching to a designed look brings that look's caption style (unless one was chosen in the same change) and at
 * least subtle graphics; "none" just drops the look. Used for plain words and for direct setting changes (agents).
 */
export function withLook(patch: OptionsPatch, look: EditOptions["design"], o: EditOptions): OptionsPatch {
  const next: OptionsPatch = { ...patch, design: look };
  if (look === "none") return next;
  if (o.captions.enabled && next.captions?.enabled !== false && !next.captions?.style) next.captions = { ...next.captions, style: DESIGN_INFO[look].caption };
  if (o.graphics === "off" && !next.graphics) next.graphics = "subtle";
  return next;
}

/** A direct setting change in a few words, for the chat and the version list ("Velvet look · cinematic style · 30 s"). */
export function settingsLabel(patch: OptionsPatch): string {
  const parts: string[] = [];
  if (patch.design) parts.push(patch.design === "none" ? "No designed look" : `${DESIGN_INFO[patch.design].label} look`);
  if (patch.vibe) parts.push(`${VIBE_PRESETS[patch.vibe].label} style`);
  if (patch.length) parts.push(`${patch.length} s`);
  if (patch.aspect) parts.push(`format ${patch.aspect}`);
  if (patch.graphics) parts.push(`motion graphics ${patch.graphics}`);
  if (patch.animation) parts.push(`${patch.animation} animation`);
  if (patch.music) parts.push(patch.music === "auto" ? "library music" : patch.music === "original" ? "the clips' own sound" : "no music");
  if (patch.captions?.enabled === false) parts.push("captions off");
  else {
    if (patch.captions?.style) parts.push(`${patch.captions.style} captions`);
    if (patch.captions?.language) parts.push(`captions in ${LANGUAGE_NAMES[patch.captions.language]}`);
  }
  if (patch.colorGrade === false) parts.push("no colour grade");
  else if (patch.fx?.grade) parts.push(`${GRADE_INFO[patch.fx.grade].label} grade`);
  else if (patch.fx?.grade === null) parts.push("the style's own grade");
  const on = FX_KEYS.filter((k) => patch.fx?.[k] === true).map((k) => FX_INFO[k].label.toLowerCase());
  const off = FX_KEYS.filter((k) => patch.fx?.[k] === false).map((k) => FX_INFO[k].label.toLowerCase());
  if (on.length) parts.push(on.join(", "));
  if (off.length) parts.push(`no ${off.join(", ")}`);
  if (!parts.length) return "New settings";
  const text = parts.join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type Fix = "shorter" | "longer" | "more_animation" | "less_animation" | "new_music" | "captions_on" | "captions_off" | "regenerate";

/** Thrown when an instruction can't be understood (no AI available, or nothing actionable). Nothing is charged. */
/** The request couldn't be turned into a change. `detail` says why the AI failed (for logs, not the user). */
export class RevisionNotUnderstood extends Error {
  constructor(
    message: string,
    readonly detail: string | null = null,
  ) {
    super(message);
  }
}

const LENGTH_STEPS = [10, 15, 20, 30, 45, 60, 90];

export function applyPatch(options: EditOptions, patch: OptionsPatch): EditOptions {
  const { captions, fx, ...rest } = patch;
  const { grade, ...switches } = fx ?? {};
  const next: EditOptions = { ...options, ...rest, captions: { ...options.captions, ...captions }, fx: { ...options.fx, ...switches } };
  if (grade === null) delete next.fx.grade;
  else if (grade) next.fx.grade = grade;
  // A new style brings its own pacing and transitions: a reference video's no longer apply.
  if (patch.vibe && patch.vibe !== options.vibe) {
    delete next.pace;
    delete next.transitions;
  }
  return next;
}

const stepLevel = (level: AnimationLevel, dir: 1 | -1): AnimationLevel =>
  ANIMATION_LEVELS[clamp(ANIMATION_LEVELS.indexOf(level) + dir, 0, ANIMATION_LEVELS.length - 1)]!;

/** One-tap fix buttons: deterministic option changes, no AI needed. */
export function patchForFix(fix: Fix, o: EditOptions): { patch: OptionsPatch; reply: string } {
  switch (fix) {
    case "shorter": {
      const length = [...LENGTH_STEPS].reverse().find((s) => s < o.length) ?? Math.max(5, Math.round(o.length * 0.7));
      return { patch: { length }, reply: `Made it shorter: ${length}s.` };
    }
    case "longer": {
      const length = LENGTH_STEPS.find((s) => s > o.length) ?? Math.min(180, Math.round(o.length * 1.3));
      return { patch: { length }, reply: `Made it longer: ${length}s (if there's enough footage).` };
    }
    case "more_animation": {
      const animation = stepLevel(o.animation, 1);
      return { patch: { animation, seed: o.seed + 1 }, reply: animation === o.animation ? "Already at max animation — gave you a fresh take." : `More animation: ${animation}.` };
    }
    case "less_animation": {
      const animation = stepLevel(o.animation, -1);
      return { patch: { animation, seed: o.seed + 1 }, reply: animation === o.animation ? "Already at minimal animation — gave you a fresh take." : `Calmer edit: ${animation} animation.` };
    }
    case "new_music":
      return { patch: { musicSeed: o.musicSeed + 1, music: "auto" }, reply: "Swapped the music and re-cut to the new beat." };
    case "captions_on":
      return { patch: { captions: { enabled: true } }, reply: "Captions are on." };
    case "captions_off":
      return { patch: { captions: { enabled: false } }, reply: "Captions are off." };
    case "regenerate":
      return { patch: { seed: o.seed + 1 }, reply: "Here's a fresh take on the same footage." };
  }
}

/** Fallback when no AI key is set: understand common requests with simple rules. */
export function parseInstruction(text: string, o: EditOptions): { patch: OptionsPatch; reply: string } | null {
  const t = text.toLowerCase();
  const patch: OptionsPatch = {};
  const done: string[] = [];

  const secs = t.match(/(\d{1,3})\s*(s|sec|secs|second|seconds)\b/);
  if (secs) {
    patch.length = clamp(Number(secs[1]), 5, 180);
    done.push(`length ${patch.length}s`);
  } else if (/\b(shorter|shorten|cut it down|too long)\b/.test(t)) {
    patch.length = patchForFix("shorter", o).patch.length!;
    done.push(`shorter (${patch.length}s)`);
  } else if (/\b(longer|extend|too short)\b/.test(t)) {
    patch.length = patchForFix("longer", o).patch.length!;
    done.push(`longer (${patch.length}s)`);
  }

  if (/\b(more|add|extra|crazier|wilder)\b.*\b(zoom|zooms|animation|effects|energy|motion|transitions)\b|\bmore energetic\b/.test(t)) {
    patch.animation = stepLevel(o.animation, 1);
    done.push(`${patch.animation} animation`);
  } else if (/\b(less|fewer|no|calmer|simpler|subtle)\b.*\b(zoom|zooms|animation|effects|motion|transitions)\b|\bcalmer\b|\bsimpler\b/.test(t)) {
    patch.animation = stepLevel(o.animation, -1);
    done.push(`${patch.animation} animation`);
  }

  if (/\b(no|remove|without|turn off|hide)\b.*\b(caption|captions|subtitles|text)\b/.test(t)) {
    patch.captions = { enabled: false };
    done.push("captions off");
  } else if (/\b(add|turn on|show|with)\b.*\b(caption|captions|subtitles)\b/.test(t)) {
    patch.captions = { enabled: true };
    done.push("captions on");
  }
  const quick = quickTweaks(text, o);
  Object.assign(patch, { ...quick.patch, captions: { ...patch.captions, ...quick.patch.captions } });
  if (!quick.patch.captions) delete patch.captions;
  done.push(...quick.done);
  for (const style of CAPTION_STYLE_IDS) {
    if (new RegExp(`\\b${style}\\b.*\\b(caption|captions|style)\\b|\\b(caption|captions)\\b.*\\b${style}\\b`).test(t)) {
      patch.captions = { ...patch.captions, enabled: true, style };
      done.push(`${style} captions`);
    }
  }

  for (const vibe of VIBES) {
    if (new RegExp(`\\b(make it|more|go|switch to)\\b.*\\b${vibe}\\b|\\b${vibe}\\b\\s+(vibe|style|edit)`).test(t)) {
      patch.vibe = vibe;
      done.push(`${VIBE_PRESETS[vibe].label} vibe`);
      break;
    }
  }

  if (/\b(square|1:1)\b/.test(t)) patch.aspect = "1:1";
  else if (/\b(horizontal|landscape|16:9|youtube)\b/.test(t)) patch.aspect = "16:9";
  else if (/\b(vertical|portrait|9:16|reel|tiktok)\b/.test(t)) patch.aspect = "9:16";
  if (patch.aspect && patch.aspect !== o.aspect) done.push(`${patch.aspect} format`);
  else delete patch.aspect;

  if (/\b(different|another|new|change|swap)\b.*\b(music|song|track|beat)\b/.test(t)) {
    patch.musicSeed = o.musicSeed + 1;
    patch.music = "auto";
    done.push("new music");
  } else if (/\b(no music|remove (the )?music|without music)\b/.test(t)) {
    patch.music = "none";
    done.push("no music");
  }

  if (/\b(no|remove|without|turn off|hide)\b.*\b(motion graphics|graphics|text overlays?)\b/.test(t)) {
    patch.graphics = "off";
    done.push("motion graphics off");
  } else if (/\b(more|add|rich|lots of)\b.*\b(motion graphics|graphics|text animations?|overlays?)\b/.test(t)) {
    patch.graphics = o.graphics === "off" ? "subtle" : "rich";
    done.push(`${patch.graphics} motion graphics`);
  }

  if (/\b(regenerate|try again|redo|different (take|version|edit)|start over)\b/.test(t)) {
    patch.seed = o.seed + 1;
    done.push("a fresh take");
  }

  if (!done.length) return null;
  return { patch, reply: `Done: ${done.join(", ")}.` };
}

/* ---------------- AI revision ---------------- */

const KEEP = "unchanged";
// Cleaned, not rejected (see LooseGraphicSchema): an odd optional field must not fail the user's chat request.
const keep = z.string().catch(KEEP).default(KEEP);
const AiRevisionSchema = z.object({
  reply: looseText(400).transform((t) => t ?? "Done."),
  changes: z.object({
    length: z.coerce.number().catch(0),
    vibe: keep,
    animation: keep,
    aspect: keep,
    captions: keep,
    captionStyle: keep,
    music: keep,
    graphics: keep,
    look: keep,
  }),
  shots: z.array(z.object({ moment: z.coerce.string(), in: z.coerce.number(), out: z.coerce.number(), effect: z.string().catch("none"), transitionIn: z.string().catch("cut"), fit: z.string().optional().catch(undefined) })),
  texts: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })).catch([]).default([]),
  graphics: LooseGraphicsSchema,
});

function schema(effects: string[], transitions: string[]) {
  const shotItem = {
    type: "object",
    properties: {
      moment: { type: "string" },
      in: { type: "number" },
      out: { type: "number" },
      effect: { type: "string", enum: effects },
      transitionIn: { type: "string", enum: transitions },
      fit: { type: "string", enum: ["crop", "blur"], description: "crop fills the frame; blur shows the whole shot over a blurred copy (only matters for clips filmed in another shape)" },
    },
    required: ["moment", "in", "out", "effect", "transitionIn"],
  };
  return {
    type: "object",
    properties: {
      reply: { type: "string", description: "One or two friendly sentences to the user saying what you changed. Be honest if something isn't possible." },
      changes: {
        type: "object",
        description: `Settings to change. Use "${KEEP}" (or 0 for length) to keep a setting as it is.`,
        properties: {
          length: { type: "number", description: "New target length in seconds, or 0 = unchanged." },
          vibe: { type: "string", enum: [KEEP, ...VIBES] },
          animation: { type: "string", enum: [KEEP, ...ANIMATION_LEVELS] },
          aspect: { type: "string", enum: [KEEP, ...ASPECTS] },
          captions: { type: "string", enum: [KEEP, "on", "off"] },
          captionStyle: { type: "string", enum: [KEEP, ...CAPTION_STYLE_IDS] },
          music: { type: "string", enum: [KEEP, "new", "none", "original"] },
          graphics: { type: "string", enum: [KEEP, ...GRAPHICS_LEVELS], description: "Motion graphics amount." },
          look: {
            type: "string",
            enum: [KEEP, "none", ...DESIGNS],
            description: `A designed look around the person (they're cut out of the frame so graphics sit behind them), for someone talking to camera: ${lookMenu()}. none = no look.`,
          },
        },
        required: ["length", "vibe", "animation", "aspect", "captions", "captionStyle", "music", "graphics", "look"],
      },
      shots: { type: "array", description: "The complete new edit in playback order (not just the changed shots).", items: shotItem },
      graphics: { ...GRAPHICS_JSON_SCHEMA, description: "Complete list of motion graphics for the new edit (keep the current ones unless asked)." },
    },
    required: ["reply", "changes", "shots", "graphics"],
  };
}

/** The AI reads the current edit + the user's instruction and returns the complete revised edit plus setting changes. */
export async function planRevision(ctx: PlanContext, previous: EDL, instruction: string, usage: Usage): Promise<{ reply: string; patch: OptionsPatch; draft: DraftPlan }> {
  const { options, preset } = ctx;
  const effects = allowedEffects(VIBE_PRESETS[options.vibe], "max");
  const transitions = allowedTransitions(VIBE_PRESETS[options.vibe], "max");

  const segs = candidates(ctx)
    .sort((a, b) => b.score - a.score)
    .slice(0, 120)
    .map((c) => c.seg)
    .sort((a, b) => a.assetId.localeCompare(b.assetId, undefined, { numeric: true }) || a.start - b.start);
  const ids = new Map<string, Segment>();
  const moments = segs.map((s, i) => {
    ids.set(`m${i + 1}`, s);
    return { id: `m${i + 1}`, clip: s.assetId, start: +s.start.toFixed(2), end: +s.end.toFixed(2), what: s.description, interest: +s.interest.toFixed(2), speech: s.hasSpeech };
  });
  const momentOf = (shot: Shot) => {
    let best: string | null = null;
    let bestOv = 0;
    for (const [id, s] of ids) {
      const ov = s.assetId === shot.assetId ? overlap(s.start, s.end, shot.in, shot.out) : 0;
      if (ov > bestOv) [best, bestOv] = [id, ov];
    }
    return best;
  };
  const current = previous.shots.map((s) => ({ moment: momentOf(s), in: s.in, out: s.out, effect: s.effect, transitionIn: s.transitionIn, fit: s.fit ?? "crop" }));

  const brief = {
    instruction,
    currentSettings: {
      length: options.length,
      vibe: options.vibe,
      animation: options.animation,
      aspect: options.aspect,
      captions: options.captions.enabled ? options.captions.style : "off",
      music: options.music,
      motionGraphics: options.graphics,
      look: options.design,
    },
    currentEdit: { shots: current, graphics: previous.graphics ?? [] },
    moments,
  };
  const prompt = [
    "You are KivoEdit, an AI video editor. The user wants to change their current edit.",
    "Apply the instruction LITERALLY with the smallest sensible change: keep every shot, graphic, caption and setting they didn't ask to change. Never generic re-render.",
    "Improve quality only inside the requested change: hero <=86% width and <=12% behind head, captions bottom karaoke deduped vs hero, banner margins, takeover <=0.9s.",
    "Reply must name exactly what changed and what was preserved (version/change summary).",
    "Return the COMPLETE new list of shots (in/out must be inside the chosen moment). Use settings changes for length, vibe, animation, format, captions, music and the designed look.",
    "If the request is impossible (e.g. footage that doesn't exist), keep the edit and say so in the reply.",
    "\"Show the whole shot\", \"don't crop\" or \"fit the video\" means fit: blur on those shots; \"fill the screen\" means fit: crop.",
    GRAPHICS_GUIDE,
    "",
    JSON.stringify(brief),
  ].join("\n");

  const { res } = await generate({
    task: "chat",
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: schema(effects, transitions), temperature: 0.4, seed: options.seed },
    thinking: ThinkingLevel.MEDIUM,
    timeoutMs: 75_000,
    usage,
  });
  if (!res.text) throw new Error("Empty AI response");
  const out = AiRevisionSchema.parse(JSON.parse(res.text));

  const c = out.changes;
  const patch: OptionsPatch = {};
  if (c.length > 0) patch.length = clamp(Math.round(c.length), 5, 180);
  if ((VIBES as readonly string[]).includes(c.vibe)) patch.vibe = c.vibe as EditOptions["vibe"];
  if ((ANIMATION_LEVELS as readonly string[]).includes(c.animation)) patch.animation = c.animation as AnimationLevel;
  if ((ASPECTS as readonly string[]).includes(c.aspect)) patch.aspect = c.aspect as EditOptions["aspect"];
  if (c.captions === "on" || c.captions === "off") patch.captions = { enabled: c.captions === "on" };
  if ((CAPTION_STYLE_IDS as readonly string[]).includes(c.captionStyle)) patch.captions = { ...patch.captions, enabled: true, style: c.captionStyle as EditOptions["captions"]["style"] };
  if (c.music === "new") Object.assign(patch, { musicSeed: options.musicSeed + 1, music: "auto" });
  else if (c.music === "none" || c.music === "original") patch.music = c.music;
  if ((GRAPHICS_LEVELS as readonly string[]).includes(c.graphics)) patch.graphics = c.graphics as EditOptions["graphics"];
  if (c.look === "none" || (DESIGNS as readonly string[]).includes(c.look)) patch.design = c.look as EditOptions["design"];

  const level = patch.animation ?? options.animation;
  const strength = { minimal: 0.3, medium: 0.6, max: 0.9 }[level];
  const shots: Shot[] = [];
  const spans = new Map<string, { start: number; end: number }>();
  let at = 0;
  for (const s of out.shots) {
    const seg = ids.get(s.moment);
    if (!seg) continue;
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
      ...(s.fit === "blur" && offShape(asset, patch.aspect ?? options.aspect) ? { fit: "blur" as const } : {}),
    });
    const d = shotDuration(shots[shots.length - 1]!);
    if (!spans.has(s.moment)) spans.set(s.moment, { start: at, end: at + d });
    at += d;
  }
  if (!shots.length) throw new Error("AI revision produced no valid shots");
  // Preservation guard: a targeted chat edit must not become a generic recut.
  if (!revisionMayRecut(instruction)) {
    const changesGraphics = /\b(text|graphic|title|word|overlay|callout|headline|banner)\b/i.test(instruction) && !/\b(caption|subtitle)\b/i.test(instruction);
    return {
      reply: `${out.reply.slice(0, 300)} Kept your existing cut and good parts; applied only the requested change.`.slice(0, 400),
      patch,
      draft: { shots: previous.shots, texts: changesGraphics ? out.texts : [], graphics: changesGraphics ? toGraphics(anchorGraphics(out.graphics, spans)) : (previous.graphics ?? []), title: previous.title || `${preset.label} edit` },
    };
  }
  return { reply: out.reply.slice(0, 400), patch, draft: { shots, texts: out.texts, graphics: toGraphics(anchorGraphics(out.graphics, spans)), title: previous.title || `${preset.label} edit` } };
}
