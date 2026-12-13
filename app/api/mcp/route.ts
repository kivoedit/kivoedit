import { and, count, desc, eq } from "drizzle-orm";
import { z, ZodError } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { DESIGN_INFO, lookMenu } from "@/engine/design";
import { VIBE_PRESETS } from "@/engine/presets";
import { partLabel, PartSchema } from "@/engine/part";
import { settingsLabel } from "@/engine/plan-revise";
import { STYLE_BUDDIES } from "@/components/brand/buddy-art";
import { SKILLS } from "@/engine/skills/registry";
import { SKILL_CATEGORIES, type SkillCategory } from "@/engine/skills/types";
import { ASPECTS, CAPTION_LANGUAGES, CAPTION_POSITIONS, CAPTION_STYLE_IDS, DESIGNS, EFFECTS, FX_INFO, FX_KEYS, GRADE_IDS, GRADE_INFO, GRAPHICS_LEVELS, MUSIC_MODES, TRANSITIONS, VIBES, type EditOptions } from "@/engine/types";
import { FORMATS } from "@/lib/formats";
import { addLinks, addUploads, completeUploads, createProject, FileSpec, SettingsInput, startGeneration, startRevision, type GenerateInput } from "@/lib/actions";
import { editTranscript, FRAMES_MAX, GRAPHICS_CATALOG, lookCatalog, sourceTranscript, templateCatalog, versionFrames } from "@/lib/agent-tools";
import { HttpError } from "@/lib/api";
import { userFromApiKey } from "@/lib/apikeys";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { PRO_STYLES } from "@/lib/styles";
import { editableTimeline, projectDetail } from "@/lib/projects";
import { jobStatusFor } from "@/lib/job-live";
import { etaLabel, stepText } from "@/lib/job-status";
import { applyOps, describeTimeline, shotSpans, TIMELINE_OPS, TimelineOpsSchema } from "@/lib/timeline-ops";

/**
 * KivoEdit MCP server (Model Context Protocol, Streamable HTTP, stateless JSON responses).
 * Lets Claude, Cursor, ChatGPT or any MCP client create and edit KivoEdit videos with a personal API key:
 *   Authorization: Bearer kv_sk_…   (or ?key=kv_sk_… for clients that can't send headers)
 */
export const runtime = "nodejs";

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

type Json = Record<string, unknown>;
interface RpcMessage {
  jsonrpc: "2.0";
  id?: string | number | null;
  method?: string;
  params?: Json;
}
type User = { id: string; name: string; email: string };

const editOptionsProps = {
  prompt: { type: "string", description: "How to edit it, in plain words, e.g. '30s gym reel cut to the beat, big captions, start with the deadlift'." },
  style: { type: "string", enum: [...VIBES, "auto"], description: "Editing style. 'auto' lets KivoEdit choose from the footage." },
  length_seconds: { type: "integer", minimum: 5, maximum: 180, description: "Target length. Omit to let KivoEdit choose." },
  format: { type: "string", enum: [...ASPECTS, "auto"], description: "9:16 for Reels/TikTok/Shorts, 1:1 square, 16:9 YouTube." },
  captions: { type: "boolean", description: "Burn in word-by-word captions (default true)." },
  caption_style: { type: "string", enum: [...CAPTION_STYLE_IDS] },
  motion_graphics: { type: "string", enum: [...GRAPHICS_LEVELS], description: "Kinetic hooks, number reveals, callouts (default subtle)." },
  music: { type: "string", enum: ["auto", "original", "none"], description: "auto = KivoEdit picks a track; original = keep clip audio." },
  variations: { type: "integer", minimum: 1, maximum: 5, description: "How many different takes to make (each counts as a video)." },
  mode: { type: "string", enum: ["edit", "enhance", "shorts"], description: "edit (default) = cut raw clips into a new video. enhance = the footage is already edited: keep the cut and only add captions, zooms and motion graphics. shorts = one long talking video (podcast, interview, vlog) becomes several Shorts, each a different moment; set variations to how many (2-5, each counts as a video) and length_seconds to the longest one may be." },
  template: { type: "string", enum: FORMATS.filter((f) => f.category).map((f) => f.id), description: "A KivoEdit template, which sets the pacing, effects, grade, captions and music feel: " + FORMATS.filter((f) => f.category).map((f) => `${f.id} (${f.label}: ${f.blurb})`).join("; ") + ". Car, velocity, viral and gym are for footage with no one talking." },
  caption_language: { type: "string", enum: [...CAPTION_LANGUAGES], description: "Show the captions translated into this language (en, es, pt, fr, de, it, id, hi). Omit for the language spoken." },
  look: { type: "string", enum: ["none", ...DESIGNS], description: `A designed look. Each is for someone talking to camera (they're cut out of the frame so the graphics sit behind them), except archive, a story film from a voiceover with no one on screen: ${lookMenu()}. Each brings its own captions, graphics and music feel unless you set them. Default none.` },
  reference_url: {
    type: "string",
    description:
      "Edit it like this video: a link (direct .mp4/.mov, Google Drive or Dropbox) to a video whose editing to copy: its cut rhythm, speed ramps, flashes, shakes, cinema bars, grade, captions, titles, music feel, length and shape. Only its style is used; it never appears in the edit. Settings you pass yourself (style, length, format, captions, music, motion graphics) win over it. Not with mode enhance; use it instead of template.",
  },
};

const projectId = { type: "string", description: "The project_id returned by kivoedit_create_video, kivoedit_upload_files or kivoedit_list_videos, e.g. 'p_4zKizvXLASL4'." };
const queued = { type: "object", properties: { project_id: { type: "string" }, status: { type: "string" } }, required: ["project_id", "status"] };
/** Annotation shorthands (hints for clients, not security guarantees). */
const READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

/** How long edits take today, so agents poll long enough (a designed look cuts the person out and draws behind them). */
const TIMING = "A plain edit usually takes a few minutes; a designed look takes longer, often 5 to 15 minutes for a 30-second video.";
const HAND_TIMING = "A plain edit renders in a minute or two; one with a designed look takes longer.";
const versionNumber = { type: "integer", minimum: 1, description: "Version number (1 for v1, 2 for v2…). Default: the latest." };

const TOOLS = [
  {
    name: "kivoedit_list_styles",
    title: "List styles, looks and templates",
    description:
      "List everything an edit can use, with its fields: editing styles, designed looks, templates (each sets pacing, effects, grade, captions and music feel), caption styles and positions, formats, motion-graphics levels, the text graphics you can place with kivoedit_edit_timeline (hook, callout, number, list, emphasis, cta, progress) and their fields, and the shot motions and transitions. Use the ids in kivoedit_create_video, kivoedit_restyle and kivoedit_edit_timeline.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: {
      type: "object",
      properties: {
        styles: { type: "array", items: { type: "object", properties: { id: { type: "string" }, description: { type: "string" } }, required: ["id", "description"] } },
        caption_styles: { type: "array", items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" } }, required: ["id", "label"] } },
        formats: { type: "array", items: { type: "string" } },
        motion_graphics: { type: "array", items: { type: "string" } },
        looks: { type: "array", items: { type: "string" } },
        looks_detail: { type: "array", items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" }, description: { type: "string" }, caption_style: { type: "string" } }, required: ["id", "label", "description", "caption_style"] } },
        templates: { type: "array", items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" }, description: { type: "string" }, category: { type: "string" }, look: { type: "string" } }, required: ["id", "label", "description", "category", "look"] } },
        graphics: { type: "array", items: { type: "object", properties: { type: { type: "string" }, description: { type: "string" }, fields: { type: "object" } }, required: ["type", "description", "fields"] } },
        caption_positions: { type: "array", items: { type: "string" } },
        motions: { type: "array", items: { type: "string" } },
        transitions: { type: "array", items: { type: "string" } },
      },
      required: ["styles", "caption_styles", "formats", "motion_graphics"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_list_skills",
    title: "List KivoEdit's skills",
    description:
      "List KivoEdit's 9 styles, each with its own AI editing skill (Headline, Chrome, Gilded, Pulse, Glass, Velvet, Notebook, Poster and Archive): pass a style's id as look to kivoedit_create_video. Also lists what every edit does anyway (cutting, captions, motion graphics, audio, visual, short-form and export checks) as built-in features, to answer 'can KivoEdit do X?' and to learn which option controls one.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: {
      type: "object",
      properties: {
        skills: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "string" }, name: { type: "string" }, friend: { type: "string" }, description: { type: "string" } },
            required: ["id", "name", "friend", "description"],
          },
        },
        features: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "string" }, name: { type: "string" }, category: { type: "string" }, description: { type: "string" }, options: { type: "object" } },
            required: ["id", "name", "category", "description", "options"],
          },
        },
      },
      required: ["skills", "features"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_create_video",
    title: "Create a video from links",
    description:
      `Create an edited video from 1-10 video links (direct .mp4/.mov links, Google Drive or Dropbox share links). KivoEdit downloads, watches, cuts, captions and renders it. ${TIMING} Uses 1 video from the user's plan. Returns a project_id — then call kivoedit_get_video to check progress and get the download link.`,
    inputSchema: {
      type: "object",
      properties: { video_urls: { type: "array", items: { type: "string", description: "e.g. https://drive.google.com/file/d/…/view" }, minItems: 1, maxItems: 10, description: "Links to the raw clips, in story order." }, ...editOptionsProps },
      required: ["video_urls"],
    },
    outputSchema: { type: "object", properties: { project_id: { type: "string" }, status: { type: "string" }, editor_url: { type: "string" } }, required: ["project_id", "status", "editor_url"] },
    annotations: { ...WRITE, openWorldHint: true },
  },
  {
    name: "kivoedit_upload_files",
    title: "Upload local video files",
    description:
      "For videos on the user's computer: creates a project and returns one upload URL per file. Upload each file with an HTTP PUT (e.g. curl), then call kivoedit_start_video with the project_id.",
    inputSchema: {
      type: "object",
      properties: {
        files: {
          type: "array",
          items: { type: "object", properties: { name: { type: "string", description: "File name, e.g. 'clip1.mp4'." }, size_bytes: { type: "integer", description: "Exact file size in bytes." } }, required: ["name", "size_bytes"] },
          minItems: 1,
          maxItems: 30,
        },
      },
      required: ["files"],
    },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        uploads: { type: "array", items: { type: "object", properties: { name: { type: "string" }, upload_url: { type: "string" }, content_type: { type: "string" } }, required: ["name", "upload_url", "content_type"] } },
      },
      required: ["project_id", "uploads"],
    },
    annotations: WRITE,
  },
  {
    name: "kivoedit_start_video",
    title: "Start editing uploaded files",
    description: "Start the edit after every file from kivoedit_upload_files has been uploaded. Uses 1 video from the user's plan.",
    inputSchema: { type: "object", properties: { project_id: projectId, ...editOptionsProps }, required: ["project_id"] },
    outputSchema: queued,
    annotations: WRITE,
  },
  {
    name: "kivoedit_get_video",
    title: "Get video status",
    description: `Get the status/progress of a video and, when ready, its download link and versions. Poll about every 20 seconds while status is queued or running. ${TIMING}`,
    inputSchema: { type: "object", properties: { project_id: projectId }, required: ["project_id"] },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        status: { type: "string", description: "queued, running, ready, failed or draft." },
        progress: { type: "number", description: "0-1." },
        step: { anyOf: [{ type: "string" }, { type: "null" }], description: "What it is doing right now while it works, e.g. \"Designing the look · Cutting you out · 42%\"." },
        seconds_left: {
          anyOf: [
            {
              type: "object",
              description: "Estimated time left while it works, a range in seconds, learned from recent edits (the wait for a free editor included).",
              properties: { low: { type: "number" }, high: { type: "number" } },
              required: ["low", "high"],
            },
            { type: "null" },
          ],
        },
        download_url: { anyOf: [{ type: "string" }, { type: "null" }] },
        duration: { anyOf: [{ type: "number" }, { type: "null" }] },
        versions: { type: "integer" },
        quality: {
          anyOf: [
            {
              type: "object",
              description: "Automatic check of the rendered file: black or frozen frames, loudness, peaks, silence, size and length.",
              properties: { status: { type: "string", description: "pass, warn or fail." }, issues: { type: "array", items: { type: "string" } }, fits: { type: "array", items: { type: "string" }, description: "Platforms the file can be posted to as-is." } },
              required: ["status", "issues", "fits"],
            },
            { type: "null" },
          ],
        },
      },
      required: ["project_id", "status", "progress", "download_url", "duration", "versions"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_edit_video",
    title: "Change an edited video",
    description:
      "Ask KivoEdit to change the latest version in plain words, e.g. 'make it 20 seconds', 'more zooms', 'add a hook at the start', 'start with the beach shot', 'try a different take'. The AI re-edits; makes a new version and keeps the earlier ones, and uses one of the plan's AI chat changes (an answer that changes nothing uses none). Give part to change only some shots (e.g. 'more motion here', 'use a different shot', 'add a callout') and keep the rest exactly as it is. To set the look, style, length, captions or music exactly, use kivoedit_restyle; for exact cuts, use kivoedit_edit_timeline.",
    inputSchema: {
      type: "object",
      properties: {
        project_id: projectId,
        instruction: { type: "string", description: "What to change, in plain words, e.g. 'start with the sunset shot and make it 20 seconds'." },
        part: {
          type: "object",
          description: "Optional: change only shots from..to (numbered from 1 as kivoedit_get_timeline lists them). Shots outside it, the settings and the music stay exactly as they are.",
          properties: { from: { type: "integer", minimum: 1 }, to: { type: "integer", minimum: 1 } },
          required: ["from", "to"],
        },
      },
      required: ["project_id", "instruction"],
    },
    outputSchema: queued,
    annotations: WRITE,
  },
  {
    name: "kivoedit_get_timeline",
    title: "Read the timeline",
    description:
      "Get the exact edit of the latest version: its settings (look, style, format, length), numbered shots (timeline time, source clip and range, motion, transition, sound), numbered graphics with their fields, caption settings and numbered caption words. Times are seconds on this timeline. Use it before kivoedit_edit_timeline; kivoedit_get_transcript has every word with its time.",
    inputSchema: { type: "object", properties: { project_id: projectId }, required: ["project_id"] },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        version_id: { type: "string" },
        duration: { type: "number" },
        shots: { type: "array", items: { type: "object" } },
        text: { type: "array", items: { type: "object" } },
        captions: { type: "object" },
        clips: { type: "array", items: { type: "object" } },
        settings: { type: "object", description: "look, style, format, length_seconds, motion_graphics, music and caption_language of this version." },
      },
      required: ["project_id", "version_id", "duration", "shots", "text", "captions", "clips"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_edit_timeline",
    title: "Edit the timeline precisely",
    description:
      `Make exact edits to the latest version, like a video editor would: cut or keep time ranges, tighten pauses and filler words, delete/move/trim/split shots, add a shot from a source clip, change motion/transition/speed/sound, set caption style/position/size, fix a misheard caption word, add/edit/remove graphics (hook, callout, number, list, emphasis, cta, progress: kivoedit_list_styles has their fields), set music on or off, its volume or a new track, clip volume, finishing touches and the format. Numbers and times refer to kivoedit_get_timeline's list, before the operations run. Graphics must stay readable: the hook owns the opening and one centre graphic (number, list, emphasis) shows at a time, so one that wouldn't show is refused with where it can go. Rendered exactly as asked (no AI) and free. ${HAND_TIMING} Then call kivoedit_get_video for the new version.`,
    inputSchema: {
      type: "object",
      properties: {
        project_id: projectId,
        summary: { type: "string", description: "What you changed, in a few words (shown to the user)." },
        operations: {
          type: "array",
          minItems: 1,
          maxItems: 100,
          description:
            'Applied in order. Times in cut_range/keep_ranges are timeline seconds as listed. Examples: {"op":"cut_range","start":12.4,"end":15.0} · {"op":"keep_ranges","ranges":[{"start":0,"end":9.5},{"start":14,"end":30}]} · {"op":"tighten","max_pause":0.3,"fillers":true} (cuts pauses longer than max_pause seconds and um/uh in shots that play their own sound; "shots":[2,3] limits it) · {"op":"set_format","format":"1:1"} (re-frames the same cut) · {"op":"delete_shot","shot":3} · {"op":"move_shot","shot":5,"to":1} · {"op":"trim_shot","shot":2,"start":4.1,"end":6.0} (source seconds) · {"op":"split_shot","shot":4,"at":1.2} (seconds into the shot) · {"op":"set_shot","shot":2,"effect":"punch_in","transition":"flash","speed":1.25,"sound":true} · {"op":"set_shot","shot":3,"fit":"blur","stabilize":true} (whole shot on a blurred fill; steady a shaky shot) · {"op":"set_shot","shot":1,"ramp":true} (speed ramp: races in, then slow motion; mutes the clip sound) · {"op":"add_shot","clip":"a2","start":10,"end":13,"after":4} · {"op":"set_captions","style":"neon","position":"top","size":1.2} · {"op":"fix_caption","word":17,"text":"KivoEdit"} · {"op":"add_text","type":"hook","text":"3 things I wish I knew","start":0,"end":2.4} · {"op":"add_text","type":"number","text":"saved in a year","value":"$5,000","start":6,"end":8.5} · {"op":"add_text","type":"list","text":"What to pack","items":["Passport","Charger","Snacks"],"start":10,"end":14} · {"op":"edit_text","text_index":1,"text":"New hook","start":0.2} · {"op":"remove_text","text_index":2} · {"op":"set_audio","music":false,"clip_volume":1.2} · {"op":"set_audio","new_track":true} (a different music track) · {"op":"set_finish","broll":true,"emojis":false,"zooms":true} (B-roll cutaways, emojis on captions, auto zooms)',
          items: { type: "object", properties: { op: { type: "string", enum: TIMELINE_OPS } }, required: ["op"] },
        },
      },
      required: ["project_id", "operations"],
    },
    outputSchema: { type: "object", properties: { project_id: { type: "string" }, status: { type: "string" }, base_version: { type: "string" }, notes: { type: "array", items: { type: "string" }, description: "What the cuts by time and tighten did." } }, required: ["project_id", "status", "base_version"] },
    annotations: WRITE,
  },
  {
    name: "kivoedit_get_frames",
    title: "Look at the video",
    description:
      "See still frames of the latest version (or an earlier one) as images, to check your work before telling the user it's done: text cut off or covering a face, a bad crop, a weak opening, how the look and captions read. Give exact times (timeline seconds, e.g. where a graphic starts or a cut lands) or a count spread over the video. Each frame comes with its shot number, the graphics on screen and the caption words there.",
    inputSchema: {
      type: "object",
      properties: {
        project_id: projectId,
        times: { type: "array", items: { type: "number", minimum: 0 }, maxItems: FRAMES_MAX, description: `Timeline seconds to look at, up to ${FRAMES_MAX}.` },
        count: { type: "integer", minimum: 1, maximum: FRAMES_MAX, description: "Frames spread evenly over the video when times is omitted (default 6)." },
        version: versionNumber,
      },
      required: ["project_id"],
    },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        version_id: { type: "string" },
        duration: { type: "number" },
        frames: {
          type: "array",
          description: "In the same order as the images.",
          items: { type: "object", properties: { time: { type: "number" }, shot: { anyOf: [{ type: "integer" }, { type: "null" }] }, graphics: { type: "array", items: { type: "string" } }, caption: { type: "string" } }, required: ["time", "shot", "graphics", "caption"] },
        },
      },
      required: ["project_id", "version_id", "duration", "frames"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_get_transcript",
    title: "Read the transcript",
    description:
      "Get what is said, with times. By default: the words in the latest version on its timeline (numbered like fix_caption's words), with pauses of 0.5 s or more and filler words (um, uh) marked, to choose ranges for cut_range or tighten. With source: true, everything said in each uploaded clip in that clip's own seconds, to pick moments to add with add_shot.",
    inputSchema: {
      type: "object",
      properties: { project_id: projectId, source: { type: "boolean", description: "Each clip's full transcript instead of the edit's (default false)." }, version: versionNumber },
      required: ["project_id"],
    },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        version_id: { type: "string" },
        scope: { type: "string", description: "edit (timeline seconds) or source (each clip's own seconds)." },
        lines: { type: "array", items: { type: "object", properties: { start: { type: "number" }, end: { type: "number" }, text: { type: "string" }, clip: { type: "string" } }, required: ["start", "end", "text"] } },
        words: { type: "array", items: { type: "object" } },
        pauses: { type: "array", items: { type: "object" } },
        clips: { type: "array", items: { type: "object" } },
      },
      required: ["project_id", "version_id", "scope", "lines"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_restyle",
    title: "Change the look or style",
    description: `Re-edit the latest version with new settings, set exactly (no words to interpret): the designed look, the editing style, the length, motion graphics, caption style or language, the music source, the colour grade and the template effects. KivoEdit plans the edit again with them, so it counts as a change like kivoedit_edit_video (each video includes a few free changes; after that a change uses 1 video). A new look brings its own caption style unless you set one. ${TIMING} For changes that keep the cut (format, captions on or off, a new music track, cuts and trims) use kivoedit_edit_timeline instead: it is free and exact.`,
    inputSchema: {
      type: "object",
      properties: {
        project_id: projectId,
        look: { type: "string", enum: ["none", ...DESIGNS], description: `A designed look, for someone talking to camera (they're cut out so graphics sit behind them), or archive for a voiceover with no one on screen: ${lookMenu()}. none removes the look.` },
        style: { type: "string", enum: [...VIBES], description: "Editing style: pacing, motion and transitions." },
        length_seconds: { type: "integer", minimum: 5, maximum: 180 },
        motion_graphics: { type: "string", enum: [...GRAPHICS_LEVELS] },
        caption_style: { type: "string", enum: [...CAPTION_STYLE_IDS] },
        caption_language: { type: "string", enum: [...CAPTION_LANGUAGES], description: "Translate the captions into this language." },
        music: { type: "string", enum: [...MUSIC_MODES], description: "auto = a library track, original = the clips' own sound, none." },
        color_grade: {
          type: "string",
          enum: ["auto", ...GRADE_IDS, "none"],
          description: `Colour grade: auto = the style's own, none = no grade, or ${GRADE_IDS.map((g) => `${g} (${GRADE_INFO[g].label})`).join(", ")}.`,
        },
        effects: {
          type: "object",
          description: `Template effects to switch on (true) or off (false): ${FX_KEYS.map((k) => `${k} (${FX_INFO[k].label}: ${FX_INFO[k].blurb.toLowerCase()})`).join("; ")}. Beat flashes and shake need library music.`,
          properties: Object.fromEntries(FX_KEYS.map((k) => [k, { type: "boolean" }])),
          additionalProperties: false,
        },
      },
      required: ["project_id"],
    },
    outputSchema: { type: "object", properties: { project_id: { type: "string" }, status: { type: "string" }, change: { type: "string" } }, required: ["project_id", "status", "change"] },
    annotations: WRITE,
  },
  {
    name: "kivoedit_list_videos",
    title: "List my videos",
    description: "List the user's KivoEdit videos, newest first, with their status. Paginated: pass offset = next_offset to get the next page.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 50, description: "Videos per page (default 20)." },
        offset: { type: "integer", minimum: 0, description: "How many to skip (default 0)." },
      },
    },
    outputSchema: {
      type: "object",
      properties: {
        total: { type: "integer" },
        count: { type: "integer" },
        offset: { type: "integer" },
        has_more: { type: "boolean" },
        next_offset: { anyOf: [{ type: "integer" }, { type: "null" }] },
        videos: { type: "array", items: { type: "object", properties: { project_id: { type: "string" }, title: { type: "string" }, status: { type: "string" }, updated_at: { type: "string" } }, required: ["project_id", "title", "status", "updated_at"] } },
      },
      required: ["total", "count", "offset", "has_more", "next_offset", "videos"],
    },
    annotations: READ,
  },
];

function generateInput(a: Json): GenerateInput {
  const captionsOn = a.captions === undefined ? undefined : Boolean(a.captions);
  const design = (DESIGNS as readonly string[]).includes(String(a.look)) ? (a.look as NonNullable<GenerateInput["design"]>) : "none";
  // A look brings its format card's settings (caption style, a beat on every key phrase, the brief), unless the agent set them.
  const picked = typeof a.template === "string" ? FORMATS.find((f) => f.id === a.template && f.category) : undefined;
  const card = picked ?? (design !== "none" ? FORMATS.find((f) => f.design === design) : undefined);
  return {
    prompt: typeof a.prompt === "string" ? a.prompt : undefined,
    vibe: (a.style as GenerateInput["vibe"]) ?? (card && card.vibe !== "auto" ? card.vibe : "auto"),
    length: typeof a.length_seconds === "number" ? Math.round(a.length_seconds) : "auto",
    aspect: (a.format as GenerateInput["aspect"]) ?? "auto",
    captions:
      captionsOn === false
        ? { enabled: false, style: "bold" }
        : a.caption_style
          ? { enabled: true, style: a.caption_style as "bold" }
          : card && card.captions !== "auto"
            ? { enabled: true, style: card.captions }
            : undefined,
    graphics: (a.motion_graphics as GenerateInput["graphics"]) ?? card?.graphics ?? "subtle",
    music: (a.music as GenerateInput["music"]) ?? "auto",
    variations: typeof a.variations === "number" ? Math.round(a.variations) : 1,
    mode: a.mode === "enhance" ? "enhance" : a.mode === "shorts" ? "shorts" : "edit",
    ...((CAPTION_LANGUAGES as readonly string[]).includes(String(a.caption_language)) ? { captionLanguage: a.caption_language as NonNullable<GenerateInput["captionLanguage"]> } : {}),
    design: card?.design ?? design,
    ...(card ? { brief: card.brief, format: card.label } : {}),
    ...(card?.fx ? { fx: card.fx } : {}),
    ...(card?.musicMood ? { musicMood: card.musicMood } : {}),
    ...(card && typeof a.length_seconds !== "number" && card.length !== "auto" ? { length: card.length } : {}),
    ...(card && !a.motion_graphics ? { graphics: card.graphics } : {}),
    ...(typeof a.reference_url === "string" && a.reference_url.trim() ? { reference: { url: a.reference_url.trim() } } : {}),
  };
}

const text = (t: string, structured?: Json) => ({ content: [{ type: "text", text: t }], ...(structured ? { structuredContent: structured } : {}) });

/** The settings of a version, as kivoedit_restyle and kivoedit_create_video name them. */
const settingsOf = (o: EditOptions) => ({
  look: o.design,
  style: o.vibe,
  format: o.aspect,
  length_seconds: o.length,
  motion_graphics: o.graphics,
  music: o.music,
  captions: o.captions.enabled,
  caption_style: o.captions.style,
  caption_language: o.captions.language ?? null,
});

/** The version an agent asked for: a version number, or the latest. */
async function pickVersion(projectId: string, userId: string, number: unknown) {
  const d = await projectDetail(projectId, userId);
  if (!d.versions.length) throw new HttpError(400, "This video has no finished version yet. Check kivoedit_get_video.");
  if (number === undefined || number === null) {
    const latest = d.versions.find((v) => v.id === d.currentVersionId) ?? d.versions[0]!;
    return { detail: d, version: latest };
  }
  const n = Number(number);
  const version = d.versions.find((v) => v.number === n);
  if (!version) throw new HttpError(400, `There is no v${number} (this video has ${d.versions.map((v) => `v${v.number}`).join(", ")}).`);
  return { detail: d, version };
}

async function callTool(name: string, a: Json, user: User, origin: string) {
  const editor = (id: string) => `${origin}/app/p/${id}`;
  const str = (k: string) => {
    const v = a[k];
    if (typeof v !== "string" || !v) throw new HttpError(400, `Missing ${k}.`);
    return v;
  };

  switch (name) {
    case "kivoedit_list_styles":
      return text(
        [
          "Styles: " + VIBES.map((v) => `${v} (${VIBE_PRESETS[v].description})`).join("; ") + "; auto (KivoEdit decides).",
          "Caption styles: " + CAPTION_STYLE_IDS.map((c) => `${c} (${CAPTION_STYLES[c].label})`).join(", "),
          "Formats: 9:16, 1:1, 16:9. Motion graphics: off, subtle, rich.",
          `Looks (for someone talking to camera; archive is a story film from a voiceover alone): ${lookMenu()}.`,
          "Modes: edit (raw clips into a new video), enhance (keep the cut, add captions), shorts (one long talking video into 2-5 Shorts).",
          "Caption languages: " + CAPTION_LANGUAGES.join(", ") + " (translated captions; omit for the language spoken).",
          "Edit like a video: pass reference_url (a direct, Google Drive or Dropbox link) and the footage is edited the way that video is.",
          "Templates (pass as template): " + templateCatalog().map((t) => `${t.id} (${t.label}, ${t.category}: ${t.description}${t.look !== "none" ? `; look ${t.look}` : ""})`).join("; ") + ".",
          "Graphics for kivoedit_edit_timeline add_text / edit_text: " + GRAPHICS_CATALOG.map((g) => `${g.type} (${g.description}${Object.keys(g.fields).length ? ` Fields: ${Object.entries(g.fields).map(([k, v]) => `${k} ${v}`).join(", ")}.` : ""})`).join(" "),
          "Caption positions: " + CAPTION_POSITIONS.join(", ") + ". Shot motions (set_shot effect): " + EFFECTS.join(", ") + ". Transitions (set_shot transition): " + TRANSITIONS.join(", ") + ".",
        ].join("\n"),
        {
          styles: [...VIBES.map((v) => ({ id: v, description: VIBE_PRESETS[v].description })), { id: "auto", description: "KivoEdit decides from the footage." }],
          caption_styles: CAPTION_STYLE_IDS.map((c) => ({ id: c, label: CAPTION_STYLES[c].label })),
          formats: [...ASPECTS],
          motion_graphics: [...GRAPHICS_LEVELS],
          looks: [...DESIGNS],
          looks_detail: lookCatalog(),
          templates: templateCatalog(),
          graphics: GRAPHICS_CATALOG,
          caption_positions: [...CAPTION_POSITIONS],
          motions: [...EFFECTS],
          transitions: [...TRANSITIONS],
          modes: ["edit", "enhance", "shorts"],
          caption_languages: [...CAPTION_LANGUAGES],
        },
      );

    case "kivoedit_list_skills": {
      // The skills are the 9 styles, each edited by the AI with a skill of its own (engine/editor-skills). Then the
      // built-in features every edit uses, only those that run today (planned ones are never offered to an agent).
      const skills = PRO_STYLES.map(({ buddy, f }) => {
        const look = f.design!;
        return { id: look, name: DESIGN_INFO[look].label, friend: STYLE_BUDDIES[buddy].name, description: DESIGN_INFO[look].blurb };
      });
      const live = SKILLS.filter((s) => s.status === "live");
      const lines = [
        `${skills.length} styles, each with its own AI editing skill (pass the id as look to kivoedit_create_video):`,
        ...skills.map((s) => `- ${s.name} (${s.id}): ${s.description}.`),
        "",
        "Built into every edit:",
        ...(Object.keys(SKILL_CATEGORIES) as SkillCategory[]).map((c) => `- ${SKILL_CATEGORIES[c]}: ${live.filter((s) => s.category === c).map((s) => s.name).join(", ")}.`),
      ];
      return text(lines.join("\n"), { skills, features: live.map((s) => ({ id: s.id, name: s.name, category: SKILL_CATEGORIES[s.category], description: s.description, options: s.config })) });
    }

    case "kivoedit_create_video": {
      const urls = z.array(z.string().url().max(2000)).min(1, "Provide at least one video link in video_urls.").max(10, "Up to 10 links per video.").parse(a.video_urls);
      const input = generateInput(a);
      const id = await createProject(user.id, typeof a.prompt === "string" ? a.prompt.slice(0, 60) : undefined);
      try {
        await addLinks(user.id, id, urls);
        await startGeneration(user.id, id, input, "agent");
      } catch (e) {
        await db.delete(projects).where(and(eq(projects.id, id), eq(projects.userId, user.id)));
        throw e;
      }
      return text(`Started. KivoEdit is downloading and editing the video. ${TIMING}\nproject_id: ${id}\nCheck progress with kivoedit_get_video about every 20 seconds. Editor: ${editor(id)}`, { project_id: id, status: "queued", editor_url: editor(id) });
    }

    case "kivoedit_upload_files": {
      const raw = z.array(z.object({ name: z.string().min(1).max(255), size_bytes: z.number().int().positive("size_bytes must be the file's exact size in bytes") })).min(1).max(30).parse(a.files);
      const files = raw.map((x) => FileSpec.parse({ name: x.name, size: x.size_bytes, type: x.name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4" }));
      const id = await createProject(user.id);
      let uploads: Awaited<ReturnType<typeof addUploads>>;
      try {
        uploads = await addUploads(user.id, id, files);
      } catch (e) {
        await db.delete(projects).where(and(eq(projects.id, id), eq(projects.userId, user.id)));
        throw e;
      }
      const lines = uploads.map((u) => `- ${u.name}:\n  curl -X PUT -H "Content-Type: ${u.contentType}" --upload-file "<path to ${u.name}>" "${u.uploadUrl}"`);
      return text(`project_id: ${id}\nUpload each file with an HTTP PUT (links expire in 3 hours):\n${lines.join("\n")}\nThen call kivoedit_start_video with project_id "${id}".`, {
        project_id: id,
        uploads: uploads.map((u) => ({ name: u.name, upload_url: u.uploadUrl, content_type: u.contentType })),
      });
    }

    case "kivoedit_start_video": {
      const id = str("project_id");
      await completeUploads(user.id, id);
      await startGeneration(user.id, id, generateInput(a), "agent");
      return text(`Editing started for ${id}. ${TIMING} Check progress with kivoedit_get_video about every 20 seconds. Editor: ${editor(id)}`, { project_id: id, status: "queued" });
    }

    case "kivoedit_get_video": {
      const id = str("project_id");
      const d = await projectDetail(id, user.id);
      const latest = d.versions.find((v) => v.id === d.currentVersionId) ?? d.versions[0];
      const job = d.job && (d.job.status === "queued" || d.job.status === "running") ? d.job : null;
      const lastReply = [...d.messages].reverse().find((m) => m.role === "assistant")?.text;
      // What it's doing and the time left, as the editor shows them (an agent's polling doesn't count as watching).
      const live = job ? await jobStatusFor(job.id, user.id, { watch: false }).catch(() => null) : null;
      const step = live ? stepText(live) : null;
      const left = live?.eta ? etaLabel(live.eta.low, live.eta.high).toLowerCase() : null;
      const lines = [
        `Video "${d.title}" — status: ${job ? `${job.status} (${Math.round((job.progress ?? 0) * 100)}%: ${step ?? job.message ?? ""})${left ? `, ${left}` : ""}` : d.status}`,
        latest ? `Latest version v${latest.number}: ${latest.duration.toFixed(1)}s. Download (link valid ~6h): ${latest.videoUrl}` : "No finished version yet.",
        latest?.quality
          ? `Quality check: ${latest.quality.status === "pass" ? "passed" : latest.quality.checks.filter((c) => c.status !== "pass").map((c) => `${c.label}: ${c.detail}`).join("; ")}.${latest.quality.fits.length ? ` Ready for ${latest.quality.fits.join(", ")}.` : ""}`
          : "",
        d.versions.length > 1 ? `Versions: ${d.versions.map((v) => `v${v.number}${v.instruction ? ` (${v.instruction})` : ""}`).join(", ")}` : "",
        lastReply ? `KivoEdit: ${lastReply}` : "",
        d.error ? `Last error: ${d.error}` : "",
        `Editor: ${editor(id)}`,
      ].filter(Boolean);
      return text(lines.join("\n"), {
        project_id: id,
        status: job ? job.status : d.status,
        progress: job?.progress ?? (d.status === "ready" ? 1 : 0),
        step,
        seconds_left: live?.eta ? { low: live.eta.low, high: live.eta.high } : null,
        download_url: latest?.videoUrl ?? null,
        duration: latest?.duration ?? null,
        versions: d.versions.length,
        quality: latest?.quality ? { status: latest.quality.status, issues: latest.quality.checks.filter((c) => c.status !== "pass").map((c) => `${c.label}: ${c.detail}`), fits: latest.quality.fits } : null,
      });
    }

    case "kivoedit_edit_video": {
      const id = str("project_id");
      const part = a.part === undefined ? undefined : PartSchema.parse(a.part);
      const { charged } = await startRevision(user.id, id, { instruction: str("instruction"), part }, "agent");
      return text(`KivoEdit is making that change${part ? ` to ${partLabel(part)} (the rest stays as it is)` : ""}${charged ? " (this used 1 video from the plan)" : ""}. Poll kivoedit_get_video about every 20 seconds for the new version. ${TIMING}`, { project_id: id, status: "queued" });
    }

    case "kivoedit_get_timeline": {
      const id = str("project_id");
      const d = await projectDetail(id, user.id);
      const versionId = d.currentVersionId ?? d.versions[0]?.id;
      if (!versionId) throw new HttpError(400, "This video has no finished version yet. Check kivoedit_get_video.");
      const tl = await editableTimeline(versionId, user.id);
      const spans = shotSpans(tl.shots);
      const options = d.versions.find((v) => v.id === versionId)?.options as EditOptions | undefined;
      const settings = options ? settingsOf(options) : null;
      const settingsLine = settings
        ? `Settings: look ${settings.look}, style ${settings.style}, format ${settings.format}, length ${settings.length_seconds} s, motion graphics ${settings.motion_graphics}, music ${settings.music}${settings.caption_language ? `, captions in ${settings.caption_language}` : ""}\n`
        : "";
      return text(settingsLine + describeTimeline(tl), {
        project_id: id,
        version_id: tl.versionId,
        duration: tl.duration,
        settings,
        shots: tl.shots.map((s, i) => ({
          shot: i + 1,
          // Where it plays on the timeline (cut_range, keep_ranges, add_text times), then its clip range (trim_shot).
          at: Math.round(spans[i]!.t0 * 1000) / 1000,
          until: Math.round(spans[i]!.t1 * 1000) / 1000,
          clip: s.assetId,
          start: s.in,
          end: s.out,
          speed: s.speed,
          ramp: Boolean(s.velocity),
          ...(s.intro ? { introFreeze: s.intro } : {}),
          effect: s.effect,
          transition: s.transitionIn,
          sound: s.keepAudio,
        })),
        // Rounded to the millisecond: manual edits shift times by float sums (6.5070000000000014).
        text: tl.graphics.map((g, i) => ({ text_index: i + 1, type: g.type, text: g.text, start: Math.round(g.start * 1000) / 1000, end: Math.round(g.end * 1000) / 1000, ...(g.value ? { value: g.value } : {}), ...(g.items?.length ? { items: g.items } : {}) })),
        captions: tl.captions,
        clips: tl.sources.map((s) => ({ clip: s.id, name: s.name, duration: s.duration })),
      });
    }

    case "kivoedit_edit_timeline": {
      const id = str("project_id");
      const ops = TimelineOpsSchema.parse(a.operations);
      const d = await projectDetail(id, user.id);
      const versionId = d.currentVersionId ?? d.versions[0]?.id;
      if (!versionId) throw new HttpError(400, "This video has no finished version yet. Check kivoedit_get_video.");
      const tl = await editableTimeline(versionId, user.id);
      const notes: string[] = [];
      const edit = applyOps(tl, ops, notes);
      const summary = typeof a.summary === "string" && a.summary.trim() ? a.summary.trim().slice(0, 200) : notes.length ? notes.join("; ").slice(0, 200) : `${ops.length} timeline change${ops.length === 1 ? "" : "s"} from your AI`;
      await startRevision(user.id, id, { versionId, edit: { ...edit, summary } }, "agent");
      return text(`Rendering your ${ops.length} change${ops.length === 1 ? "" : "s"} (no AI, free)${notes.length ? `: ${notes.join("; ")}` : ""}. ${HAND_TIMING} Poll kivoedit_get_video about every 20 seconds for the new version.`, { project_id: id, status: "queued", base_version: versionId, ...(notes.length ? { notes } : {}) });
    }

    case "kivoedit_get_frames": {
      const id = str("project_id");
      const times = a.times === undefined ? undefined : z.array(z.number().min(0).max(4 * 3600)).max(FRAMES_MAX, `Up to ${FRAMES_MAX} times at once.`).parse(a.times);
      const count = a.count === undefined ? undefined : z.number().int().min(1).max(FRAMES_MAX).parse(a.count);
      const { version } = await pickVersion(id, user.id, a.version);
      const tl = await editableTimeline(version.id, user.id);
      const frames = await versionFrames(tl, user.id, { times, count });
      const describe = (f: (typeof frames)[number]) => `${f.time.toFixed(2)} s${f.shot ? ` · shot ${f.shot}` : ""}${f.graphics.length ? ` · graphics ${f.graphics.join(", ")}` : ""}${f.caption ? ` · "${f.caption}"` : ""}`;
      return {
        content: [
          { type: "text", text: `v${version.number} (${tl.duration.toFixed(1)} s, ${tl.width}×${tl.height}): ${frames.length} frame${frames.length === 1 ? "" : "s"}, in order:\n${frames.map((f, i) => `${i + 1}. ${describe(f)}`).join("\n")}` },
          ...frames.flatMap((f) => [
            { type: "text", text: describe(f) },
            { type: "image", data: f.jpeg.toString("base64"), mimeType: "image/jpeg" },
          ]),
        ],
        structuredContent: { project_id: id, version_id: tl.versionId, duration: tl.duration, frames: frames.map((f) => ({ time: f.time, shot: f.shot, graphics: f.graphics, caption: f.caption })) },
      };
    }

    case "kivoedit_get_transcript": {
      const id = str("project_id");
      const { version } = await pickVersion(id, user.id, a.version);
      const tl = await editableTimeline(version.id, user.id);
      if (a.source === true) {
        const { clips, truncated } = await sourceTranscript(tl, user.id);
        const body = clips.map((c) => `Clip ${c.clip} "${c.name}" (${c.duration.toFixed(1)} s)${c.transcribed ? "" : ": no speech found"}${c.lines.length ? `:\n${c.lines.map((l) => `  ${l.start.toFixed(1)}–${l.end.toFixed(1)}  ${l.text}`).join("\n")}` : ""}`);
        return text(`What each clip says (each clip's own seconds; use them with add_shot):\n${body.join("\n")}${truncated ? "\n(Long footage: the words stop after 8,000.)" : ""}`, {
          project_id: id,
          version_id: tl.versionId,
          scope: "source",
          lines: clips.flatMap((c) => c.lines.map((l) => ({ ...l, clip: c.clip }))),
          clips,
          truncated,
        });
      }
      const t = editTranscript(tl);
      if (!t.words.length) return text("No speech in this version (nothing to transcribe, or captions found no words).", { project_id: id, version_id: tl.versionId, scope: "edit", lines: [], words: [], pauses: [] });
      const fillers = t.words.filter((w) => w.filler).length;
      return text(
        [
          `v${version.number}, ${tl.duration.toFixed(1)} s: ${t.words.length} words, ${t.pauses.length} pause${t.pauses.length === 1 ? "" : "s"} of 0.5 s or more, ${fillers} filler word${fillers === 1 ? "" : "s"} (in brackets). Timeline seconds:`,
          ...t.lines.map((l) => `${l.start.toFixed(2)}–${l.end.toFixed(2)}  ${l.text}`),
          t.pauses.length ? `Pauses: ${t.pauses.map((p) => `${p.start.toFixed(2)}–${p.end.toFixed(2)} (${p.seconds.toFixed(1)} s)`).join(", ")}` : "",
          "Word numbers for fix_caption are in structured words.",
        ]
          .filter(Boolean)
          .join("\n"),
        { project_id: id, version_id: tl.versionId, scope: "edit", ...t },
      );
    }

    case "kivoedit_restyle": {
      const id = str("project_id");
      const given = (o: Json) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
      const captions = given({ style: a.caption_style, language: a.caption_language });
      const settings = SettingsInput.parse(
        given({
          design: a.look,
          vibe: a.style,
          length: typeof a.length_seconds === "number" ? Math.round(a.length_seconds) : a.length_seconds,
          graphics: a.motion_graphics,
          music: a.music,
          captions: Object.keys(captions).length ? captions : undefined,
          grade: a.color_grade,
          fx: a.effects,
        }),
      );
      const { charged } = await startRevision(user.id, id, { settings }, "agent");
      const change = settingsLabel(settings);
      return text(`Re-editing with: ${change}${charged ? " (this used 1 video from the plan)" : ""}. ${TIMING} Poll kivoedit_get_video about every 20 seconds, for up to about 20 minutes.`, { project_id: id, status: "queued", change });
    }

    case "kivoedit_list_videos": {
      const limit = Math.min(50, Math.max(1, Math.round(Number(a.limit ?? 20)) || 20));
      const offset = Math.max(0, Math.round(Number(a.offset ?? 0)) || 0);
      const [counted] = await db.select({ total: count() }).from(projects).where(eq(projects.userId, user.id));
      const total = counted?.total ?? 0;
      const rows = await db
        .select({ id: projects.id, title: projects.title, status: projects.status, updatedAt: projects.updatedAt })
        .from(projects)
        .where(eq(projects.userId, user.id))
        .orderBy(desc(projects.updatedAt))
        .limit(limit)
        .offset(offset);
      const hasMore = offset + rows.length < total;
      const page = {
        total,
        count: rows.length,
        offset,
        has_more: hasMore,
        next_offset: hasMore ? offset + rows.length : null,
        videos: rows.map((r) => ({ project_id: r.id, title: r.title, status: r.status, updated_at: r.updatedAt.toISOString() })),
      };
      if (!rows.length) return text(offset ? "No more videos." : "No videos yet.", page);
      const lines = rows.map((r) => `- ${r.id}: "${r.title}" — ${r.status} (updated ${r.updatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC)`);
      return text(`${lines.join("\n")}${hasMore ? `\n${total - offset - rows.length} more — call again with offset ${offset + rows.length}.` : ""}`, page);
    }
  }
  throw new HttpError(404, `Unknown tool: ${name}`);
}

async function handle(msg: RpcMessage, user: User, origin: string): Promise<Json | null> {
  const id = msg.id;
  if (id === undefined || id === null) return null; // notification
  const ok = (result: Json) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

  switch (msg.method) {
    case "initialize": {
      const requested = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: SUPPORTED_VERSIONS.includes(requested) ? requested : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "kivoedit-mcp-server", title: "KivoEdit — AI video editor", version: "1.2.0" },
        instructions: `KivoEdit turns raw video clips into finished, captioned, beat-synced videos with motion graphics and designed looks. Use kivoedit_create_video for links, or kivoedit_upload_files + kivoedit_start_video for local files (kivoedit_list_styles has every style, look, template and graphic). ${TIMING} Poll kivoedit_get_video about every 20 seconds, for up to about 20 minutes, then share the download link. Before you call it done, look at the result with kivoedit_get_frames. To change it: kivoedit_edit_video in plain words (the AI re-edits), kivoedit_restyle to set the look, style, length, captions or music exactly, or kivoedit_get_timeline / kivoedit_get_transcript + kivoedit_edit_timeline for exact cuts, tightened pauses, caption fixes and graphics (rendered as asked, free).`,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments ?? {}) as Json;
      try {
        return ok(await callTool(name, args, user, origin));
      } catch (e) {
        const message =
          e instanceof HttpError
            ? e.message
            : e instanceof ZodError
              ? `Invalid arguments: ${e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ")}`
              : "Something went wrong. Please try again.";
        if (!(e instanceof HttpError) && !(e instanceof ZodError)) console.error("[mcp]", e);
        return ok({ content: [{ type: "text", text: message }], isError: true });
      }
    }
    default:
      return err(-32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const key = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() || url.searchParams.get("key");
  const user = await userFromApiKey(key);
  try {
    rateLimit("mcp", user ? user.id : `ip:${clientIp(req)}`);
  } catch (e) {
    const message = e instanceof HttpError ? e.message : "Too many requests";
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32029, message } }, { status: 429 });
  }
  if (!user) {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized. Create an API key in KivoEdit → Connections and send it as 'Authorization: Bearer kv_sk_…'." } },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="kivoedit"' } },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }
  const origin = (process.env.APP_URL || url.origin).replace(/\/$/, "");
  const batch = (Array.isArray(body) ? body : [body]) as RpcMessage[];
  if (batch.length > 20) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batch too large (max 20)." } }, { status: 400 });
  const results: Json[] = [];
  for (const m of batch) {
    const r = await handle(m, user, origin);
    if (r) results.push(r);
  }
  if (!results.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? results : results[0]);
}

export async function GET() {
  return new Response("KivoEdit MCP endpoint. Use POST (Streamable HTTP).", { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
