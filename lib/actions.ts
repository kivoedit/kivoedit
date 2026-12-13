import path from "node:path";
import { and, count, eq, gte, inArray, like, ne, sql as dsql } from "drizzle-orm";
import { z } from "zod";
import { db, withUserLock } from "@/db";
import { assets, jobs, messages, projects, versions } from "@/db/schema";
import { partLabel, partRequest, PartSchema } from "@/engine/part";
import { applyPatch, parseInstruction, settingsLabel, settingsPatch, SettingsInput, type OptionsPatch } from "@/engine/plan-revise";
import type { ReferenceLocks } from "@/engine/reference";
import { VIBE_PRESETS } from "@/engine/presets";
import {
  ANIMATION_LEVELS,
  ASPECTS,
  BRIEF_MAX,
  CAPTION_STYLE_IDS,
  CAPTION_LANGUAGES,
  DESIGNS,
  FxSchema,
  NO_FX,
  EditOptionsSchema,
  GRAPHICS_LEVELS,
  handEditMaxSeconds,
  ManualEditSchema,
  MUSIC_MODES,
  timelineSeconds,
  VIBES,
  type EditOptions,
  type ManualEdit,
} from "@/engine/types";
import { HttpError } from "./api";
import { newId } from "./id";
import { ImportError, parseVideoLink, platformImportEnabled } from "./importer";
import { chatUsedNote } from "./plans";
import { enqueueJob, type Fix } from "./jobs";
import { activeJob, getOwnedProject } from "./projects";
import { enqueueCleanup, rawRetentionDays, sourcesPurged } from "./retention";
import { storage } from "./storage";
import { charge, quota, userPlan } from "./usage";

/**
 * Everything a user can do, in one place. Used by the web API routes and the MCP server,
 * so the website, Claude/Cursor/ChatGPT and future clients behave exactly the same.
 */

const VIDEO_EXT = new Set([
  ".mp4",
  ".mov",
  ".m4v",
  ".webm",
  ".mkv",
  ".3gp",
  ".avi",
]);
/**
 * A voiceover alone (an audio file): Archive makes the whole video from it, with no one on screen. Only these: the
 * engine reads their containers (engine/ffmpeg.ts: VOICE_CONTAINERS), and the name decides, as a browser may call an
 * .m4a or .ogg a video.
 */
const AUDIO_EXT = new Map([
  [".mp3", "audio/mpeg"],
  [".m4a", "audio/mp4"],
  [".wav", "audio/wav"],
  [".aac", "audio/aac"],
  [".ogg", "audio/ogg"],
  [".flac", "audio/flac"],
]);
const MAX_FILE_BYTES = 4 * 1024 ** 3;
const VOICE_ALONE = "A voiceover makes the whole video on its own, in Archive: upload it as the video's only clip.";

/** The project's voiceover, if its clip is one (an uploaded audio file). */
async function voiceClip(projectId: string, exec: Pick<typeof db, "select"> = db) {
  const [row] = await exec.select({ id: assets.id }).from(assets).where(and(eq(assets.projectId, projectId), like(assets.mime, "audio/%"))).limit(1);
  return row ?? null;
}

export async function createProject(userId: string, title?: string) {
  const id = newId("p");
  await db
    .insert(projects)
    .values({
      id,
      userId,
      title: title?.trim().slice(0, 100) || "Untitled video",
    });
  return id;
}

/**
 * Delete a project: its rows at once (versions, chat, jobs and clips cascade), its files in storage right after, and
 * the worker's copies (downloaded clips, cached analyses and transcripts) through a cleanup task queued in the same
 * transaction, which also retries the storage delete until it succeeds.
 */
export async function deleteProject(userId: string, projectId: string): Promise<void> {
  const prefix = `u/${userId}/p/${projectId}/`;
  await withUserLock(userId, async (tx) => {
    await getOwnedProject(projectId, userId, tx);
    if (await activeJob(projectId, tx)) throw new HttpError(409, "Wait for the current edit to finish before deleting.");
    await tx.delete(projects).where(eq(projects.id, projectId));
    await enqueueCleanup({ projectIds: [projectId], storagePrefixes: [prefix], reason: "project_deleted" }, tx);
  });
  await storage.deletePrefix(prefix).catch((e) => console.error(`[delete] project ${projectId}: storage delete failed, the worker retries it: ${e instanceof Error ? e.message : e}`));
}

async function assertEditable(projectId: string, userId: string) {
  const project = await getOwnedProject(projectId, userId);
  if (await activeJob(projectId))
    throw new HttpError(409, "An edit is running for this video.");
  // Edits reference clips by position, so the clip set is fixed once the first edit exists.
  if (project.currentVersionId)
    throw new HttpError(
      400,
      "This video is already edited. Start a new video to use different clips.",
    );
  return project;
}

async function assertClipRoom(
  projectId: string,
  userId: string,
  adding: number,
) {
  const plan = await userPlan(userId);
  const [existing] = await db
    .select({ n: count() })
    .from(assets)
    .where(eq(assets.projectId, projectId));
  const already = existing?.n ?? 0;
  if (already + adding > plan.maxClips)
    throw new HttpError(
      400,
      `Your plan allows up to ${plan.maxClips} clips per video.`,
      "limit",
    );
  return already;
}

export const FileSpec = z.object({
  name: z.string().min(1).max(255),
  size: z.number().int().positive(),
  type: z.string().max(100).default("video/mp4"),
});

/** Register files and return one signed upload URL per file (PUT the bytes with the given Content-Type). */
export async function addUploads(
  userId: string,
  projectId: string,
  files: Array<z.infer<typeof FileSpec>>,
) {
  const project = await assertEditable(projectId, userId);
  const already = await assertClipRoom(projectId, userId, files.length);
  const audio = (f: (typeof files)[number]) => AUDIO_EXT.has(path.extname(f.name).toLowerCase());
  // A voiceover is the video's only clip: Archive draws everything around it, so other footage would go unseen.
  if (files.some(audio) && (files.length > 1 || already > 0)) throw new HttpError(400, VOICE_ALONE);
  if (await voiceClip(projectId)) throw new HttpError(400, "This video is made from a voiceover alone. Start a new video to edit clips.");
  const out = [];
  for (const [i, f] of files.entries()) {
    const ext = path.extname(f.name).toLowerCase();
    const voice = audio(f);
    if (!VIDEO_EXT.has(ext) && !f.type.startsWith("video/") && !voice)
      throw new HttpError(400, f.type.startsWith("audio/") ? `${f.name}: a voiceover can be an MP3, M4A, WAV, AAC, OGG or FLAC file.` : `${f.name} is not a video or audio file.`);
    if (f.size > MAX_FILE_BYTES)
      throw new HttpError(400, `${f.name} is larger than 4 GB.`);
    const assetId = newId("a");
    const key = `u/${userId}/p/${project.id}/src/${assetId}${VIDEO_EXT.has(ext) || voice ? ext : ".mp4"}`;
    // Always audio/* or video/*: the voiceover rules read it, and a browser that doesn't know an .mkv sends no type.
    const mime = AUDIO_EXT.get(ext) ?? (f.type.startsWith("video/") ? f.type : "video/mp4");
    await db
      .insert(assets)
      .values({
        id: assetId,
        projectId,
        key,
        name: f.name,
        size: f.size,
        mime,
        position: already + i,
      });
    out.push({
      assetId,
      name: f.name,
      uploadUrl: await storage.presignPut(key, mime, f.size, 3 * 3600),
      contentType: mime,
    });
  }
  return out;
}

/** Add video links (direct file links, Google Drive, Dropbox; YouTube etc. when enabled). Downloaded by the worker. */
export async function addLinks(
  userId: string,
  projectId: string,
  urls: string[],
) {
  const project = await assertEditable(projectId, userId);
  const already = await assertClipRoom(projectId, userId, urls.length);
  if (await voiceClip(projectId)) throw new HttpError(400, VOICE_ALONE);
  const out = [];
  for (const [i, raw] of urls.entries()) {
    let link;
    try {
      link = parseVideoLink(raw);
    } catch (e) {
      throw new HttpError(
        400,
        e instanceof ImportError ? e.message : "Invalid link.",
      );
    }
    if (link.kind === "platform" && !platformImportEnabled()) {
      throw new HttpError(
        400,
        `Links from ${link.host} aren't supported yet — download the video and upload the file, or use a Google Drive, Dropbox or direct video link.`,
        "platform",
      );
    }
    const assetId = newId("a");
    const key = `u/${userId}/p/${project.id}/src/${assetId}.mp4`;
    await db
      .insert(assets)
      .values({
        id: assetId,
        projectId,
        key,
        name: link.name,
        size: 0,
        mime: "video/mp4",
        source: "url",
        sourceUrl: link.url,
        position: already + i,
      });
    out.push({ assetId, name: link.name, kind: link.kind });
  }
  return out;
}

/** Largest reference video ("Edit like this video"): only its first 90 seconds are studied. */
const MAX_REFERENCE_BYTES = 1024 ** 3;
const REFERENCE_FILE = /^ref-[A-Za-z0-9_-]{6,40}\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/;

/**
 * A signed upload URL for the reference video ("Edit like this video"). It is stored next to the clips (so it is
 * removed with them) but is never one of them: only its style is used. Pass the returned key to generate.
 */
export async function addReferenceUpload(userId: string, projectId: string, f: z.infer<typeof FileSpec>) {
  const project = await assertEditable(projectId, userId);
  const ext = path.extname(f.name).toLowerCase();
  if (!VIDEO_EXT.has(ext) && !f.type.startsWith("video/")) throw new HttpError(400, `${f.name} is not a video file.`);
  if (f.size > MAX_REFERENCE_BYTES) throw new HttpError(400, "The reference video is larger than 1 GB. A short clip of the style you like is enough.");
  const key = `u/${userId}/p/${project.id}/src/ref-${newId("r").slice(2)}${VIDEO_EXT.has(ext) ? ext : ".mp4"}`;
  const mime = f.type || "video/mp4";
  return { key, name: f.name, uploadUrl: await storage.presignPut(key, mime, f.size, 3 * 3600), contentType: mime };
}

/** Check a reference from the client: an upload of this project that arrived, or a link we can download. */
async function checkReference(userId: string, projectId: string, ref: NonNullable<z.infer<typeof GenerateInput>["reference"]>): Promise<{ key?: string; url?: string; name: string }> {
  if ("key" in ref) {
    const prefix = `u/${userId}/p/${projectId}/src/`;
    if (!ref.key.startsWith(prefix) || !REFERENCE_FILE.test(ref.key.slice(prefix.length))) throw new HttpError(400, "That reference video doesn't belong to this project.");
    const size = await storage.size(ref.key);
    if (!size) throw new HttpError(400, "The reference video didn't finish uploading. Please try again.");
    return { key: ref.key, name: ref.name?.trim() || "your reference video" };
  }
  let link;
  try {
    link = parseVideoLink(ref.url);
  } catch (e) {
    throw new HttpError(400, e instanceof ImportError ? e.message : "That reference link isn't valid.");
  }
  if (link.kind === "platform" && !platformImportEnabled()) {
    throw new HttpError(400, `Links from ${link.host} aren't supported yet. Save the video and upload the file as your reference, or use a Google Drive, Dropbox or direct video link.`, "platform");
  }
  return { url: link.url, name: ref.name?.trim() || link.name };
}

/** The settings the user chose themselves (or asked for in words): a reference video leaves these alone. */
function referenceLocks(input: z.infer<typeof GenerateInput>, o: EditOptions): ReferenceLocks {
  return {
    vibe: !o.autoVibe,
    length: !o.autoLength,
    aspect: input.aspect !== "auto" || o.aspect !== "9:16",
    captions: !o.captionsAuto || !o.captions.enabled,
    music: o.music !== "auto",
    graphics: o.graphics !== "subtle",
    animation: o.animation !== "medium",
  };
}

/** Confirm uploads arrived. With no ids, checks every pending uploaded file of the project. */
export async function completeUploads(
  userId: string,
  projectId: string,
  assetIds?: string[],
) {
  await getOwnedProject(projectId, userId);
  const rows = await db
    .select()
    .from(assets)
    .where(
      and(
        eq(assets.projectId, projectId),
        eq(assets.source, "upload"),
        eq(assets.status, "pending"),
        ...(assetIds?.length ? [inArray(assets.id, assetIds)] : []),
      ),
    );
  const missing: string[] = [];
  for (const a of rows) {
    const size = await storage.size(a.key);
    if (size === null || size === 0) missing.push(a.name);
    else
      await db
        .update(assets)
        .set({ status: "uploaded", size })
        .where(eq(assets.id, a.id));
  }
  if (missing.length)
    throw new HttpError(
      400,
      `These uploads didn't finish: ${missing.join(", ")}. Please try again.`,
    );
  return { confirmed: rows.length };
}

/* ---------------- generation ---------------- */

export const GenerateInput = z.object({
  /** What the user typed (or said). */
  prompt: z.string().trim().max(1000).optional(),
  /** The picked format's style brief: guides the AI, never shown as the user's words or put on screen. */
  brief: z.string().trim().max(BRIEF_MAX).optional(),
  /** The picked format's name, used as the project title when the user typed nothing. */
  format: z.string().trim().max(40).optional(),
  /** One of the 9 styles (engine/design.ts). Retired looks become none. */
  design: z.enum(["none", ...DESIGNS]).default("none").catch("none"),
  vibe: z.enum([...VIBES, "auto"]).default("auto"),
  length: z
    .union([z.number().int().min(5).max(180), z.literal("auto")])
    .default("auto"),
  animation: z.enum(ANIMATION_LEVELS).default("medium"),
  captions: z
    .object({ enabled: z.boolean(), style: z.enum(CAPTION_STYLE_IDS) })
    .optional(),
  music: z.enum(MUSIC_MODES).default("auto"),
  aspect: z.enum([...ASPECTS, "auto"]).default("auto"),
  graphics: z.enum(GRAPHICS_LEVELS).default("subtle"),
  sfx: z.boolean().default(true),
  /** Stock B-roll over the speaker, 3D emojis on captions, zooms on key words (talking videos). */
  broll: z.boolean().default(true),
  emojis: z.boolean().default(true),
  zooms: z.boolean().default(true),
  variations: z.number().int().min(1).max(10).default(1),
  /** edit = cut raw clips into a new video; enhance = keep the user's finished cut, add captions, zooms, graphics;
   *  shorts = cut several Shorts (each a different moment) out of one long video, one per `variations`. */
  mode: z.enum(["edit", "enhance", "shorts"]).default("edit"),
  /** Captions translated into this language (unset = the language spoken). */
  captionLanguage: z.enum(CAPTION_LANGUAGES).optional(),
  /** The picked template's editing effects (velocity ramps, flashes, shakes, cinema bars, grade). */
  fx: FxSchema.partial().optional(),
  /** The picked template's music feel ("phonk"). */
  musicMood: z.string().trim().max(24).optional(),
  /** "Edit like this video": a reference whose editing style the edit copies (its key from addReferenceUpload, or a link). */
  reference: z
    .union([z.object({ key: z.string().max(400), name: z.string().max(255).optional() }), z.object({ url: z.string().url().max(2000), name: z.string().max(255).optional() })])
    .optional(),
});

/** Shorts per batch: each is one video from the plan's allowance. */
export const MAX_SHORTS = 5;
export type GenerateInput = z.input<typeof GenerateInput>;

/** Turn UI choices + the free-text prompt into engine options. Explicit choices win; the prompt fills in "auto" and toggles. */
function resolveOptions(
  input: z.infer<typeof GenerateInput>,
  plan: Awaited<ReturnType<typeof quota>>["plan"],
): EditOptions {
  const vibe = input.vibe === "auto" ? (input.mode === "shorts" ? "talking" : "hype") : input.vibe;
  let options = EditOptionsSchema.parse({
    vibe,
    // Shorts are cut from speech, so they keep the talking style rather than guessing one from the picture.
    autoVibe: input.vibe === "auto" && input.mode !== "shorts",
    length: input.length === "auto" ? 30 : input.length,
    autoLength: input.length === "auto",
    animation: input.animation,
    captions: input.captions ?? {
      enabled: true,
      style: VIBE_PRESETS[vibe].defaultCaption,
    },
    // Enhancing a finished video keeps its own audio unless music was asked for explicitly.
    music: input.mode === "enhance" && input.music === "auto" ? "original" : input.music,
    keepCut: input.mode === "enhance",
    shorts: input.mode === "shorts",
    fx: { ...NO_FX, ...input.fx },
    musicMood: input.musicMood || undefined,
    captionsAuto: !input.captions,
    graphics: input.graphics,
    sfx: input.mode === "enhance" ? false : input.sfx,
    broll: input.broll,
    emojis: input.emojis,
    zooms: input.zooms,
    aspect: input.aspect === "auto" ? "9:16" : input.aspect,
    note: input.prompt || undefined,
    brief: input.brief || undefined,
    design: input.design,
    resolution: plan.resolution,
    watermark: plan.watermark,
    seed: Math.floor(Math.random() * 1_000_000),
    musicSeed: 1,
  });
  if (input.captionLanguage) options.captions = { ...options.captions, language: input.captionLanguage };
  // A Short is 30-60 seconds: "auto" picks 45.
  if (input.mode === "shorts" && input.length === "auto") options = { ...options, length: 45, autoLength: false };
  if (input.prompt) {
    const parsed = parseInstruction(input.prompt, options);
    if (parsed) {
      const p = { ...parsed.patch };
      if (input.vibe !== "auto") delete p.vibe;
      if (input.length !== "auto") delete p.length;
      if (input.aspect !== "auto") delete p.aspect;
      delete p.seed;
      delete p.musicSeed;
      options = applyPatch(options, p);
      if (p.vibe) options.autoVibe = false;
      if (p.length) options.autoLength = false;
      if (p.vibe && !input.captions)
        options.captions = {
          ...options.captions,
          style: VIBE_PRESETS[p.vibe].defaultCaption,
        };
    }
  }
  return options;
}

function summary(o: EditOptions, variations: number) {
  return [
    o.keepCut ? "Enhance (keeps your cut)" : null,
    o.shorts ? `${variations} Shorts from one video` : null,
    o.autoVibe ? "Auto style" : VIBE_PRESETS[o.vibe].label,
    o.keepCut ? null : o.autoLength ? "auto length" : `${o.length}s`,
    o.aspect,
    o.captions.enabled ? `${o.captions.style} captions` : "no captions",
    o.graphics !== "off" ? `${o.graphics} motion graphics` : null,
    variations > 1 ? `${variations} variations` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Start the first edit. Reserves videos from the quota (refunded automatically if the job fails). */
/** Where an edit request comes from: the KivoEdit app, or the user's own AI over MCP / the agent skill. */
export type EditChannel = "app" | "agent";

async function assertChannel(userId: string, via: EditChannel) {
  if (via === "agent") return;
  const plan = await userPlan(userId);
  if (!plan.appEditor) {
    throw new HttpError(
      403,
      `Your ${plan.name} plan edits through your AI agent (Claude, Codex, Cursor or ChatGPT). Connect it in Connections, or upgrade to Creator to edit right here in KivoEdit.`,
      "app_editor",
    );
  }
}

export async function startGeneration(
  userId: string,
  projectId: string,
  raw: GenerateInput,
  via: EditChannel = "app",
) {
  const input = GenerateInput.parse(raw);
  await assertChannel(userId, via);
  const project = await getOwnedProject(projectId, userId);
  if (input.reference && input.mode === "enhance") throw new HttpError(400, "Edit like a video restyles raw clips, so it can't be combined with Add captions, which keeps your cut. Use AI edit or Long video → Shorts.");
  // A storage request (HEAD on the upload), so it runs before the lock: nothing slow may hold a locked connection.
  const checkedReference = input.reference ? await checkReference(userId, projectId, input.reference) : undefined;
  return withUserLock(userId, async (tx) => {
    if (await activeJob(projectId, tx))
      throw new HttpError(409, "This video is already being edited.");
    const [ready] = await tx
      .select({ n: count() })
      .from(assets)
      .where(
        and(
          eq(assets.projectId, projectId),
          dsql`(${assets.status} = 'uploaded' or (${assets.source} = 'url' and ${assets.status} = 'pending'))`,
        ),
      );
    if (!ready?.n)
      throw new HttpError(400, "Add at least one clip or link first.");

    const q = await quota(userId, tx);
    if (input.mode === "shorts" && input.variations > MAX_SHORTS) {
      throw new HttpError(400, `Up to ${MAX_SHORTS} Shorts at a time.`, "limit");
    }
    if (input.mode !== "shorts" && input.variations > q.plan.maxVariations) {
      throw new HttpError(
        403,
        `Your plan makes up to ${q.plan.maxVariations} variation${q.plan.maxVariations > 1 ? "s" : ""} at once.`,
        "plan",
      );
    }
    if (q.remaining < input.variations) {
      throw new HttpError(
        402,
        q.remaining === 0 && q.trial
          ? `Your trial's ${q.limit === 1 ? "video is" : `${q.limit} videos are`} made. ${q.plan.name} starts ${q.renewsAt ? `on ${q.renewsAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}` : "when the trial ends"} with ${q.plan.videos} videos a month, or upgrade now to keep editing.`
          : q.remaining === 0
            ? `You've used all ${q.limit} videos on the ${q.plan.name} plan${q.plan.period === "month" ? " this month" : ""}. Upgrade to keep editing.`
            : `You have ${q.remaining} video${q.remaining > 1 ? "s" : ""} left — pick fewer variations or upgrade.`,
        "quota",
      );
    }

    const options = resolveOptions(input, q.plan);
    // A voiceover alone is made in Archive (no one on screen); any other style would have nothing to show.
    if ((await voiceClip(projectId, tx)) && (input.mode !== "edit" || options.design !== "archive"))
      throw new HttpError(400, "A voiceover alone is made as an AI edit in Archive, the style with no one on screen.");
    const reference = checkedReference ? { ...checkedReference, locks: referenceLocks(input, options) } : undefined;
    const jobId = await enqueueJob(
      {
        projectId,
        userId,
        type: "generate",
        payload: {
          options,
          variations: input.variations,
          charged: input.variations,
          ...(reference ? { reference } : {}),
        },
        priority: q.plan.priority,
      },
      tx,
    );
    await charge(userId, projectId, jobId, input.variations, "generate", tx);
    const s = summary(options, input.variations) + (reference ? ` · edited like ${reference.name}` : "");
    await tx
      .insert(messages)
      .values({
        id: newId("m"),
        projectId,
        role: "user",
        text: input.prompt ? `${input.prompt}\n(${s})` : s,
        jobId,
      });
    const title =
      project.title === "Untitled video"
        ? (input.prompt?.slice(0, 60) ?? input.format ?? project.title)
        : project.title;
    await tx
      .update(projects)
      .set({
        status: "queued",
        options,
        title,
        error: null,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId));
    return { jobId, options };
  });
}

/* ---------------- revisions ---------------- */

export const FIXES = [
  "shorter",
  "longer",
  "more_animation",
  "less_animation",
  "new_music",
  "captions_on",
  "captions_off",
  "regenerate",
] as const;
const FIX_LABELS: Record<Fix, string> = {
  shorter: "Make it shorter",
  longer: "Make it longer",
  more_animation: "More animation",
  less_animation: "Less animation",
  new_music: "Change the music",
  captions_on: "Turn captions on",
  captions_off: "Turn captions off",
  regenerate: "Try a different take",
};

/**
 * Direct setting changes that need the edit planned again (the editor's Style tab, an agent's kivoedit_restyle): the
 * designed look, the style, the length, the motion graphics, the caption style or language, the music, the colour grade
 * and the template effects. A new look brings its own captions
 * (engine/plan-revise.ts: withLook). Formats and caption or music switches that keep the cut are hand edits instead.
 */
/** An agent's restyle settings (engine/plan-revise.ts, which KivoEdit's own AI editor uses too). */
export { settingsPatch, SettingsInput };

export const ReviseInput = z
  .object({
    instruction: z.string().trim().min(2).max(500).optional(),
    fix: z.enum(FIXES).optional(),
    aspect: z.enum(ASPECTS).optional(),
    /** Settings to change, then plan the edit again (an agent's kivoedit_restyle). */
    settings: SettingsInput.optional(),
    versionId: z.string().optional(),
    /** Hand edit from the timeline editor (or an agent's timeline ops): rendered as arranged, free. */
    edit: ManualEditSchema.optional(),
    /** With `instruction`: change only these shots of the version (numbered from 1 as the timeline shows them). */
    part: PartSchema.optional(),
  })
  .refine(
    (b) => b.instruction || b.fix || b.aspect || b.settings || (b.edit && Object.keys(b.edit).length > 0),
    "Tell KivoEdit what to change.",
  )
  .refine((b) => !b.part || (b.instruction && !b.fix && !b.aspect && !b.settings && !b.edit), "Say in words what should change in that part.");

/** Short description of a hand edit for the chat ("Trimmed 2 shots · Captions: Neon"). */
export function describeEdit(edit: ManualEdit): string {
  if (edit.summary?.trim()) return edit.summary.trim().slice(0, 200);
  const parts: string[] = [];
  if (edit.shots) parts.push("Timeline changes");
  if (edit.graphics) parts.push("Text changes");
  if (edit.captions) parts.push("Caption settings");
  if (edit.captionEdits?.length) parts.push(`${edit.captionEdits.length} caption fix${edit.captionEdits.length === 1 ? "" : "es"}`);
  if (edit.music || edit.originalAudioVolume !== undefined || edit.sfx !== undefined) parts.push("Audio changes");
  if (edit.finish) parts.push("Finishing touches");
  if (edit.aspect) parts.push(`Format ${edit.aspect}`);
  return parts.join(" · ") || "Edit";
}

/**
 * Timeline (hand) edits a Free account may render per 24 hours: FREE_HAND_EDITS_PER_DAY when it is a positive number,
 * otherwise null, no limit (the default: hand edits use no AI). Each one is still a full render, hence the option.
 */
export const freeHandEditsPerDay = (): number | null => {
  const n = Math.floor(Number(process.env.FREE_HAND_EDITS_PER_DAY));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Change an edit from the chat, a quick-fix button or the format picker. Each video includes free revisions by plan. */
export async function startRevision(
  userId: string,
  projectId: string,
  raw: z.input<typeof ReviseInput>,
  via: EditChannel = "app",
) {
  const body = ReviseInput.parse(raw);
  await assertChannel(userId, via);
  return withUserLock(userId, async (tx) => {
    const project = await getOwnedProject(projectId, userId, tx);
    if (await activeJob(projectId, tx))
      throw new HttpError(409, "KivoEdit is still working on the last change.");
    const baseId = body.versionId ?? project.currentVersionId;
    if (!baseId)
      throw new HttpError(
        400,
        "Make the first edit before asking for changes.",
      );
    if (await sourcesPurged(projectId, tx)) {
      throw new HttpError(
        410,
        `This video's original clips were deleted after ${rawRetentionDays()} days without edits, to protect your privacy. Download it, or start a new video to edit again.`,
        "expired",
      );
    }
    const [base] = await tx
      .select({ id: versions.id, duration: versions.duration, shots: dsql<number>`jsonb_array_length(${versions.edl}->'shots')` })
      .from(versions)
      .where(and(eq(versions.id, baseId), eq(versions.projectId, projectId)));
    if (!base) throw new HttpError(404, "Version not found.");
    if (body.part && body.part.to > Number(base.shots)) {
      throw new HttpError(400, `This version has ${base.shots} shots, so ${partLabel(body.part)} isn't there. Select the part again.`, "part");
    }

    const q = await quota(userId, tx);
    // A request in words is made by KivoEdit's AI (about $0.07 of Claude): the plan includes chatChanges of them in its
    // window (lib/plans.ts). Past it they wait for the window to start again; quick fixes, settings and timeline edits
    // still work. (402, like the video quota: it isn't a busy server, so nothing should send it again.)
    if (body.instruction && q.chat.remaining < 1) {
      throw new HttpError(402, chatUsedNote({ plan: q.plan, trial: q.trial, limit: q.chat.limit, resets: q.resets }, { via }), "chat_limit");
    }
    // Hand edits in the timeline cost nothing (no AI); AI changes and quick fixes use the plan's free changes.
    const manual = Boolean(body.edit) && !body.instruction && !body.fix && !body.aspect && !body.settings;
    if (manual && body.edit!.shots) {
      // Every plan: a hand edit can't make the video longer than 180 s (the worker checks the result again).
      const cap = handEditMaxSeconds(base.duration);
      const seconds = timelineSeconds(body.edit!.shots);
      if (seconds > cap + 0.5) {
        throw new HttpError(400, `The timeline is ${Math.round(seconds)} s long. Videos can be up to ${cap} s: trim or remove some shots.`, "too_long");
      }
    }
    const allowance = manual && q.plan.id === "free" ? freeHandEditsPerDay() : null;
    if (allowance !== null) {
      // A cap on Free hand edits, when FREE_HAND_EDITS_PER_DAY sets one (paid plans: never).
      const [row] = await tx
        .select({ n: count() })
        .from(jobs)
        .where(and(eq(jobs.userId, userId), eq(jobs.type, "revise"), gte(jobs.createdAt, new Date(Date.now() - 86_400_000)), ne(jobs.status, "failed"), dsql`${jobs.payload} ? 'edit'`));
      if ((row?.n ?? 0) >= allowance) {
        throw new HttpError(
          429,
          `The Free plan includes ${allowance} timeline edits a day, and you've used them. They come back over the next 24 hours, or upgrade for unlimited edits.`,
          "limit",
        );
      }
    }
    const free = manual || project.revisionsUsed < q.plan.revisionsPerVideo;
    if (!free && q.remaining < 1) {
      throw new HttpError(
        402,
        `You've used the ${q.plan.revisionsPerVideo} free changes for this video and have no videos left. Upgrade to keep editing.`,
        "quota",
      );
    }
    // Only the settings given: a key left empty must not clear the current look, style or caption language.
    const settings = body.settings ? settingsPatch(body.settings) : undefined;
    const patch = body.aspect || settings ? { ...settings, ...(body.aspect ? { aspect: body.aspect } : {}) } : undefined;
    const text = manual
      ? `✎ ${describeEdit(body.edit!)}`
      : body.part && body.instruction
        ? partRequest(body.part, body.instruction)
        : (body.instruction ??
          (body.fix ? FIX_LABELS[body.fix] : body.settings ? settingsLabel(patch!) : `Switch to ${body.aspect}`));
    const userMessageId = newId("m");
    const charged = free ? 0 : 1;
    const jobId = await enqueueJob(
      {
        projectId,
        userId,
        type: "revise",
        payload: {
          baseVersionId: baseId,
          instruction: body.instruction,
          fix: body.fix,
          patch,
          edit: manual ? { ...body.edit!, summary: describeEdit(body.edit!) } : undefined,
          part: body.part,
          charged,
          userMessageId,
        },
        // Changes jump ahead of first edits on paid plans; every Free job waits at the lowest priority.
        priority: q.plan.id === "free" ? 0 : q.plan.priority + 1,
      },
      tx,
    );
    await charge(userId, projectId, jobId, charged, "revision", tx);
    await tx
      .insert(messages)
      .values({ id: userMessageId, projectId, role: "user", text, jobId });
    await tx
      .update(projects)
      .set({ status: "queued", updatedAt: new Date() })
      .where(eq(projects.id, projectId));
    return { jobId, charged };
  });
}
