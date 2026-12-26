import type Anthropic from "@anthropic-ai/sdk";
import { addToLast, runAgent, type AgentLimits, type AgentSpec, type Message, type Tool, type ToolCall, type ToolResult } from "./agent";
import { config } from "./config";
import { composeEdits, deriveCut, deriveEdl, musicWanted, type Cut, type SourceInfo } from "./derive";
import { DESIGN_INFO, designBeats, isDesign, lookMenu } from "./design";
import { allSkills, findSkill, readableSkills, referenceContractFor, skillText, styleSkillFor } from "./editor-skills";
import { emojiAvailable } from "./emoji-files";
import { grabFrame } from "./frames";
import { footageAt } from "./motion";
import { shownKey, unseenBy, unseenText } from "./look-shows";
import { loadTracks, pickForEdit, type Track } from "./music";
import { inPart, partSpan, type Part } from "./part";
import { isFillerWord } from "./plan-rules";
import { settingsPatch, SettingsInput, type OptionsPatch } from "./plan-revise";
import { applyOps, describeTimeline, shotSpans, timelineFromEdl, TimelineOpError, TimelineOpSchema, type Timeline, type TimelineOp } from "./timeline-ops";
import {
  ASPECTS,
  CAPTION_LANGUAGES,
  CAPTION_POSITIONS,
  CAPTION_STYLE_IDS,
  DESIGNS,
  EFFECTS,
  FX_INFO,
  FX_KEYS,
  GRADE_IDS,
  GRADE_INFO,
  GRAPHIC_TYPES,
  GRAPHIC_VARIANTS,
  GRAPHICS_LEVELS,
  MUSIC_MODES,
  TRANSITIONS,
  VIBES,
  handEditMaxSeconds,
  shotDuration,
  type Asset,
  type ClipAnalysis,
  type EDL,
  type EditOptions,
  type ManualEdit,
  type Shot,
  type Usage,
} from "./types";
import { errorMessage } from "./util";

/**
 * KivoEdit's AI editor: Claude makes a change asked for in the chat step by step, with the same exact timeline tools an
 * agent gets over MCP (engine/timeline-ops.ts), looking at the transcript, the clips and frames as it goes. Each step's
 * edits are applied and derived like a hand edit in the timeline editor (engine/derive.ts), so Claude always sees the
 * timeline that will render, and the change renders as one hand edit (runManualEdit). After the render it looks at
 * frames of the result and may fix what it sees, once (review).
 *
 * A request that needs the whole video planned again (another look, style, grade, music source or a longer video)
 * comes back as a restyle, for the planners; a request that can't be done comes back with the reason (nothing renders).
 *
 * In a designed look the look draws the graphics, captions and (Headline) camera its own way: the chat editor gets the
 * style's notes and what the look will draw, and an edit the look won't show is refused with the reason
 * (engine/look-shows.ts), so the creator is never told about a change that isn't in the video.
 */

/** Limits for making the change, and for the check after the render (on top). */
const EDIT_LIMITS = { steps: 15, ms: 180_000 };
const REVIEW_LIMITS = { steps: 4, ms: 75_000 };
/** Most a change may spend on Claude, both passes together: Haiku is cheap enough for 5¢ to be a lot. */
const usdCap = (model: string) => (/haiku/.test(model) ? 0.05 : 0.5);
/** Frames shown at a time. */
const MAX_FRAMES = 6;
/** The director (a first edit in the template's style): more room to work, its own budget (config.directorUsd). */
const DIRECT_LIMITS = { steps: 24, ms: 480_000 };
const DIRECT_REVIEW_LIMITS = { steps: 8, ms: 200_000 };
/** Frames of its render the director checks. */
const DIRECT_REVIEW_FRAMES = 8;

export type AiEditorOutcome =
  /** Render this hand edit. */
  | { kind: "edit"; edit: ManualEdit; reply: string }
  /** Plan the video again with these settings. */
  | { kind: "restyle"; patch: OptionsPatch; reply: string }
  /** Nothing to change: the reply says why (nothing renders, nothing is charged). */
  | { kind: "none"; reply: string };

export interface AiEditorInput {
  model: string;
  /**
   * chat (the default): a change asked for in the chat, on the version being changed. direct: KivoEdit's director makes
   * the first edit from the planners' draft (`previous`), in the template's style, with the editing skills
   * (engine/editor-skills); `instruction` is then what the template and the creator ask for.
   */
  mode?: "chat" | "direct";
  instruction: string;
  /** Change only these shots. */
  part?: Part;
  /** The version being changed. */
  previous: EDL;
  options: EditOptions;
  assets: Asset[];
  analyses: ClipAnalysis[];
  sources: NonNullable<EDL["sources"]>;
  /** Where Claude's tokens and dollars are counted. */
  usage: Usage;
  /** What the editor is doing now, for the live status ("Cutting pauses"). */
  onStatus?: (message: string) => void;
}

/* ---------------- tools ---------------- */

const obj = (properties: Record<string, unknown>, required: string[] = []): Tool["input_schema"] => ({ type: "object", properties, required, additionalProperties: false });
const num = (description: string) => ({ type: "number", description });
const int = (description: string) => ({ type: "integer", description });
const str = (description: string) => ({ type: "string", description });
const bool = (description: string) => ({ type: "boolean", description });
const oneOf = (values: readonly string[], description: string) => ({ type: "string", enum: [...values], description });
const SHOT = int("The shot's number, as last listed.");
const TEXT_INDEX = int("The text graphic's number, as last listed.");
const REPLY = str("Your message to the creator: one or two friendly sentences in plain words saying what you changed, or why you didn't.");
const VARIANT = oneOf(
  GRAPHIC_VARIANTS,
  'How the look draws it, in looks that offer more than one way. Each look draws a variant in its own way and has only some of them: its style skill lists which, and what each becomes. In general: scene = a full-screen moment with the text as a headline (in Archive: the paper city with what the line is about), chip = a small card or label, crowd = a group of people with one picked out, steps = the items one step at a time, chart = a line rising to the value (falling when it starts with "-"), versus = two things side by side (from the items, or the text split at "vs"), search = the text typed into a search bar, page = a 3D app page flying over the screen with the text as its headline, phone = a phone card behind the speaker with the text on it, orb = an orb with the items orbiting it as they are said, toggle = a switch flipping on, stack = numbered cards stacking up as the items are said, click = a cursor clicking a button with the words, map = an old map with a pin on each place (items) and a route between them, timeline = a timeline bar to the year (items: the years), pie = a pie chart of the share (value), height = a height chart of the figures (items). Leave it out in a look that offers none.',
);
const GRAPHICS_GUIDE =
  "hook: a big title, at the start (the first 2 to 3 seconds). callout: a short label pointing something out. number: a figure that counts up when it's said (value), with a label (text). list: a title (text) and 1 to 5 items that build one by one. emphasis: one impact word or short phrase, big. cta: a call to action at the end (follow, comment, link in bio). progress: a thin bar along the whole video (its times are ignored). The hook owns the opening, and only one number, list or emphasis shows at a time.";

const LOOK_TOOLS: Tool[] = [
  {
    name: "get_transcript",
    description:
      "What's said, with times. Without clip: the edit as it is now, line by line in timeline seconds, with each line's caption-word numbers (fix_caption uses them), filler words in (brackets), and the pauses. With clip: everything said in that uploaded clip, in seconds of the clip (for add_shot).",
    input_schema: obj({ clip: str("An uploaded clip's id (a1, a2, …).") }),
  },
  {
    name: "get_clips",
    description: "The uploaded clips: what each one shows, moment by moment, in seconds of the clip, and which moments have speech. Use it to find footage to add (add_shot) or swap in.",
    input_schema: obj({}),
  },
  {
    name: "get_frames",
    description: `Look at the video: still frames at up to ${MAX_FRAMES} times. Without clip, times are on the timeline as it is now: before the change is rendered they show the footage only (captions, text and looks are added when it renders); after, the render itself. With clip, times are seconds in that uploaded clip.`,
    input_schema: obj({ times: { type: "array", items: { type: "number" }, description: `Up to ${MAX_FRAMES} times, in seconds.` }, clip: str("An uploaded clip's id, to look at its footage.") }, ["times"]),
  },
  { name: "get_timeline", description: "The timeline as it is now: shots, text graphics, captions and audio.", input_schema: obj({}) },
];

const EDIT_TOOLS: Tool[] = [
  {
    name: "cut_range",
    description: "Cut a stretch out of the timeline, across shots (timeline seconds). To cut what's said, start where the last word you keep ends and end where the next word you keep starts.",
    input_schema: obj({ start: num("Timeline seconds."), end: num("Timeline seconds.") }, ["start", "end"]),
  },
  {
    name: "keep_ranges",
    description: "Keep only these stretches of the timeline, in order (timeline seconds), and cut everything else.",
    input_schema: obj({ ranges: { type: "array", items: obj({ start: num("Timeline seconds."), end: num("Timeline seconds.") }, ["start", "end"]), description: "1 to 50 stretches." } }, ["ranges"]),
  },
  {
    name: "tighten",
    description: "Cut pauses longer than max_pause, and filler words (um, uh), in shots that play their own sound.",
    input_schema: obj({
      max_pause: num("The longest pause to leave, in seconds: 0.15 to 2 (default 0.3)."),
      fillers: bool("Cut filler words too (default true)."),
      shots: { type: "array", items: { type: "integer" }, description: "Only these shots (default: all)." },
    }),
  },
  { name: "delete_shot", description: "Remove a shot.", input_schema: obj({ shot: SHOT }, ["shot"]) },
  { name: "move_shot", description: "Move a shot to a new place.", input_schema: obj({ shot: SHOT, to: int("Its new position: 1 = first.") }, ["shot", "to"]) },
  {
    name: "trim_shot",
    description: "Change where a shot starts or ends in its clip (seconds in the clip, as listed after the clip id).",
    input_schema: obj({ shot: SHOT, start: num("New start, in seconds of the clip."), end: num("New end, in seconds of the clip.") }, ["shot"]),
  },
  { name: "split_shot", description: "Split a shot in two.", input_schema: obj({ shot: SHOT, at: num("Seconds into the shot where the second part starts (at least 0.2).") }, ["shot", "at"]) },
  {
    name: "add_shot",
    description: "Add footage from an uploaded clip as a new shot.",
    input_schema: obj({ clip: str("The clip's id (a1, a2, …)."), start: num("Start, in seconds of the clip."), end: num("End, in seconds of the clip."), after: int("The shot it follows: 0 = at the very start; leave out = at the end.") }, ["clip", "start", "end"]),
  },
  {
    name: "set_shot",
    description: "Change a shot's motion, transition, speed, sound or framing.",
    input_schema: obj(
      {
        shot: SHOT,
        effect: oneOf(EFFECTS, "Camera motion: zoom_in or zoom_out (slow), punch_in (a quick punch), shake, pan_left or pan_right, none."),
        transition: oneOf(TRANSITIONS, "The transition into this shot."),
        speed: num("0.5 to 2 (1 = normal)."),
        ramp: bool("Speed ramp: races in, then slow motion. Mutes the shot's own sound."),
        sound: bool("Play the shot's own sound."),
        fit: oneOf(["crop", "blur"], "crop fills the frame; blur shows the whole picture over a blurred copy (footage filmed in another shape)."),
        stabilize: bool("Steady a shaky shot."),
        framing: num("Where the crop sits: 0 = left edge, 0.5 = centre, 1 = right edge."),
        strength: num("How hard the motion hits: 0.2 (barely there) to 1 (a big punch / fast push). 0.6 is normal; 0.8-1 for hype and peak moments."),
      },
      ["shot"],
    ),
  },
  {
    name: "set_captions",
    description: "Captions for the whole video: on or off, style, position and size.",
    input_schema: obj({ enabled: bool("Captions on (true) or off (false)."), style: oneOf(CAPTION_STYLE_IDS, "Caption style."), position: oneOf(CAPTION_POSITIONS, "Where they sit."), size: num("0.6 to 1.6 (1 = normal).") }),
  },
  { name: "fix_caption", description: "Correct a misheard caption word.", input_schema: obj({ word: int("The word's number (from the timeline or get_transcript)."), text: str("The right text, up to 60 characters.") }, ["word", "text"]) },
  {
    name: "add_text",
    description: `Add a text graphic, start and end in timeline seconds. ${GRAPHICS_GUIDE}`,
    input_schema: obj(
      {
        type: oneOf(GRAPHIC_TYPES, "The graphic."),
        text: str("Its text, up to 80 characters (a number's label, a list's title)."),
        start: num("Timeline seconds."),
        end: num("Timeline seconds."),
        value: str('number only: the figure, up to 16 characters, e.g. "10K", "$5,000", "73%".'),
        items: { type: "array", items: { type: "string" }, description: "list only: 1 to 5 items of up to 42 characters." },
        variant: VARIANT,
      },
      ["type", "text", "start", "end"],
    ),
  },
  {
    name: "edit_text",
    description: "Change a text graphic: its type, text, times, value or items.",
    input_schema: obj({
      text_index: TEXT_INDEX,
      type: oneOf(GRAPHIC_TYPES, "New type."),
      text: str("New text."),
      start: num("Timeline seconds."),
      end: num("Timeline seconds."),
      value: str("number only: the figure."),
      items: { type: "array", items: { type: "string" }, description: "list only: 1 to 5 items." },
      variant: VARIANT,
    }, ["text_index"]),
  },
  { name: "remove_text", description: "Remove a text graphic.", input_schema: obj({ text_index: TEXT_INDEX }, ["text_index"]) },
  {
    name: "set_audio",
    description: "The video's sound: music on or off, its volume, a different track, the clips' own sound level, sound effects on or off.",
    input_schema: obj({
      music: bool("Music on (true) or off (false)."),
      music_volume: num("0 to 1.5 (1 = as mixed)."),
      new_track: bool("Swap to a different music track."),
      clip_volume: num("The clips' own sound: 0 to 2 (1 = normal)."),
      sfx: bool("Sound effects on (true) or off (false)."),
    }),
  },
  {
    name: "set_finish",
    description: "Finishing touches for the whole video, on or off: B-roll cutaways (stock footage over the speaker), emojis on the captions, automatic zooms on key words.",
    input_schema: obj({ broll: bool("B-roll cutaways."), emojis: bool("Emojis on the captions."), zooms: bool("Automatic zooms.") }),
  },
  { name: "set_format", description: "Re-frame the same cut: 9:16 vertical, 1:1 square or 16:9 wide.", input_schema: obj({ format: oneOf(ASPECTS, "The new format.") }, ["format"]) },
];

/** Where a template effect can't show, for the restyle tool (engine/finalize.ts, render.ts). */
const FX_WHERE: Partial<Record<(typeof FX_KEYS)[number], string>> = {
  intro: " Only in montages cut to music: a video of someone talking keeps its own cut, so it never gets one.",
  shake: " Not in a look that locks the camera on the head (Headline).",
};

const FINAL_TOOLS: Tool[] = [
  {
    name: "restyle",
    description:
      "Plan the whole video again with new settings, when the request needs that: a different designed look, editing style, colour grade, template effects, music source, motion-graphics amount or caption language, or a length that cuts can't reach (a longer video, or a montage re-cut to a new length). It ends your turn: KivoEdit plans and renders the video again, and timeline edits you made are dropped. Set only what should change.",
    input_schema: obj(
      {
        reply: REPLY,
        look: oneOf(["none", ...DESIGNS], `A designed look for someone talking to camera (they're cut out so graphics sit behind them): ${lookMenu()}. none removes the look.`),
        style: oneOf(VIBES, "Editing style: pacing, motion and transitions."),
        length_seconds: int("Target length: 5 to 180 seconds."),
        motion_graphics: oneOf(GRAPHICS_LEVELS, "How much motion graphics."),
        caption_style: oneOf(CAPTION_STYLE_IDS, "Caption style."),
        caption_language: oneOf(CAPTION_LANGUAGES, "Translate the captions into this language."),
        music: oneOf(MUSIC_MODES, "auto = a library track, original = the clips' own sound, none = silence."),
        color_grade: oneOf(["auto", ...GRADE_IDS, "none"], `Colour grade: auto = the style's own, none = no grade, or ${GRADE_IDS.map((g) => `${g} (${GRADE_INFO[g].label})`).join(", ")}.`),
        effects: obj(Object.fromEntries(FX_KEYS.map((k) => [k, bool(`${FX_INFO[k].label}: ${FX_INFO[k].blurb}.${FX_WHERE[k] ?? ""}`)]))),
      },
      ["reply"],
    ),
  },
  {
    name: "finish",
    description: "End your turn with your reply to the creator. If you changed nothing (it can't be done with this footage and these tools, or it's already so), say why: nothing is rendered or charged then.",
    input_schema: obj({ reply: REPLY }, ["reply"]),
  },
];

/** The director's: a playbook of how to edit, by name (engine/editor-skills). */
const SKILL_TOOL: Tool = {
  name: "read_skill",
  description: "Read one of your editing skills, by name: a playbook of how to do one part of the edit well. The skills you can read are listed in your instructions.",
  input_schema: obj({ name: str("The skill's name, e.g. cutting.") }, ["name"]),
};

const TOOLS: Tool[] = [...LOOK_TOOLS, ...EDIT_TOOLS, ...FINAL_TOOLS];
/** The director's tools: no restyle (the creator picked the style), and the skills. */
const DIRECT_TOOLS: Tool[] = [...LOOK_TOOLS, SKILL_TOOL, ...EDIT_TOOLS, ...FINAL_TOOLS.filter((t) => t.name === "finish")];
const LOOK_NAMES = new Set([...LOOK_TOOLS.map((t) => t.name), SKILL_TOOL.name]);
const EDIT_NAMES = new Set(EDIT_TOOLS.map((t) => t.name));
const FINAL_NAMES = new Set(FINAL_TOOLS.map((t) => t.name));
/** Edits that change the whole video, refused while a part is selected. */
const WHOLE_VIDEO = new Set<TimelineOp["op"]>(["set_captions", "set_audio", "set_finish", "set_format"]);

const SYSTEM = `You are KivoEdit's AI video editor. A creator asked, in the chat, for a change to their short video. You make exactly that change on the timeline with your tools, then call finish with a short reply to them. KivoEdit renders the timeline as you leave it.

The timeline
- The first message has the request, the video's settings, its uploaded clips and the timeline: numbered shots (their time on the timeline, then the clip and the seconds used from it), numbered text graphics, the caption words (numbered) and the audio.
- Times are seconds on the timeline, except where a tool says seconds in the clip (trim_shot, add_shot, and get_frames or get_transcript with a clip).
- All the edits you send in one turn apply together, in order, to the timeline as it was last shown: shot, text and word numbers and times all refer to that listing. Then you get the new timeline, renumbered: use its numbers from then on.
- If an edit is refused, nothing from that turn was applied: read the reason, fix it, and send that turn's edits again.

Working
- Read before you cut: get_transcript gives what's said with times and the pauses; get_frames shows the footage; get_clips describes every moment of every clip.
- Cut speech on word boundaries: a cut starts where the last kept word ends and stops where the next kept word starts. Never cut through a word.
- To remove something said, cut_range. To keep only some parts, keep_ranges. Pauses and "um"s, tighten. A shot's start or end, trim_shot.
- To shorten a talking video, cut the weakest sentences (repeats, false starts, tangents, slow openings) rather than the end, and keep the strongest opening line and the ending.
- Text must stay readable: the hook owns the opening, one centre graphic (number, list, emphasis) shows at a time, and text and captions must not cover the speaker's face. A refused graphic's message says where it can go.
- Use restyle only when the request needs the whole video planned again; it ends your turn and drops your timeline edits, so don't edit first.
- Change only what was asked. Don't add, remove or restyle anything else, even to improve it.
- Be quick: most requests take one to three edit steps.

Finishing
- When the change is made, call finish with your reply. If the request can't be done with this footage and these tools, or is already so, call finish without editing and say why: nothing is rendered or charged then.
- The reply: one or two friendly sentences to the creator in plain words, saying what you changed, e.g. "Cut the part about your dog and tightened the pauses, so it's 8 seconds shorter." Call shots "shot 3". No tool names, ids or technical terms.`;

const LOOK_RULES = `The look
- This video is in the {look} look. It draws the motion graphics and the captions its own way, and in some looks the camera too: your style notes below say what it draws and how your text graphics steer it. They were written for making the first edit: for a chat change, still change only what was asked.
- Your first message, get_timeline and each edit's result list what the look will draw now: check that your change is there.
- KivoEdit refuses an edit the look won't show, and says why: leave it out.
- When what the creator asked for can't show in this look, finish without editing: tell them plainly that this look doesn't do that, and what it does instead. If the reason names styles that do it, say so: they can ask to switch. Nothing is rendered or charged then.
- Never tell them you made a change that won't show.`;

/** For a video with no designed look: a request for a bigger edit is answered with a look, not with small edits. */
const NO_LOOK_RULES = `No look yet
- This video has no designed look: it shows plain captions, zooms and a few text graphics, which reads as barely edited.
- When the creator asks for a better, bigger, heavier, more professional or more engaging edit, more motion graphics, more effects or more energy, or says the edit is boring, basic, generic or that nothing was edited, small timeline edits won't get them there. If someone is on camera, use restyle: pick the designed look that best fits the footage and what's said, with motion_graphics rich, and tell them which look you chose and that they can ask for another.
- When they ask for one specific change (cut this, fix that caption, change the music), make just that change as usual.`;

/** The chat editor's instructions: for a video in a designed look, what the look shows, and its style notes. */
function chatSystem(look: string): string {
  if (!isDesign(look)) return [SYSTEM, NO_LOOK_RULES].join("\n\n");
  const name = DESIGN_INFO[look].label;
  const notes = styleNotes(look);
  const reference = referenceContractFor(look);
  return [SYSTEM, LOOK_RULES.replace("{look}", name), ...(notes ? [`# Style notes: ${name}\n\n${notes}`] : []), ...(reference ? [`# Reference contract\n\n${reference}`] : [])].join("\n\n");
}

/** A style skill's notes on what its look draws and how text graphics steer it: everything before its rhythm section. */
function styleNotes(look: string): string | null {
  const s = styleSkillFor(look);
  if (!s) return null;
  const at = s.body.search(/^## 3\b/m);
  return (at > 0 ? s.body.slice(0, at) : s.body).trim();
}

const REVIEW_PROMPT = `Above is your change, rendered: frames at those times, with captions, text and looks. Check it like an editor before the creator sees it: text or captions covering the speaker's face, cut off at an edge or hard to read; a cut that lands mid-word; anything the request asked for that isn't done. If something is wrong, fix it with the edit tools (the timeline is as you left it) and call finish again with your reply. If it all looks right, call finish with the same reply.`;

const DIRECTOR_BASE = `You are KivoEdit's director: a senior short-form video editor. A creator uploaded footage of someone talking and picked a style; KivoEdit's planners made a first draft. You make it a finished, top-level edit in that style with your tools, then call finish. KivoEdit renders the timeline as you leave it and shows you frames of the render, and you fix what's wrong, once.

The timeline
- The first message has the style and what the creator asked for, the video's settings, the uploaded clips, the draft timeline (numbered shots with their time on the timeline and the clip seconds they use, numbered text graphics, the caption words and the audio), what's said with times, and what the look will draw.
- Times are seconds on the timeline, except where a tool says seconds in the clip (trim_shot, add_shot, and get_frames or get_transcript with a clip).
- All the edits you send in one turn apply together, in order, to the timeline as it was last shown: shot, text and word numbers and times all refer to that listing. Then you get the new timeline, renumbered, and what the look will draw now: use those numbers and times from then on.
- If an edit is refused, nothing from that turn was applied: read the reason, fix it, and send that turn's edits again.

Working
- Follow your skills: the editing grammar, the style skill for this look (including its reference contract and worked edits), and the general skills you read. Before you edit, read the general skills that apply with read_skill, several in one turn: cutting for every talking video, hook for the opening, motion-graphics before adding graphics in a look that draws them, captions or sound when they need a decision.
- Work in this order: read; cut (pauses, fillers, false starts, retakes, the warm-up, weak lines); get_transcript again; place the hero words and graphics on the new times; then captions, motion and sound; then finish.
- The draft is a starting point: keep what's good, change or remove what isn't (its text graphics included), and add what the style needs.
- Text uses the speaker's own words. Never invent a fact, a name or a number.
- Text stays readable and off the face; a refused graphic's message says where it can go.
- Look at a few frames before you place text: footage can already have captions or graphics burned in, and yours must not double or cover them.
- Work in few steps: send many edits in one turn. Most first edits take 4 to 8 steps.

Energy
- The creator must see the edit at a glance: a video that looks like the upload with a few faint zooms is a failed edit. Every shot moves or changes framing (punch_in, zoom_in, zoom_out, pan, shake), never two quiet shots in a row, and the framing changes on most cuts.
- Mark each new point or section (two to four times a minute) with a zoom or whip transition into its first shot: KivoEdit plays the move through the cut, with the outgoing shot speeding away and motion blur on both sides, the way an editor keyframes it. Keep plain cuts between lines of the same thought.
- Set strength on set_shot: 0.6 for normal moves, 0.8 to 1 on the hook, each payoff, number, reveal and laugh. Put shake or a flash transition on the two or three biggest hits, with a sound effect on them.
- When the creator asks for energy ("don't play it safe", "engaging", "crazy", "viral", "hype"), go to the top of the style: fast cuts on the words, a punch on every key line, a graphic or key word every 2 to 3 seconds, sound on every hit. Bold beats safe.
- Footage that already has captions burned in: turn KivoEdit's captions off so they don't double, but keep the zooms (set_finish zooms on) and add your own hero words and graphics in the free space, away from the burned-in text.
- Footage that is already edited (one finished clip): keep its order and story, and still re-cut it tighter, re-frame it and add motion, text and sound so it is clearly a new, stronger edit.

Finishing
- When the edit is done, call finish with a note for the creator: one or two plain sentences on what you did, e.g. "Cut the pauses and the second take, and put the key word of each line behind you." No tool names or technical terms.`;

/** The director's instructions for a look: the core skills and the look's one style skill in full, the others by name. */
function directorSystem(look: string): string {
  const core = allSkills().filter((s) => s.kind === "core");
  const style = styleSkillFor(look);
  const inPrompt = [...core, ...(style ? [style] : [])];
  const readable = readableSkills(inPrompt.map((s) => s.name));
  return [
    DIRECTOR_BASE,
    "",
    "# Your skills",
    ...inPrompt.map(skillText),
    ...(style ? [] : [`No style skill is written for the "${look}" look yet: follow the grammar.`]),
    "",
    "Skills you can read with read_skill:",
    ...readable.map((s) => `- ${s.name}: ${s.description}`),
  ].join("\n\n");
}

const DIRECT_REVIEW_PROMPT = `Above is your edit, rendered: frames at those times, with captions, text and the look. Check it as your review skill says, and against the style skill's check list. If something is really wrong, fix it with the edit tools (the timeline is as you left it; get_frames shows more of the render) and call finish again. If it all looks right, call finish with the same note.`;

/* ---------------- the editor ---------------- */

const f1 = (t: number) => t.toFixed(1);
const f2 = (t: number) => t.toFixed(2);
const ok = (c: ToolCall, content: ToolResult["content"]): ToolResult => ({ type: "tool_result", tool_use_id: c.id, content });
const fail = (c: ToolCall, text: string): ToolResult => ({ type: "tool_result", tool_use_id: c.id, content: text, is_error: true });
/** What makes a shot itself, for checking the shots around a selected part didn't change. */
const shotKey = (s: Shot) => [s.assetId, s.in.toFixed(2), s.out.toFixed(2), s.speed || 1, s.effect, s.fit ?? "crop", s.velocity ? "ramp" : ""].join("|");

/** One step of the conversation, for the job's agent.json (what the editor did, to judge it by). */
interface StepLog {
  calls: Array<{ tool: string; input: unknown }>;
  results: Array<{ tool: string; error?: true; text: string }>;
}

export class AiEditor {
  private edl: EDL;
  private options: EditOptions;
  /** Every edit so far, as one hand edit on the version being changed. */
  private change: ManualEdit = {};
  private readonly messages: Message[] = [];
  private readonly srcInfo: SourceInfo[];
  private readonly maxSeconds: number;
  private readonly emojis = emojiAvailable();
  private readonly spentBefore: number;
  private readonly started = Date.now();
  private trackList: Promise<Track[]> | null = null;
  /** The render being checked, and the edit it was made from (frames come from it while the edit is unchanged). */
  private rendered: { file: string; edit: string } | null = null;
  private outcome: AiEditorOutcome | null = null;
  private readonly steps: StepLog[] = [];
  private readonly mode: "chat" | "direct";
  private readonly system: string;
  private readonly tools: Tool[];
  private readonly allowed: Set<string>;
  /** The skills the director read, in order. */
  private readonly skillsRead: string[] = [];
  /** What the look shows of the version being changed (shownKey), to check a finished chat change against. */
  private shownBefore: string | null = null;

  constructor(private readonly input: AiEditorInput) {
    this.edl = input.previous;
    this.options = input.options;
    this.srcInfo = input.assets.map((a) => ({ id: a.id, duration: a.duration, hasAudio: a.hasAudio }));
    this.maxSeconds = handEditMaxSeconds(input.previous.duration);
    this.spentBefore = input.usage.claudeUsd;
    this.mode = input.mode ?? "chat";
    this.system = this.mode === "direct" ? directorSystem(input.options.design) : chatSystem(input.options.design);
    this.tools = this.mode === "direct" ? DIRECT_TOOLS : TOOLS;
    this.allowed = new Set(this.tools.map((t) => t.name));
  }

  /** Make the change. Throws when the editor fails or stops at a limit (AgentStopped): the planners take over then. */
  async edit(): Promise<AiEditorOutcome> {
    if (this.mode === "chat" && this.looked()) this.shownBefore = await this.derive({}).then((e) => (e ? shownKey(e) : null));
    this.messages.push({ role: "user", content: [{ type: "text", text: this.mode === "direct" ? this.directBrief() : this.brief() }] });
    const run = await runAgent(this.spec(this.mode === "direct" ? DIRECT_LIMITS : EDIT_LIMITS), this.messages);
    this.outcome = run.done;
    return run.done;
  }

  /**
   * Look at frames of the rendered change and fix what's wrong, once. The new edit to render, or null when it's right
   * (or only the sound changed, so there's nothing to see).
   */
  async review(file: string): Promise<{ edit: ManualEdit; reply: string } | null> {
    const e = this.change;
    if (this.outcome?.kind !== "edit" || !(e.shots || e.graphics || e.captions || e.captionEdits || e.aspect || e.finish)) return null;
    this.status("Checking the result");
    const before = JSON.stringify(e);
    this.rendered = { file, edit: before };
    const direct = this.mode === "direct";
    const frames = await this.frames(direct ? this.directReviewTimes() : this.reviewTimes());
    if (!frames.some((b) => b.type === "image")) return null;
    addToLast(this.messages, ...frames, { type: "text", text: direct ? DIRECT_REVIEW_PROMPT : REVIEW_PROMPT });
    const run = await runAgent(this.spec(direct ? DIRECT_REVIEW_LIMITS : REVIEW_LIMITS), this.messages);
    if (run.done.kind !== "edit" || JSON.stringify(this.change) === before) return null;
    this.outcome = run.done;
    return { edit: run.done.edit, reply: run.done.reply };
  }

  /** What the editor did, for the job folder. */
  report() {
    return {
      model: this.input.model,
      mode: this.mode,
      ...(this.mode === "direct" ? { look: this.input.options.design, skills: this.skillsRead } : {}),
      instruction: this.input.instruction,
      part: this.input.part ?? null,
      seconds: Math.round((Date.now() - this.started) / 100) / 10,
      usd: Math.round((this.input.usage.claudeUsd - this.spentBefore) * 1e5) / 1e5,
      outcome: this.outcome,
      steps: this.steps,
    };
  }

  private spec(limits: Omit<AgentLimits, "usd">): AgentSpec<AiEditorOutcome> {
    const direct = this.mode === "direct";
    const cap = direct ? config.directorUsd : usdCap(this.input.model);
    const left = cap - (this.input.usage.claudeUsd - this.spentBefore);
    return {
      model: this.input.model,
      system: this.system,
      tools: this.tools,
      effort: direct ? config.directorEffort : "medium",
      ...(direct ? { maxTokens: 20_000 } : {}),
      limits: { ...limits, usd: Math.max(0, left) },
      usage: this.input.usage,
      act: (calls) => this.act(calls),
    };
  }

  private status(message: string) {
    this.input.onStatus?.(message);
  }

  private timeline() {
    return timelineFromEdl("now", this.edl, this.options);
  }

  private tracks(): Promise<Track[]> {
    this.trackList ??= loadTracks(config.musicDir);
    return this.trackList;
  }

  private analysis(id: string) {
    return this.input.analyses.find((a) => a.assetId === id);
  }

  /** The first message: the request, the video, its clips, the timeline and what's said. */
  private brief(): string {
    const { instruction, part } = this.input;
    const edl = this.edl;
    const o = this.options;
    const out = [`The creator asks: "${instruction.replace(/\s+/g, " ").trim()}"`];
    if (part) {
      const span = partSpan(edl.shots.map(shotDuration), part);
      out.push(
        `They selected ${this.partLabel(part.from, part.to)} (${f1(span.start)}–${f1(span.end)} s): change only that part. Every other shot and the text outside it must stay exactly as they are, and whole-video settings (captions, music and sound, format) can't change. Tools that work across the timeline must stay inside it: give tighten the part's shots, and cut or keep only times inside the part. If the request is about the whole video, finish without editing and ask them to clear the selection first.`,
      );
    }
    const grade = o.colorGrade ? (o.fx.grade ?? "the style's own") : "none";
    out.push("", `The video: ${edl.talking ? "someone talking, cut on their words" : "clips cut to music"}; ${f1(edl.duration)} s now (target ${o.length} s); style ${o.vibe}; look ${o.design}; format ${o.aspect}; motion graphics ${o.graphics}; colour grade ${grade}.`);
    out.push("", "Uploaded clips:");
    for (const a of this.input.assets) {
      const an = this.analysis(a.id);
      out.push(`${a.id} "${a.name}" (${f1(a.duration)} s${an?.hasSpeech ? ", speech" : ""}): ${an?.summary || "no description"}`);
    }
    out.push("", "Timeline:", describeTimeline(this.timeline(), "get_transcript"));
    const said = speechLines(edl.words ?? [], true);
    if (said.length) out.push("", "What's said (timeline seconds, [caption word numbers]):", ...said.slice(0, 300), ...(said.length > 300 ? ["(more in get_transcript)"] : []));
    const look = this.lookLines();
    if (look) out.push("", look);
    out.push("", "Make the change: look first if you need to, edit, then call finish.");
    return out.join("\n");
  }

  /** The director's first message: the style, the draft, what's said, and what the look will draw on it. */
  private directBrief(): string {
    const edl = this.edl;
    const o = this.options;
    const ask = this.input.instruction.replace(/\s+/g, " ").trim();
    const out = [`Make the first edit of this video in the ${isDesign(o.design) ? `"${o.design}" look` : `"${o.vibe}" style`}.`];
    if (ask) out.push(`The template and the creator ask for: "${ask}"`);
    const grade = o.colorGrade ? (o.fx.grade ?? "the style's own") : "none";
    out.push(
      "",
      `The video: someone talking, cut on their words; the draft is ${f1(edl.duration)} s (target ${o.length} s); style ${o.vibe}; look ${o.design}; format ${o.aspect}; motion graphics ${o.graphics}; captions ${edl.captions.enabled ? edl.captions.style : "off"}; music ${edl.music ? "on" : "off"}; colour grade ${grade}.`,
    );
    out.push("", "Uploaded clips:");
    for (const a of this.input.assets) {
      const an = this.analysis(a.id);
      out.push(`${a.id} "${a.name}" (${f1(a.duration)} s${an?.hasSpeech ? ", speech" : ""}): ${an?.summary || "no description"}`);
    }
    out.push("", "Draft timeline:", describeTimeline(this.timeline(), "get_transcript"));
    const words = edl.words ?? [];
    const said = speechLines(words, true);
    if (said.length) out.push("", "What's said (timeline seconds, [caption word numbers], fillers in brackets):", ...said.slice(0, 300), ...(said.length > 300 ? ["(more in get_transcript)"] : []));
    const pauses = words.flatMap((w, i) => {
      const next = words[i + 1];
      return next && next.start - w.end >= 0.35 ? [`${f2(w.end)}–${f2(next.start)} after word ${i + 1}`] : [];
    });
    if (words.length) out.push("", `Pauses of 0.35 s or more: ${pauses.length ? pauses.slice(0, 60).join("; ") : "none"}`);
    const look = this.lookLines();
    if (look) out.push("", look);
    out.push("", "Make the edit: read the skills you need, look if you need to, edit, then call finish.");
    return out.join("\n");
  }

  /** What the look will draw on the timeline as it is now, in words (empty without a look). */
  private lookLines(): string {
    const look = this.options.design;
    if (!isDesign(look)) return "";
    let beats: ReturnType<typeof designBeats>;
    try {
      beats = designBeats(this.edl, look);
    } catch {
      return "";
    }
    if (!beats.length) return `What the ${look} look will draw: nothing yet.`;
    const lines = beats
      .slice(0, 80)
      .map(
        (b) =>
          `${f2(b.start)}–${f2(b.end)} ${b.kind}${b.z === "behind" ? " (behind the speaker)" : ""}: "${b.text}"${b.value ? ` ${b.value}` : ""}${b.items?.length ? ` [${b.items.map((i) => i.text).join(" / ")}]` : ""}`,
      );
    return [`What the ${look} look will draw now (timeline seconds):`, ...lines, ...(beats.length > 80 ? [`(and ${beats.length - 80} more)`] : [])].join("\n");
  }

  /** Where the director looks at its render: the opening, a share of the text and the look's moments, and a spread. */
  private directReviewTimes(): number[] {
    const d = this.edl.duration;
    const clamp = (t: number) => Math.min(Math.max(0, t), Math.max(0, d - 0.05));
    const graphics = (this.edl.graphics ?? []).filter((g) => g.type !== "progress").map((g) => g.start + Math.min(0.7, (g.end - g.start) / 2));
    // Up to half the frames on the text, picked evenly through it.
    const take = Math.min(graphics.length, Math.floor(DIRECT_REVIEW_FRAMES / 2));
    const picked = Array.from({ length: take }, (_, i) => graphics[Math.floor(((i + 0.5) * graphics.length) / take)]!);
    const spread = Array.from({ length: DIRECT_REVIEW_FRAMES }, (_, i) => (d * (i + 1)) / (DIRECT_REVIEW_FRAMES + 1));
    const near = (a: number, b: number) => Math.abs(a - b) < 0.6;
    const out: number[] = [];
    for (const t of [Math.min(0.5, d / 2), ...picked, ...spread].map(clamp)) {
      if (out.length >= DIRECT_REVIEW_FRAMES) break;
      if (!out.some((u) => near(u, t))) out.push(t);
    }
    return out.sort((a, b) => a - b);
  }

  private partLabel(from: number, to: number) {
    return from === to ? `shot ${from}` : `shots ${from}–${to}`;
  }

  /** Where the selected part is on the timeline now (its shots move as shots before them change). */
  private partNow(count: number) {
    const part = this.input.part!;
    const before = part.from - 1;
    const after = this.input.previous.shots.length - part.to;
    const last = count - after;
    return last < before + 1 ? "empty (its shots were removed)" : this.partLabel(before + 1, last);
  }

  /** A change to shots outside the selected part, in words, or null. */
  private outsidePart(shots: Shot[] | undefined): string | null {
    const part = this.input.part;
    if (!part || !shots) return null;
    const orig = this.input.previous.shots;
    const before = orig.slice(0, part.from - 1).map(shotKey);
    const after = orig.slice(part.to).map(shotKey);
    const now = shots.map(shotKey);
    const kept = now.length >= before.length + after.length && before.every((k, i) => now[i] === k) && after.every((k, i) => now[now.length - after.length + i] === k);
    return kept ? null : `That changes shots outside the selected part (${this.partNow(this.edl.shots.length)} before this step). Keep every other shot exactly as it is: change, add or remove only shots inside the part.`;
  }

  /** Where the selected part is in this timeline, in seconds. */
  private partSpanIn(edl: Pick<EDL, "shots">) {
    const part = this.input.part!;
    const after = this.input.previous.shots.length - part.to;
    return partSpan(edl.shots.map(shotDuration), { from: part.from, to: Math.max(part.from - 1, edl.shots.length - after) });
  }

  /** The text outside the selected part, by what it says (text after the part moves when the part's length changes). */
  private textOutside(edl: Pick<EDL, "shots" | "graphics">): string[] {
    const span = this.partSpanIn(edl);
    return (edl.graphics ?? [])
      .filter((g) => g.type !== "progress" && !inPart(g, span))
      .map((g) => `${g.type} "${[g.value, g.text, ...(g.items ?? [])].filter(Boolean).join(" ")}"`)
      .sort();
  }

  /** A change to text outside the selected part, in words, or null. */
  private textOutsideChanged(next: EDL): string | null {
    if (!this.input.part) return null;
    const was = this.textOutside(this.edl);
    const now = this.textOutside(next);
    const gone = was.filter((t, i) => was.indexOf(t) === i && was.filter((x) => x === t).length > now.filter((x) => x === t).length);
    const added = now.filter((t, i) => now.indexOf(t) === i && now.filter((x) => x === t).length > was.filter((x) => x === t).length);
    if (!gone.length && !added.length) return null;
    const span = this.partSpanIn(next);
    const what = [...(gone.length ? [`removes ${gone.slice(0, 3).join(", ")}`] : []), ...(added.length ? [`adds ${added.slice(0, 3).join(", ")}`] : [])].join(" and ");
    return `That changes text outside the selected part (it ${what}). Add, change or remove only text that starts inside the part (${f1(span.start)}–${f1(span.end)} s after this step).`;
  }

  /** One turn: looks first, then the edits as one batch, then finish or restyle. */
  private async act(calls: ToolCall[]): Promise<{ results: ToolResult[]; done?: AiEditorOutcome }> {
    const results = new Map<string, ToolResult>();
    // A tool this editor doesn't have (restyle for the director) is answered as unknown, below.
    for (const c of calls) if (!this.allowed.has(c.name)) results.set(c.id, fail(c, `There's no tool called ${c.name}.`));
    for (const c of calls) {
      if (!LOOK_NAMES.has(c.name) || results.has(c.id)) continue;
      this.status(lookStatus(c.name));
      results.set(c.id, await this.look(c).catch((e: unknown) => fail(c, `Couldn't do that: ${errorMessage(e).slice(0, 200)}`)));
    }
    const edits = calls.filter((c) => EDIT_NAMES.has(c.name));
    let applied = true;
    if (edits.length) {
      this.status([...new Set(edits.map(editStatus))].slice(0, 3).join(" · "));
      const r = await this.applyEdits(edits);
      for (const [id, res] of r.results) results.set(id, res);
      applied = r.ok;
    }
    let done: AiEditorOutcome | undefined;
    for (const c of calls) {
      if (!FINAL_NAMES.has(c.name) || !this.allowed.has(c.name)) continue;
      if (done) results.set(c.id, fail(c, "You already ended your turn."));
      else if (!applied) results.set(c.id, fail(c, "Not finished: an edit in this step was refused. Fix it first, then finish."));
      else {
        this.status(c.name === "restyle" ? "Choosing the new style" : "Wrapping up");
        const r = this.final(c);
        results.set(c.id, r.result);
        done = r.done;
      }
    }
    for (const c of calls) if (!results.has(c.id)) results.set(c.id, fail(c, `There's no tool called ${c.name}.`));
    const ordered = calls.map((c) => results.get(c.id)!);
    this.steps.push({
      calls: calls.map((c) => ({ tool: c.name, input: c.input })),
      results: calls.map((c, i) => {
        const r = ordered[i]!;
        const text = typeof r.content === "string" ? r.content : (r.content ?? []).flatMap((b) => (b.type === "text" ? [b.text] : ["[image]"])).join(" ");
        return { tool: c.name, ...(r.is_error ? { error: true as const } : {}), text: text.slice(0, 600) };
      }),
    });
    return { results: ordered, done };
  }

  private async look(c: ToolCall): Promise<ToolResult> {
    const input = (c.input ?? {}) as { clip?: unknown; times?: unknown };
    const clip = typeof input.clip === "string" && input.clip ? input.clip : null;
    if (clip && !this.input.assets.some((a) => a.id === clip)) return fail(c, `There's no clip ${clip}: the clips are ${this.input.assets.map((a) => a.id).join(", ")}.`);
    switch (c.name) {
      case "read_skill": {
        const name = typeof (c.input as { name?: unknown })?.name === "string" ? (c.input as { name: string }).name : "";
        const s = name ? findSkill(name) : undefined;
        if (!s) return fail(c, `There's no skill called "${name}". The skills: ${allSkills().map((x) => x.name).join(", ")}.`);
        if (!this.skillsRead.includes(s.name)) this.skillsRead.push(s.name);
        return ok(c, skillText(s));
      }
      case "get_timeline": {
        const look = this.lookLines();
        return ok(c, `${describeTimeline(this.timeline(), "get_transcript")}${look ? `\n\n${look}` : ""}`);
      }
      case "get_transcript": {
        if (clip) {
          const words = this.analysis(clip)?.words ?? [];
          return ok(c, words.length ? `What's said in ${clip} (seconds in the clip):\n${speechLines(words.slice(0, 6000), false).join("\n")}` : `Nothing is said in ${clip} (no speech recognised).`);
        }
        const words = this.edl.words ?? [];
        if (!words.length) return ok(c, "Nothing is said in the edit (no caption words).");
        const pauses = words.flatMap((w, i) => {
          const next = words[i + 1];
          return next && next.start - w.end >= 0.5 ? [`${f2(w.end)}–${f2(next.start)} (${f1(next.start - w.end)} s) after word ${i + 1}`] : [];
        });
        return ok(c, `What's said (timeline seconds, [caption word numbers], fillers in brackets):\n${speechLines(words.slice(0, 6000), true).join("\n")}\n\nPauses of 0.5 s or more: ${pauses.length ? pauses.slice(0, 80).join("; ") : "none"}`);
      }
      case "get_clips":
        return ok(
          c,
          this.input.assets
            .map((a) => {
              const an = this.analysis(a.id);
              const moments = (an?.segments ?? []).slice(0, 60).map((s) => `  ${f1(s.start)}–${f1(s.end)} s${s.hasSpeech ? " (speech)" : ""}: ${s.description}`);
              return [`${a.id} "${a.name}" (${f1(a.duration)} s${an?.hasSpeech ? ", speech" : ""}): ${an?.summary || "no description"}`, ...moments].join("\n");
            })
            .join("\n\n"),
        );
      case "get_frames": {
        const times = (Array.isArray(input.times) ? input.times : []).filter((t): t is number => typeof t === "number" && Number.isFinite(t)).slice(0, MAX_FRAMES);
        if (!times.length) return fail(c, "Give 1 to 6 times, in seconds.");
        const blocks = await this.frames(times, clip);
        return blocks.some((b) => b.type === "image") ? ok(c, blocks) : fail(c, "Couldn't read frames there.");
      }
    }
    return fail(c, `There's no tool called ${c.name}.`);
  }

  /**
   * Frames with what's on the timeline there: from the render being checked (while the edit is as rendered), else the
   * footage under the timeline, or a clip's own footage at seconds in the clip.
   */
  private async frames(times: number[], clip: string | null = null): Promise<Array<Anthropic.Beta.BetaTextBlockParam | Anthropic.Beta.BetaImageBlockParam>> {
    const out: Array<Anthropic.Beta.BetaTextBlockParam | Anthropic.Beta.BetaImageBlockParam> = [];
    const spans = shotSpans(this.edl.shots);
    const render = this.rendered && this.rendered.edit === JSON.stringify(this.change) ? this.rendered.file : null;
    for (const t0 of times) {
      let src: string;
      let at: number;
      let label: string;
      if (clip) {
        const a = this.input.assets.find((x) => x.id === clip)!;
        at = Math.min(Math.max(0, t0), Math.max(0, a.duration - 0.05));
        src = a.path;
        label = `${clip} at ${f1(at)} s`;
      } else {
        const t = Math.min(Math.max(0, t0), Math.max(0, this.edl.duration - 0.05));
        let k = spans.findIndex((s) => t >= s.t0 && t < s.t1);
        if (k === -1) k = spans.length - 1;
        const s = this.edl.shots[k]!;
        const sp = spans[k]!;
        const texts = (this.edl.graphics ?? []).flatMap((g, i) => (t >= g.start && t < g.end ? [`text ${i + 1} (${g.type})`] : []));
        const said = (this.edl.words ?? []).filter((w) => w.end > t - 1 && w.start < t + 1).map((w) => w.text).join(" ");
        label = `${f1(t)} s, shot ${k + 1}${texts.length ? `, ${texts.join(", ")} on screen` : ""}${said ? `, words around it: "${said}"` : ""}${render ? "" : " (footage only)"}`;
        if (render) {
          src = render;
          at = t;
        } else {
          src = this.input.assets.find((a) => a.id === s.assetId)?.path ?? "";
          at = s.in + footageAt(s, sp.t1 - sp.t0, t - sp.t0);
        }
      }
      const jpeg = src ? await grabFrame(src, at).catch(() => null) : null;
      if (!jpeg) continue;
      out.push({ type: "text", text: label }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } });
    }
    return out;
  }

  /** Where to look after the render: the opening, the text it added or moved, the captions, and a spread over the rest. */
  private reviewTimes(): number[] {
    const d = this.edl.duration;
    const times = [Math.min(0.6, d / 2)];
    const key = (g: { type: string; text?: string; start: number }) => `${g.type}|${g.text ?? ""}|${g.start.toFixed(1)}`;
    const before = new Set((this.input.previous.graphics ?? []).map(key));
    for (const g of this.edl.graphics ?? []) if (g.type !== "progress" && !before.has(key(g))) times.push(g.start + Math.min(0.6, (g.end - g.start) / 2));
    const words = this.edl.words ?? [];
    if ((this.change.captions || this.change.aspect || this.change.captionEdits) && words.length) {
      const w = words[Math.floor(words.length / 2)]!;
      times.push((w.start + w.end) / 2);
    }
    for (let i = 1; times.length < 5 && i <= 4; i++) times.push((d * i) / 5);
    const near = (a: number, b: number) => Math.abs(a - b) < 0.4;
    return times
      .map((t) => Math.min(Math.max(0, t), Math.max(0, d - 0.05)))
      .filter((t, i, all) => all.findIndex((u) => near(u, t)) === i)
      .slice(0, MAX_FRAMES)
      .sort((a, b) => a - b);
  }

  /** This turn's edits, applied together to the timeline as last shown (as one listing numbers them). */
  private async applyEdits(calls: ToolCall[]): Promise<{ ok: boolean; results: Map<string, ToolResult> }> {
    const results = new Map<string, ToolResult>();
    const refuse = (culprit: ToolCall, why: string) => {
      for (const c of calls) results.set(c.id, c === culprit ? fail(c, `${why} Nothing from this step was applied: fix it and send this step's edits again.`) : fail(c, "Not applied: another edit in this step was refused."));
      return { ok: false, results };
    };
    const ops: TimelineOp[] = [];
    for (const c of calls) {
      const parsed = TimelineOpSchema.safeParse({ ...((c.input ?? {}) as Record<string, unknown>), op: c.name });
      if (!parsed.success) return refuse(c, `Invalid ${c.name}: ${parsed.error.issues.map((i) => `${i.path.join(".") || "input"} ${i.message}`).join("; ")}.`);
      if (this.input.part && WHOLE_VIDEO.has(parsed.data.op)) return refuse(c, `A part is selected (${this.partNow(this.edl.shots.length)}), and ${c.name} changes the whole video. If the request is about the whole video, finish without editing and ask the creator to clear the selection.`);
      ops.push(parsed.data);
    }
    const tl = this.timeline();
    const notes: string[] = [];
    let edit: ManualEdit;
    try {
      edit = applyOps(tl, ops, notes);
    } catch (e) {
      if (!(e instanceof TimelineOpError)) throw e;
      // The edit that was refused: the first one that fails with those before it.
      const k = ops.findIndex((_, i) => {
        try {
          applyOps(tl, ops.slice(0, i + 1));
          return false;
        } catch {
          return true;
        }
      });
      return refuse(calls[Math.max(0, k)]!, e.message);
    }
    // An edit the look won't show is refused with the reason, so the creator is never told about a change that isn't
    // in the video.
    const unseen = await this.unseen(tl, ops);
    if (unseen.some(Boolean)) {
      calls.forEach((c, i) => {
        const why = unseen[i];
        results.set(
          c.id,
          why
            ? fail(c, `${why} Not applied: leave it out. If nothing the creator asked for can show in this look, finish without editing and tell them plainly what the look does instead.`)
            : fail(c, "Not applied: another edit in this step won't show in the look. Send the others again without it."),
        );
      });
      return { ok: false, results };
    }
    let cut: Cut;
    let next: EDL;
    try {
      const picked = musicWanted(this.edl, edit) ? pickForEdit(await this.tracks(), this.edl, this.options, edit) : undefined;
      cut = deriveCut(this.edl, this.options, edit, this.srcInfo, picked);
      next = deriveEdl(this.edl, cut, edit, { sources: this.input.sources, analyses: this.input.analyses, emojis: this.emojis });
    } catch (e) {
      return refuse(calls[0]!, errorMessage(e));
    }
    if (cut.duration > this.maxSeconds + 0.5) return refuse(calls[0]!, `That makes the video ${Math.round(cut.duration)} s long; it can be up to ${this.maxSeconds} s.`);
    const outside = this.outsidePart(edit.shots) ?? this.textOutsideChanged(next);
    if (outside) return refuse(calls[0]!, outside);
    // What a music change did to the shots is written down, so the steps add up to the same edit when it renders as
    // one (composeEdits): with the music off every clip plays its own sound again; a new track moves a montage's cuts
    // onto its beats, and the text with them.
    const musicOff = edit.music?.enabled === false && Boolean(this.edl.music);
    if ((musicOff || cut.graphics) && !edit.shots) edit = { ...edit, shots: cut.shots, ...(cut.graphics && !edit.graphics ? { graphics: cut.graphics } : {}) };
    // So is text that followed its footage through a change of shots.
    if (edit.shots && !edit.graphics) edit = { ...edit, graphics: next.graphics };
    const combined = composeEdits(this.change, edit);
    if (!combined) return refuse(calls.find((c) => c.name === "set_audio") ?? calls[0]!, "The music already changed in this request: one new track, or music off or back on, per change.");
    this.change = combined;
    this.edl = next;
    this.options = cut.options;
    const now = this.timeline();
    const where = this.input.part ? `\nThe selected part is now ${this.partNow(now.shots.length)}.` : "";
    const look = this.lookLines();
    const text = `Applied${notes.length ? `: ${notes.join("; ")}` : "."}${where}\n\nThe timeline now:\n${describeTimeline(now, "get_transcript")}${look ? `\n\n${look}` : ""}`;
    calls.forEach((c, i) => results.set(c.id, ok(c, i === calls.length - 1 ? text : "Applied (the new timeline is in this step's last result).")));
    return { ok: true, results };
  }

  /** The video is in a designed look (it draws its own graphics and captions). */
  private looked(): boolean {
    return Boolean(this.edl.design && isDesign(this.edl.design));
  }

  /**
   * This step's edits that the look won't show, with why (null: it shows): known from what the edit is (unseenBy), else
   * from what it alone changes in what the look renders (shownKey). All null without a designed look, and for the
   * director (it sees what the look will draw after every step, and its note isn't a claim about a request).
   */
  private async unseen(tl: Timeline, ops: TimelineOp[]): Promise<Array<string | null>> {
    if (this.mode !== "chat" || !this.looked()) return ops.map(() => null);
    let before: string | null | undefined;
    const out: Array<string | null> = [];
    for (const op of ops) {
      const known = unseenBy(op, this.edl);
      if (known) {
        out.push(known);
        continue;
      }
      let alone: EDL | null = null;
      try {
        alone = await this.derive(applyOps(tl, [op]));
      } catch {
        alone = null;
      }
      before ??= await this.derive({}).then((e) => (e ? shownKey(e) : null));
      out.push(alone && before !== null && shownKey(alone) === before ? unseenText(this.edl) : null);
    }
    return out;
  }

  /** The video as it is now with this edit, derived as applyEdits does (null when it can't be). */
  private async derive(edit: ManualEdit): Promise<EDL | null> {
    try {
      const picked = musicWanted(this.edl, edit) ? pickForEdit(await this.tracks(), this.edl, this.options, edit) : undefined;
      const cut = deriveCut(this.edl, this.options, edit, this.srcInfo, picked);
      return deriveEdl(this.edl, cut, edit, { sources: this.input.sources, analyses: this.input.analyses, emojis: this.emojis });
    } catch {
      return null;
    }
  }

  /** Why template effects switched on in a restyle wouldn't show in the video it plans (null: they would). */
  private unseenEffects(fx: Partial<Record<(typeof FX_KEYS)[number], boolean>>, look: string): string | null {
    const why: string[] = [];
    // engine/finalize.ts: talking edits keep their cut, and the intro needs the shot flow.
    if (fx.intro && this.edl.talking) why.push("The Character intro only goes on montages cut to music: a video of someone talking keeps its own cut, so it wouldn't show.");
    // render.ts: a camera locked on the head drops the beat shake.
    if (fx.shake && isDesign(look) && DESIGN_INFO[look].lock) why.push(`${DESIGN_INFO[look].label} locks the camera on the head, so a beat shake wouldn't show.`);
    return why.length ? why.join(" ") : null;
  }

  /** finish or restyle: the turn's answer, or why it can't end yet. */
  private final(c: ToolCall): { result: ToolResult; done?: AiEditorOutcome } {
    const input = (c.input ?? {}) as Record<string, unknown>;
    const reply = typeof input.reply === "string" ? input.reply.replace(/\s+/g, " ").trim().slice(0, 600) : "";
    if (!reply) return { result: fail(c, "Give your reply to the creator.") };
    if (c.name === "finish") {
      if (this.shownBefore && !this.rendered && Object.keys(this.change).length && shownKey(this.edl) === this.shownBefore) {
        // The edits add up to nothing the look shows (they undo each other): none of it renders, and the reply says so.
        this.change = {};
        this.edl = this.input.previous;
        this.options = this.input.options;
        return { result: fail(c, "Nothing you changed shows in the video: the look draws it exactly as before, so your edits were dropped. Call finish again with a reply that tells the creator so plainly: nothing will render or be charged.") };
      }
      const changed = Object.keys(this.change).length > 0;
      return { result: ok(c, changed ? "Rendering your change." : "Nothing to render."), done: changed ? { kind: "edit", edit: this.change, reply } : { kind: "none", reply } };
    }
    if (this.rendered) return { result: fail(c, "Too late to restyle: your change is rendered. Fix what's wrong with the edit tools, or finish.") };
    if (this.input.part) return { result: fail(c, `A part is selected (${this.partNow(this.edl.shots.length)}), and restyle changes the whole video. Change the part with the edit tools, or finish without editing and ask the creator to clear the selection.`) };
    const caption = input.caption_style !== undefined || input.caption_language !== undefined ? { style: input.caption_style, language: input.caption_language } : undefined;
    const settings = SettingsInput.safeParse({ design: input.look, vibe: input.style, length: input.length_seconds, graphics: input.motion_graphics, music: input.music, captions: caption, grade: input.color_grade, fx: input.effects });
    if (!settings.success) return { result: fail(c, `Invalid settings: ${settings.error.issues.map((i) => `${i.path.join(".") || "input"} ${i.message}`).join("; ")}.`) };
    const unseen = this.unseenEffects(settings.data.fx ?? {}, settings.data.design ?? this.options.design);
    if (unseen) return { result: fail(c, `${unseen} Leave it out: if nothing the creator asked for can show, finish without editing and tell them plainly.`) };
    return { result: ok(c, "KivoEdit is planning the video again with these settings."), done: { kind: "restyle", patch: settingsPatch(settings.data), reply } };
  }
}

/** What's said, in lines: broken at pauses of `gap` seconds, at the end of a sentence, or every 16 words. */
function speechLines(words: ReadonlyArray<{ text: string; start: number; end: number }>, numbered: boolean, gap = 0.5): string[] {
  const out: string[] = [];
  let cur: Array<{ text: string; start: number; end: number }> = [];
  let first = 1;
  const flush = () => {
    if (!cur.length) return;
    const nums = numbered ? ` [${first}–${first + cur.length - 1}]` : "";
    out.push(`${f2(cur[0]!.start)}–${f2(cur.at(-1)!.end)}${nums} ${cur.map((w) => (isFillerWord(w.text) ? `(${w.text})` : w.text)).join(" ")}`);
    first += cur.length;
    cur = [];
  };
  for (const w of words) {
    const prev = cur.at(-1);
    if (prev && (w.start - prev.end >= gap || /[.?!]$/.test(prev.text) || cur.length >= 16)) flush();
    cur.push(w);
  }
  flush();
  return out;
}

function lookStatus(tool: string): string {
  return tool === "get_transcript"
    ? "Reading what's said"
    : tool === "get_clips"
      ? "Looking through your clips"
      : tool === "get_frames"
        ? "Looking at the video"
        : tool === "read_skill"
          ? "Studying the style"
          : "Reading the timeline";
}

function editStatus(c: ToolCall): string {
  const i = (c.input ?? {}) as Record<string, unknown>;
  const t = (k: string) => (typeof i[k] === "number" ? f1(i[k] as number) : "?");
  switch (c.name) {
    case "cut_range":
      return `Cutting ${t("start")}–${t("end")} s`;
    case "keep_ranges":
      return "Keeping the best parts";
    case "tighten":
      return "Cutting pauses";
    case "delete_shot":
      return "Removing a shot";
    case "move_shot":
      return "Moving a shot";
    case "trim_shot":
      return "Trimming a shot";
    case "split_shot":
      return "Splitting a shot";
    case "add_shot":
      return "Adding a shot";
    case "set_shot":
      return "Changing a shot";
    case "set_captions":
      return "Styling the captions";
    case "fix_caption":
      return "Fixing a caption";
    case "add_text":
      return i.type === "hook" ? "Adding a title" : i.type === "cta" ? "Adding a call to action" : i.type === "number" ? "Adding a number" : i.type === "list" ? "Adding a list" : "Adding text";
    case "edit_text":
      return "Changing text";
    case "remove_text":
      return "Removing text";
    case "set_audio":
      return "Changing the sound";
    case "set_finish":
      return "Changing the finishing touches";
    case "set_format":
      return "Changing the format";
  }
  return "Editing";
}
