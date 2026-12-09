import { and, count, desc, eq } from "drizzle-orm";
import { z, ZodError } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { lookMenu } from "@/engine/design";
import { VIBE_PRESETS } from "@/engine/presets";
import { SKILLS } from "@/engine/skills/registry";
import { SKILL_CATEGORIES, type SkillCategory } from "@/engine/skills/types";
import { ASPECTS, CAPTION_LANGUAGES, CAPTION_STYLE_IDS, DESIGNS, GRAPHICS_LEVELS, VIBES } from "@/engine/types";
import { FORMATS } from "@/lib/formats";
import { addLinks, addUploads, completeUploads, createProject, FileSpec, startGeneration, startRevision, type GenerateInput } from "@/lib/actions";
import { HttpError } from "@/lib/api";
import { userFromApiKey } from "@/lib/apikeys";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { editableTimeline, projectDetail } from "@/lib/projects";
import { applyOps, describeTimeline, TimelineOpsSchema } from "@/lib/timeline-ops";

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
  look: { type: "string", enum: ["none", ...DESIGNS], description: `A designed look for someone talking to camera (they're cut out of the frame so the graphics sit behind them): ${lookMenu()}. Each brings its own captions, graphics and music feel unless you set them. Default none.` },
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

const TOOLS = [
  {
    name: "kivoedit_list_styles",
    title: "List KivoEdit styles",
    description: "List the editing styles, caption styles, formats and motion-graphics levels KivoEdit supports. Use the ids in kivoedit_create_video / kivoedit_start_video.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: {
      type: "object",
      properties: {
        styles: { type: "array", items: { type: "object", properties: { id: { type: "string" }, description: { type: "string" } }, required: ["id", "description"] } },
        caption_styles: { type: "array", items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" } }, required: ["id", "label"] } },
        formats: { type: "array", items: { type: "string" } },
        motion_graphics: { type: "array", items: { type: "string" } },
        looks: { type: "array", items: { type: "string" } },
      },
      required: ["styles", "caption_styles", "formats", "motion_graphics"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_list_skills",
    title: "List KivoEdit editing skills",
    description:
      "List what the KivoEdit editor does on every video, grouped by area: cutting, captions, motion graphics, audio, visual, short-form and export quality control. Use it to answer 'can KivoEdit do X?' and to learn which option controls a skill.",
    inputSchema: { type: "object", properties: {} },
    outputSchema: {
      type: "object",
      properties: {
        skills: {
          type: "array",
          items: {
            type: "object",
            properties: { id: { type: "string" }, name: { type: "string" }, category: { type: "string" }, description: { type: "string" }, options: { type: "object" } },
            required: ["id", "name", "category", "description", "options"],
          },
        },
      },
      required: ["skills"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_create_video",
    title: "Create a video from links",
    description:
      "Create an edited video from 1-10 video links (direct .mp4/.mov links, Google Drive or Dropbox share links). KivoEdit downloads, watches, cuts, captions and renders it, usually in 1-3 minutes. Uses 1 video from the user's plan. Returns a project_id — then call kivoedit_get_video to check progress and get the download link.",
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
    description: "Get the status/progress of a video and, when ready, its download link and versions. Poll every ~20 seconds while status is queued or running.",
    inputSchema: { type: "object", properties: { project_id: projectId }, required: ["project_id"] },
    outputSchema: {
      type: "object",
      properties: {
        project_id: { type: "string" },
        status: { type: "string", description: "queued, running, ready, failed or draft." },
        progress: { type: "number", description: "0-1." },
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
    description: "Ask KivoEdit to change the latest version in plain words, e.g. 'make it 20 seconds', 'more zooms', 'add a hook at the start', 'no captions', 'switch to 1:1'. Makes a new version; earlier versions are kept.",
    inputSchema: {
      type: "object",
      properties: { project_id: projectId, instruction: { type: "string", description: "What to change, in plain words, e.g. 'start with the sunset shot and make it 20 seconds'." } },
      required: ["project_id", "instruction"],
    },
    outputSchema: queued,
    annotations: WRITE,
  },
  {
    name: "kivoedit_get_timeline",
    title: "Read the timeline",
    description:
      "Get the exact edit of the latest version: numbered shots (timeline time, source clip and range, motion, transition, sound), numbered text overlays, caption settings and numbered caption words. Use it before kivoedit_edit_timeline.",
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
      },
      required: ["project_id", "version_id", "duration", "shots", "text", "captions", "clips"],
    },
    annotations: READ,
  },
  {
    name: "kivoedit_edit_timeline",
    title: "Edit the timeline precisely",
    description:
      "Make exact edits to the latest version, like a video editor would: delete/move/trim/split shots, add a shot from a source clip, change motion/transition/speed/sound, set caption style/position/size, fix a misheard caption word, add/edit/remove text overlays (hook, callout, number, list, emphasis, cta), and set music/clip volume. Numbers refer to kivoedit_get_timeline's list. Rendered exactly as asked (no AI), free, usually under a minute. Then call kivoedit_get_video for the new version.",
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
            'Applied in order. Examples: {"op":"delete_shot","shot":3} · {"op":"move_shot","shot":5,"to":1} · {"op":"trim_shot","shot":2,"start":4.1,"end":6.0} (source seconds) · {"op":"split_shot","shot":4,"at":1.2} (seconds into the shot) · {"op":"set_shot","shot":2,"effect":"punch_in","transition":"flash","speed":1.25,"sound":true} · {"op":"set_shot","shot":3,"fit":"blur","stabilize":true} (whole shot on a blurred fill; steady a shaky shot) · {"op":"set_shot","shot":1,"ramp":true} (speed ramp: races in, then slow motion; mutes the clip sound) · {"op":"add_shot","clip":"a2","start":10,"end":13,"after":4} · {"op":"set_captions","style":"neon","position":"top","size":1.2} · {"op":"fix_caption","word":17,"text":"KivoEdit"} · {"op":"add_text","type":"hook","text":"3 things I wish I knew","start":0,"end":2.4} · {"op":"edit_text","text_index":1,"text":"New hook"} · {"op":"remove_text","text_index":2} · {"op":"set_audio","music":false,"clip_volume":1.2} · {"op":"set_finish","broll":true,"emojis":false,"zooms":true} (B-roll cutaways, emojis on captions, auto zooms)',
          items: { type: "object", properties: { op: { type: "string", enum: ["delete_shot", "move_shot", "trim_shot", "set_shot", "split_shot", "add_shot", "set_captions", "fix_caption", "add_text", "edit_text", "remove_text", "set_audio", "set_finish"] } }, required: ["op"] },
        },
      },
      required: ["project_id", "operations"],
    },
    outputSchema: { type: "object", properties: { project_id: { type: "string" }, status: { type: "string" }, base_version: { type: "string" } }, required: ["project_id", "status", "base_version"] },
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
          `Looks (for someone talking to camera): ${lookMenu()}.`,
          "Modes: edit (raw clips into a new video), enhance (keep the cut, add captions), shorts (one long talking video into 2-5 Shorts).",
          "Caption languages: " + CAPTION_LANGUAGES.join(", ") + " (translated captions; omit for the language spoken).",
          "Edit like a video: pass reference_url (a direct, Google Drive or Dropbox link) and the footage is edited the way that video is.",
        ].join("\n"),
        {
          styles: [...VIBES.map((v) => ({ id: v, description: VIBE_PRESETS[v].description })), { id: "auto", description: "KivoEdit decides from the footage." }],
          caption_styles: CAPTION_STYLE_IDS.map((c) => ({ id: c, label: CAPTION_STYLES[c].label })),
          formats: [...ASPECTS],
          motion_graphics: [...GRAPHICS_LEVELS],
          looks: [...DESIGNS],
          modes: ["edit", "enhance", "shorts"],
          caption_languages: [...CAPTION_LANGUAGES],
        },
      );

    case "kivoedit_list_skills": {
      // Only skills that run today; planned ones are never offered to an agent.
      const live = SKILLS.filter((s) => s.status === "live");
      const lines = (Object.keys(SKILL_CATEGORIES) as SkillCategory[]).map((c) => `${SKILL_CATEGORIES[c]}: ${live.filter((s) => s.category === c).map((s) => s.name).join(", ")}.`);
      return text(lines.join("\n"), { skills: live.map((s) => ({ id: s.id, name: s.name, category: SKILL_CATEGORIES[s.category], description: s.description, options: s.config })) });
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
      return text(`Started. KivoEdit is downloading and editing the video (usually 1-3 minutes).\nproject_id: ${id}\nCheck progress with kivoedit_get_video. Editor: ${editor(id)}`, { project_id: id, status: "queued", editor_url: editor(id) });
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
      return text(`Editing started for ${id} (usually 1-3 minutes). Check progress with kivoedit_get_video. Editor: ${editor(id)}`, { project_id: id, status: "queued" });
    }

    case "kivoedit_get_video": {
      const id = str("project_id");
      const d = await projectDetail(id, user.id);
      const latest = d.versions.find((v) => v.id === d.currentVersionId) ?? d.versions[0];
      const job = d.job && (d.job.status === "queued" || d.job.status === "running") ? d.job : null;
      const lastReply = [...d.messages].reverse().find((m) => m.role === "assistant")?.text;
      const lines = [
        `Video "${d.title}" — status: ${job ? `${job.status} (${Math.round((job.progress ?? 0) * 100)}%: ${job.message ?? ""})` : d.status}`,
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
        download_url: latest?.videoUrl ?? null,
        duration: latest?.duration ?? null,
        versions: d.versions.length,
        quality: latest?.quality ? { status: latest.quality.status, issues: latest.quality.checks.filter((c) => c.status !== "pass").map((c) => `${c.label}: ${c.detail}`), fits: latest.quality.fits } : null,
      });
    }

    case "kivoedit_edit_video": {
      const id = str("project_id");
      const { charged } = await startRevision(user.id, id, { instruction: str("instruction") }, "agent");
      return text(`KivoEdit is making that change${charged ? " (this used 1 video from the plan)" : ""}. Call kivoedit_get_video in a minute to get the new version.`, { project_id: id, status: "queued" });
    }

    case "kivoedit_get_timeline": {
      const id = str("project_id");
      const d = await projectDetail(id, user.id);
      const versionId = d.currentVersionId ?? d.versions[0]?.id;
      if (!versionId) throw new HttpError(400, "This video has no finished version yet. Check kivoedit_get_video.");
      const tl = await editableTimeline(versionId, user.id);
      return text(describeTimeline(tl), {
        project_id: id,
        version_id: tl.versionId,
        duration: tl.duration,
        shots: tl.shots.map((s, i) => ({ shot: i + 1, clip: s.assetId, start: s.in, end: s.out, speed: s.speed, ramp: Boolean(s.velocity), ...(s.intro ? { introFreeze: s.intro } : {}), effect: s.effect, transition: s.transitionIn, sound: s.keepAudio })),
        // Rounded to the millisecond: manual edits shift times by float sums (6.5070000000000014).
        text: tl.graphics.map((g, i) => ({ text_index: i + 1, type: g.type, text: g.text, start: Math.round(g.start * 1000) / 1000, end: Math.round(g.end * 1000) / 1000 })),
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
      const edit = applyOps(tl, ops);
      const summary = typeof a.summary === "string" && a.summary.trim() ? a.summary.trim().slice(0, 200) : `${ops.length} timeline change${ops.length === 1 ? "" : "s"} from your AI`;
      await startRevision(user.id, id, { versionId, edit: { ...edit, summary } }, "agent");
      return text(`Rendering your ${ops.length} change${ops.length === 1 ? "" : "s"} (no AI, free — usually under a minute). Call kivoedit_get_video for the new version.`, { project_id: id, status: "queued", base_version: versionId });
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
        serverInfo: { name: "kivoedit-mcp-server", title: "KivoEdit — AI video editor", version: "1.1.0" },
        instructions:
          "KivoEdit turns raw video clips into finished, captioned, beat-synced videos with motion graphics. Use kivoedit_create_video for links, or kivoedit_upload_files + kivoedit_start_video for local files. Editing takes 1-3 minutes: poll kivoedit_get_video every ~20 seconds, then share the download link. For changes, use kivoedit_edit_video with plain words (the AI re-edits), or kivoedit_get_timeline + kivoedit_edit_timeline for exact cuts, caption fixes and text (rendered as asked, free).",
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      // Tools were named volt_* and then editmax_* before the KivoEdit rename; older agent configs keep working.
      const name = String(msg.params?.name ?? "").replace(/^(volt|editmax)_/, "kivoedit_");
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
