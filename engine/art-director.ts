import { z } from "zod";
import { generate, ThinkingLevel } from "./ai";
import { DESIGN_INFO } from "./design";
import { ANIMATION_LEVELS, CAPTION_STYLE_IDS, DESIGNS, FX_INFO, FX_KEYS, GRADE_IDS, GRAPHICS_LEVELS, type ClipAnalysis, type EditOptions, type Usage } from "./types";

/**
 * The art director: when the creator picks "Auto", Claude watches what the clips show and hear, reads the creator's
 * note, and picks the whole treatment — the designed look, the template effects, how hard the motion hits, how much
 * motion graphics, the captions and the colour grade. Without it, Auto meant no look and no effects: an edit that
 * looked like the upload.
 */

/** The nine templates (designed looks). Archive is the one built for a voiceover with no one on screen. */
const LOOKS = DESIGNS;

const ChoiceSchema = z.object({
  look: z.enum(["none", ...DESIGNS]).catch("none"),
  effects: z.object(Object.fromEntries(FX_KEYS.map((k) => [k, z.boolean().catch(false)]))).partial().catch({}),
  motion: z.enum(ANIMATION_LEVELS).catch("max"),
  motionGraphics: z.enum(GRAPHICS_LEVELS).catch("rich"),
  captions: z.boolean().catch(true),
  captionStyle: z.enum(CAPTION_STYLE_IDS).optional().catch(undefined),
  grade: z.enum(["none", ...GRADE_IDS]).catch("none"),
  why: z.string().max(400).catch(""),
});
export type ArtChoice = z.infer<typeof ChoiceSchema>;

const schema = {
  type: "object",
  properties: {
    look: { type: "string", enum: ["none", ...LOOKS] },
    effects: { type: "object", properties: Object.fromEntries(FX_KEYS.map((k) => [k, { type: "boolean" }])), required: [...FX_KEYS], additionalProperties: false },
    motion: { type: "string", enum: [...ANIMATION_LEVELS] },
    motionGraphics: { type: "string", enum: [...GRAPHICS_LEVELS] },
    captions: { type: "boolean" },
    captionStyle: { type: "string", enum: [...CAPTION_STYLE_IDS] },
    grade: { type: "string", enum: ["none", ...GRADE_IDS] },
    why: { type: "string" },
  },
  required: ["look", "effects", "motion", "motionGraphics", "captions", "captionStyle", "grade", "why"],
  additionalProperties: false,
};

/** What the art director is told about the footage: each clip's summary, its moments, and what's said. */
function footageBrief(analyses: ClipAnalysis[]): string {
  return analyses
    .map((a, i) => {
      const said = a.words.map((w) => w.text).join(" ").slice(0, 1200);
      const moments = a.segments
        .slice(0, 12)
        .map((s) => `  ${s.start.toFixed(1)}-${s.end.toFixed(1)}s: ${s.description} (motion ${s.motion}${s.hasSpeech ? ", speech" : ""})`)
        .join("\n");
      return [`Clip ${i + 1}: ${a.summary}`, moments, said ? `  Said: "${said}"` : "  No speech."].join("\n");
    })
    .join("\n\n");
}

export async function artDirect(a: { options: EditOptions; analyses: ClipAnalysis[]; talking: boolean; usage: Usage }): Promise<ArtChoice | null> {
  const looks = LOOKS.map((d) => `- ${d}: ${DESIGN_INFO[d].label}. ${DESIGN_INFO[d].blurb}.`).join("\n");
  const effects = FX_KEYS.map((k) => `- ${k}: ${FX_INFO[k].label}. ${FX_INFO[k].blurb}.`).join("\n");
  const prompt = [
    "You are the art director of KivoEdit, an AI video editor whose edits must look like a top short-form editor made them (the level of the best TikTok, Reels and Shorts editors, and tools like InVideo and Cardboard). The creator picked Auto: you choose the whole treatment for this edit. A planner then cuts it and a director polishes it in the treatment you choose.",
    "",
    "Choose boldly. An edit that looks like the upload with a few faint zooms is a failure: the creator must see at a glance that it was edited. Calm only when the footage and the note clearly ask for calm (a meditation, a wedding, a slow aesthetic).",
    "",
    "KivoEdit's nine templates are its designed looks: each puts motion design around the person on camera (giant words behind them, cut-outs, cards, full-screen scenes) and is what makes an edit look premium. Always pick one of them. Match the look to the subject and the tone: tech, apps and business talk suit chrome, glass, pulse or velvet; stories, money, success and big claims suit gilded or headline; ideas, lessons and interviews suit notebook; fun, nostalgia and bold personalities suit poster; a voiceover over footage with nobody presenting suits archive. Pick none only when nobody is on camera at all (a pure montage, a screen recording) — never for someone talking:",
    looks,
    "",
    "Template effects (switch on the ones that fit; several is fine for energetic footage):",
    effects,
    "Speed ramps, beat flashes, beat shake, beat outline and clone trail suit action, sport, stunts, cars, dance, gym and hype. Character intro suits a person introduced in the first shot. Cinema bars suit cinematic travel and story. A talking head rarely wants beat shake or ramps over speech.",
    "",
    "motion: minimal, medium or max — how hard every zoom, punch and push hits. motionGraphics: off, subtle or rich — how much on-screen text and graphics. captions: false only when the footage already has captions burned in (read the moment descriptions for on-screen text) or nobody speaks. captionStyle: one of " + CAPTION_STYLE_IDS.join(", ") + " (with a look, use the look's own). grade: a colour grade, or none for the natural colour.",
    "",
    `Format: ${a.options.aspect}. ${a.talking ? "The footage is mostly someone talking." : "The footage is mostly action, not talking."}`,
    a.options.note ? `The creator's note: ${a.options.note}` : "The creator left no note.",
    "",
    "The footage:",
    footageBrief(a.analyses),
    "",
    "Answer as JSON. why: one plain sentence for the creator on the treatment you chose.",
  ].join("\n");
  const { res } = await generate({
    task: "plan",
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.6, seed: a.options.seed },
    thinking: ThinkingLevel.MEDIUM,
    timeoutMs: 60_000,
    maxAttempts: 2,
    usage: a.usage,
  });
  if (!res.text) return null;
  const json = res.text.slice(res.text.indexOf("{"), res.text.lastIndexOf("}") + 1);
  return ChoiceSchema.parse(JSON.parse(json));
}

/** The options with the art director's treatment applied. */
export function applyArt(o: EditOptions, c: ArtChoice): EditOptions {
  const fx = { ...o.fx };
  for (const k of FX_KEYS) if (typeof c.effects[k] === "boolean") fx[k] = c.effects[k] as boolean;
  if (c.grade !== "none") fx.grade = c.grade;
  const design = c.look;
  const style = design !== "none" ? DESIGN_INFO[design].caption : c.captionStyle;
  return {
    ...o,
    design,
    fx,
    animation: c.motion,
    graphics: c.motionGraphics,
    captions: { ...o.captions, enabled: c.captions, ...(style && o.captionsAuto ? { style } : {}) },
  };
}
