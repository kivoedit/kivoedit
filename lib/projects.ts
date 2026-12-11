import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import { db, type Exec } from "@/db";
import { assets, jobs, messages, projects, versions, type Job } from "@/db/schema";
import { lookSays } from "@/engine/design";
import { ShotSchema, shotDuration, type EDL, type EditOptions, type Shot } from "@/engine/types";
import { HttpError } from "./api";
import { BACKGROUND_JOBS } from "./jobs";
import { withoutServerPaths } from "./preview";
import { storage } from "./storage";

/** The quality report in the shape the editor and MCP clients show. */
function qualityOf(edl: EDL) {
  const qc = edl.qc;
  if (!qc) return null;
  return { status: qc.status, fits: qc.fits, lufs: qc.measured.lufs, checks: qc.checks.map((c) => ({ id: c.id, label: c.label, status: c.status, detail: c.detail })) };
}

/** A user's projects, newest first, with what a card shows: thumbnail, state, and the length and shape of the current version. */
export async function projectCards(userId: string, limit: number) {
  const rows = await db
    .select({ p: projects, duration: versions.duration, options: versions.options })
    .from(projects)
    .leftJoin(versions, eq(versions.id, projects.currentVersionId))
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt))
    .limit(limit);
  return Promise.all(
    rows.map(async ({ p, duration, options }) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      thumbUrl: p.thumbKey ? await storage.presignGet(p.thumbKey, { expiresSec: 6 * 3600 }) : null,
      duration: duration ?? null,
      aspect: (options as { aspect?: string } | null)?.aspect ?? null,
    })),
  );
}

/** Pass `exec` (the transaction) when calling inside withUserLock. */
export async function getOwnedProject(id: string, userId: string, exec: Exec = db) {
  const [p] = await exec
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)));
  if (!p) throw new HttpError(404, "Project not found.");
  return p;
}

export async function activeJob(projectId: string, exec: Exec = db): Promise<Job | null> {
  const [j] = await exec
    .select()
    .from(jobs)
    // Background work (preview copies) never holds up a change.
    .where(and(eq(jobs.projectId, projectId), inArray(jobs.status, ["queued", "running"]), notInArray(jobs.type, BACKGROUND_JOBS)))
    .orderBy(desc(jobs.createdAt))
    .limit(1);
  return j ?? null;
}

/** Compact timeline for the editor UI: shot blocks (with real thumbnails), transitions and motion graphics. */
async function timelineOf(edl: EDL) {
  return {
    duration: edl.duration,
    shots: edl.shots.map((s) => ({ d: Math.round(shotDuration(s) * 100) / 100, clip: s.assetId, effect: s.effect, transition: s.transitionIn, speech: s.keepAudio })),
    graphics: (edl.graphics ?? []).map((g) => ({ type: g.type, start: g.start, end: g.end, text: g.text || g.value || "" })),
    music: edl.music?.trackId ?? null,
    captions: { enabled: edl.captions.enabled, style: edl.captions.style },
    strip: edl.strip ? { url: await storage.presignGet(edl.strip.key, { expiresSec: 6 * 3600 }), count: edl.strip.count, w: edl.strip.w, h: edl.strip.h } : null,
  };
}

/**
 * Everything the timeline editor needs to change one version by hand: exact shots, text, caption settings,
 * the caption words (with where each was spoken, so corrections stick) and the source clips.
 */
export async function editableTimeline(versionId: string, userId: string) {
  const [row] = await db
    .select({ edl: versions.edl, options: versions.options, userId: projects.userId, projectId: versions.projectId })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(eq(versions.id, versionId));
  if (!row || row.userId !== userId) throw new HttpError(404, "Version not found.");
  const edl = row.edl as EDL;
  const assetRows = await db.select({ name: assets.name, position: assets.position, status: assets.status }).from(assets).where(eq(assets.projectId, row.projectId)).orderBy(asc(assets.position));
  // Engine ids follow upload order (a1, a2, …); older versions don't store their sources, so names come from the uploads.
  const names = assetRows.filter((a) => a.status === "uploaded").map((a) => a.name);
  return {
    versionId,
    duration: edl.duration,
    width: edl.width,
    height: edl.height,
    // Every field a shot has (speed ramps and the Character intro included), so a hand edit sends back exactly what it
    // didn't change. Anything else on a stored shot is dropped.
    shots: edl.shots.map((s): Shot => {
      const r = ShotSchema.safeParse(s);
      return r.success ? r.data : s;
    }),
    graphics: (edl.graphics ?? []).map((g) => ({ type: g.type, start: g.start, end: g.end, text: g.text ?? "", value: g.value, items: g.items })),
    captions: { enabled: edl.captions.enabled, style: edl.captions.style, position: edl.captions.position ?? "bottom", size: edl.captions.size ?? 1 },
    words: (edl.words ?? []).map((w) => ({ start: w.start, end: w.end, text: w.text, assetId: w.assetId, src: w.src })),
    music: edl.music ? { trackId: edl.music.trackId, volume: edl.music.volume } : null,
    originalAudioVolume: edl.originalAudioVolume,
    sfx: edl.sfx !== false,
    finish: { broll: edl.finish?.broll ?? true, emojis: edl.finish?.emojis ?? true, zooms: edl.finish?.zooms ?? true, brollCount: edl.broll?.length ?? 0, emojiCount: edl.emojis?.length ?? 0, zoomCount: edl.zooms?.length ?? 0, credits: [...new Set((edl.broll ?? []).map((b) => b.credit).filter((c): c is string => Boolean(c)))] },
    sources: edl.sources ?? names.map((name, i) => ({ id: `a${i + 1}`, name, duration: 0, width: 0, height: 0, hasAudio: true })),
    strip: edl.strip ? { url: await storage.presignGet(edl.strip.key, { expiresSec: 6 * 3600 }), count: edl.strip.count, w: edl.strip.w, h: edl.strip.h } : null,
    transcriptAvailable: Boolean(edl.words?.length),
    /** The look shows every word itself (Headline), so the captions aren't drawn while it's on. */
    lookShowsWords: lookSays(edl),
    /** How the render places graphics on this video (engine/derive.ts: sanitizeGraphics). */
    graphicRules: { talking: Boolean(edl.talking), dense: ((row.options as EditOptions | null)?.design ?? "none") !== "none" && (row.options as EditOptions | null)?.graphics !== "off" },
  };
}

export type EditableTimeline = Awaited<ReturnType<typeof editableTimeline>>;

const plannedOf = (p: { edl: EDL; options: unknown }) => ({ edl: withoutServerPaths(p.edl), options: p.options });

const publicJob = (j: Job | null) =>
  j && {
    id: j.id,
    type: j.type,
    status: j.status,
    stage: j.stage,
    message: j.message,
    progress: j.progress,
    error: j.error,
    createdAt: j.createdAt,
    /** The change as planned, while it renders: the editor plays it live (null once the job is over). */
    planned: (j.status === "queued" || j.status === "running") && j.preview ? plannedOf(j.preview as { edl: EDL; options: unknown }) : null,
  };

/** Everything the editor page needs, with short-lived signed URLs for media. */
export async function projectDetail(id: string, userId: string) {
  const p = await getOwnedProject(id, userId);
  const [assetRows, versionRows, messageRows, lastJobs] = await Promise.all([
    db.select().from(assets).where(eq(assets.projectId, id)).orderBy(asc(assets.position)),
    db.select().from(versions).where(eq(versions.projectId, id)).orderBy(desc(versions.number)),
    db.select().from(messages).where(eq(messages.projectId, id)).orderBy(asc(messages.createdAt)),
    db.select().from(jobs).where(and(eq(jobs.projectId, id), notInArray(jobs.type, BACKGROUND_JOBS))).orderBy(desc(jobs.createdAt)).limit(1),
  ]);
  const job = lastJobs[0] ?? null;

  const versionsOut = await Promise.all(
    versionRows.map(async (v) => ({
      id: v.id,
      number: v.number,
      kind: v.kind,
      /** The planner's name for this cut (each Short of a batch has its own). */
      title: (v.edl as EDL).title ?? null,
      instruction: v.instruction,
      duration: v.duration,
      planner: v.planner,
      options: v.options,
      createdAt: v.createdAt,
      timeline: await timelineOf(v.edl as EDL),
      /** What the quality check found in this render (null for versions made before the check existed). */
      quality: qualityOf(v.edl as EDL),
      videoUrl: await storage.presignGet(v.outputKey, { expiresSec: 6 * 3600 }),
      thumbUrl: v.thumbKey ? await storage.presignGet(v.thumbKey, { expiresSec: 6 * 3600 }) : null,
      downloadUrl: `/api/versions/${v.id}/download`,
    })),
  );

  return {
    id: p.id,
    title: p.title,
    status: p.status,
    options: p.options,
    error: p.error,
    currentVersionId: p.currentVersionId,
    revisionsUsed: p.revisionsUsed,
    createdAt: p.createdAt,
    assets: assetRows.map((a) => ({ id: a.id, name: a.name, size: a.size, status: a.status, source: a.source, error: a.error })),
    versions: versionsOut,
    messages: messageRows.map((m) => ({ id: m.id, role: m.role, text: m.text, versionId: m.versionId, createdAt: m.createdAt })),
    job: publicJob(job),
  };
}

export type ProjectDetail = Awaited<ReturnType<typeof projectDetail>>;
