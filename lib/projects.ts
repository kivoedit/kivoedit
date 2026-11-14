import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, type Exec } from "@/db";
import { assets, jobs, messages, projects, versions, type Job } from "@/db/schema";
import { shotDuration, type EDL } from "@/engine/types";
import { HttpError } from "./api";
import { storage } from "./storage";

export async function getOwnedProject(id: string, userId: string) {
  const [p] = await db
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
    .where(and(eq(jobs.projectId, projectId), inArray(jobs.status, ["queued", "running"])))
    .orderBy(desc(jobs.createdAt))
    .limit(1);
  return j ?? null;
}

/** Compact timeline for the editor UI: shot blocks, transitions and motion graphics. */
function timelineOf(edl: EDL) {
  return {
    duration: edl.duration,
    shots: edl.shots.map((s) => ({ d: Math.round(shotDuration(s) * 100) / 100, clip: s.assetId, effect: s.effect, transition: s.transitionIn, speech: s.keepAudio })),
    graphics: (edl.graphics ?? []).map((g) => ({ type: g.type, start: g.start, end: g.end, text: g.text || g.value || "" })),
    music: edl.music?.trackId ?? null,
  };
}

const publicJob = (j: Job | null) =>
  j && { id: j.id, type: j.type, status: j.status, stage: j.stage, message: j.message, progress: j.progress, error: j.error, createdAt: j.createdAt };

/** Everything the editor page needs, with short-lived signed URLs for media. */
export async function projectDetail(id: string, userId: string) {
  const p = await getOwnedProject(id, userId);
  const [assetRows, versionRows, messageRows, lastJobs] = await Promise.all([
    db.select().from(assets).where(eq(assets.projectId, id)).orderBy(asc(assets.position)),
    db.select().from(versions).where(eq(versions.projectId, id)).orderBy(desc(versions.number)),
    db.select().from(messages).where(eq(messages.projectId, id)).orderBy(asc(messages.createdAt)),
    db.select().from(jobs).where(eq(jobs.projectId, id)).orderBy(desc(jobs.createdAt)).limit(1),
  ]);
  const job = lastJobs[0] ?? null;

  const versionsOut = await Promise.all(
    versionRows.map(async (v) => ({
      id: v.id,
      number: v.number,
      kind: v.kind,
      instruction: v.instruction,
      duration: v.duration,
      planner: v.planner,
      options: v.options,
      createdAt: v.createdAt,
      timeline: timelineOf(v.edl as EDL),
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
