import { and, desc, eq, gt, gte, inArray, isNotNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { buddyFor } from "@/components/brand/buddy-art";
import { db } from "@/db";
import { jobs, projects, versions } from "@/db/schema";
import type { JobProfile, JobStep } from "@/engine/steps";
import type { EditOptions } from "@/engine/types";
import { learn, rangeOf, secondsLeft, typicalTotal, type Estimate, type JobKind, type Learned, type LiveJob, type PastJob } from "./eta";
import { HttpError } from "./http-error";
import { BACKGROUND_JOBS, type GeneratePayload, type RevisePayload } from "./jobs";
import { mascotOf, phasesOf, type JobStatus } from "./job-status";

/**
 * GET /api/jobs/:id's answer: a job's phases, time left and who's on screen (lib/job-status.ts), cheap enough to ask
 * every second and a half. The estimates learn from the last finished jobs (lib/eta.ts), read once a minute.
 */

/** A job's kind for the estimates, worked out in SQL so history reads no payloads. */
const kindSql = sql<JobKind>`case when ${jobs.type} = 'generate' then 'generate' when ${jobs.payload} ? 'edit' then 'edit' when ${jobs.payload} ? 'instruction' then 'chat' else 'patch' end`;

const HISTORY = 200;
const HISTORY_TTL_MS = 60_000;
let history: { at: number; learned: Learned } | null = null;

async function learned(): Promise<Learned> {
  if (history && Date.now() - history.at < HISTORY_TTL_MS) return history.learned;
  const rows = await db
    .select({
      kind: kindSql,
      steps: jobs.steps,
      inputSeconds: jobs.inputSeconds,
      outputSeconds: jobs.outputSeconds,
      look: sql<string | null>`${jobs.profile}->>'look'`,
      startedAt: jobs.startedAt,
      finishedAt: jobs.finishedAt,
    })
    .from(jobs)
    .where(and(eq(jobs.status, "done"), isNotNull(jobs.steps), notInArray(jobs.type, BACKGROUND_JOBS)))
    .orderBy(desc(jobs.createdAt))
    .limit(HISTORY);
  const past: PastJob[] = rows.map((r) => ({
    kind: r.kind,
    steps: r.steps ?? [],
    inputSeconds: r.inputSeconds,
    outputSeconds: r.outputSeconds,
    look: r.look,
    took: r.startedAt && r.finishedAt ? r.finishedAt.getTime() - r.startedAt.getTime() : null,
  }));
  history = { at: Date.now(), learned: learn(past) };
  return history.learned;
}

/** The look a job will draw, before its plan says (the options it was asked for, or the project's). */
function lookOf(profile: JobProfile | null, options: Partial<EditOptions> | null | undefined): string | null {
  if (profile) return profile.look;
  const d = options?.design;
  return d && d !== "none" ? d : null;
}

const optionsOf = (payload: unknown): Partial<EditOptions> | null => (payload as GeneratePayload | null)?.options ?? null;

/** Seconds a job ahead in the queue still needs (another person's: only this figure is used). */
async function aheadSeconds(L: Learned, a: { id: string; type: string; kind: JobKind; status: string; steps: JobStep[] | null; inputSeconds: number | null; outputSeconds: number | null; profile: JobProfile | null; payload: unknown; startedAt: Date | null }, now: number) {
  // Preview copies keep no steps: they take about half a minute.
  if (BACKGROUND_JOBS.includes(a.type)) return { s: a.status === "running" ? 30 : 0, sure: false };
  const options = optionsOf(a.payload);
  const look = lookOf(a.profile, options);
  if (a.status === "queued") return typicalTotal(L, a.kind, Boolean(look));
  return secondsLeft(
    L,
    {
      kind: a.kind,
      status: "running",
      steps: a.steps ?? [],
      inputSeconds: a.inputSeconds,
      outputSeconds: a.outputSeconds ?? options?.length ?? null,
      look,
      cutfx: a.profile?.cutfx ?? false,
      intro: a.profile?.intro ?? false,
      takes: a.type === "generate" ? Math.max(1, (a.payload as GeneratePayload).variations ?? 1) : 1,
      reference: a.type === "generate" && Boolean((a.payload as GeneratePayload).reference),
    },
    now,
    a.startedAt?.getTime() ?? null,
  );
}

/** Jobs whose watched time was written lately (this process): at most one write per job every 20 s. */
const watched = new Map<string, number>();
const WATCH_WRITE_MS = 20_000;

/** Someone has the editor open on this job: noted, so the worker doesn't email them that it's ready. */
async function noteWatched(jobId: string): Promise<void> {
  const now = Date.now();
  if (now - (watched.get(jobId) ?? 0) < WATCH_WRITE_MS) return;
  watched.set(jobId, now);
  if (watched.size > 500) for (const [k, t] of watched) if (now - t > 10 * 60_000) watched.delete(k);
  await db.update(jobs).set({ watchedAt: new Date(now) }).where(eq(jobs.id, jobId));
}

/** `watch`: asked by the editor, so someone is looking (an AI agent's polling doesn't count: it isn't the person). */
export async function jobStatusFor(jobId: string, userId: string, { watch = true }: { watch?: boolean } = {}): Promise<JobStatus> {
  const [j] = await db
    .select({
      id: jobs.id,
      projectId: jobs.projectId,
      type: jobs.type,
      kind: kindSql,
      status: jobs.status,
      priority: jobs.priority,
      payload: jobs.payload,
      progress: jobs.progress,
      steps: jobs.steps,
      inputSeconds: jobs.inputSeconds,
      outputSeconds: jobs.outputSeconds,
      profile: jobs.profile,
      startedAt: jobs.startedAt,
      createdAt: jobs.createdAt,
      stopRequestedAt: jobs.stopRequestedAt,
      plannedShots: sql<number | null>`jsonb_array_length(${jobs.preview}->'edl'->'shots')`,
      plannedSeconds: sql<number | null>`(${jobs.preview}->'edl'->>'duration')::real`,
    })
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.userId, userId)));
  if (!j || BACKGROUND_JOBS.includes(j.type)) throw new HttpError(404, "Job not found.");
  const now = Date.now();
  const status = j.status as JobStatus["status"];
  const stopped = status === "failed" && j.stopRequestedAt !== null;
  const steps = j.steps ?? [];
  const take = steps.reduce((m, s) => Math.max(m, s.take ?? 0), 0);
  const gen = j.type === "generate" ? (j.payload as GeneratePayload) : null;
  const rev = j.type === "generate" ? null : (j.payload as RevisePayload);

  const [project] = await db.select({ options: projects.options, error: projects.error }).from(projects).where(eq(projects.id, j.projectId));
  const options: Partial<EditOptions> | null = gen?.options ?? (project?.options as Partial<EditOptions> | null) ?? null;
  const look = lookOf(j.profile, { ...options, ...(rev?.patch?.design ? { design: rev.patch.design } : {}) } as Partial<EditOptions>);
  const planned = j.plannedShots !== null && j.plannedSeconds !== null ? { shots: j.plannedShots, seconds: j.plannedSeconds } : null;

  const phases = phasesOf(steps, {
    kind: j.kind,
    status,
    take,
    look: Boolean(look) || Boolean(j.profile?.cutfx) || Boolean(j.profile?.intro),
    graphics: j.profile ? j.profile.graphics > 0 : options?.graphics !== "off",
    reference: Boolean(gen?.reference),
    planned,
  });

  let eta: JobStatus["eta"] = null;
  let ahead = 0;
  if (status === "queued" || status === "running") {
    if (watch) await noteWatched(j.id).catch(() => undefined);
    const L = await learned();
    // Guesses until the job's own facts arrive: a change uses the footage of the project's last job and the length
    // of the version it changes.
    let inputSeconds = j.inputSeconds;
    let outputSeconds = j.outputSeconds;
    if (inputSeconds === null && rev) {
      const [prev] = await db
        .select({ s: jobs.inputSeconds })
        .from(jobs)
        .where(and(eq(jobs.projectId, j.projectId), isNotNull(jobs.inputSeconds)))
        .orderBy(desc(jobs.createdAt))
        .limit(1);
      inputSeconds = prev?.s ?? null;
    }
    if (outputSeconds === null && rev?.baseVersionId) {
      const [base] = await db.select({ d: versions.duration }).from(versions).where(eq(versions.id, rev.baseVersionId));
      outputSeconds = base?.d ?? null;
    }
    outputSeconds ??= options?.length ?? null;
    const own = secondsLeft(
      L,
      {
        kind: j.kind,
        status,
        steps,
        inputSeconds,
        outputSeconds,
        look,
        cutfx: j.profile?.cutfx ?? Boolean(options?.fx?.outline || options?.fx?.clones),
        intro: j.profile?.intro ?? Boolean(options?.fx?.intro),
        takes: Math.max(1, gen?.variations ?? 1),
        reference: Boolean(gen?.reference),
      },
      now,
      j.startedAt?.getTime() ?? null,
    );
    let total = own;
    if (status === "queued") {
      // One worker: everything running and everything queued before this job goes first.
      const before = await db
        .select({
          id: jobs.id,
          type: jobs.type,
          kind: kindSql,
          status: jobs.status,
          steps: jobs.steps,
          inputSeconds: jobs.inputSeconds,
          outputSeconds: jobs.outputSeconds,
          profile: jobs.profile,
          payload: jobs.payload,
          startedAt: jobs.startedAt,
        })
        .from(jobs)
        .where(
          and(
            ne(jobs.id, j.id),
            inArray(jobs.status, ["queued", "running"]),
            or(eq(jobs.status, "running"), gt(jobs.priority, j.priority), and(eq(jobs.priority, j.priority), lt(jobs.createdAt, j.createdAt))),
          ),
        );
      const waits = await Promise.all(before.map((a) => aheadSeconds(L, a, now)));
      ahead = before.filter((a) => !(BACKGROUND_JOBS.includes(a.type) && a.status === "queued")).length;
      total = { s: own.s + waits.reduce((x, w) => x + w.s, 0), sure: own.sure && waits.every((w) => w.sure) };
    }
    eta = rangeOf(total);
  }

  return {
    id: j.id,
    kind: j.kind,
    status,
    progress: status === "done" ? 1 : j.progress,
    phases,
    eta,
    ahead,
    take,
    takes: Math.max(1, gen?.variations ?? 1),
    shorts: Boolean(gen?.options.shorts),
    planned: planned !== null,
    mascot: stopped ? { character: "kivo", mood: "idle" } : mascotOf(status, phases, buddyFor(look)),
    error: status === "failed" ? (project?.error ?? "Something went wrong while editing.") : null,
    stopped,
    now,
  };
}

/** What a new edit would take, asked before it exists (the composer's "takes about 3–5 min"). */
export interface NewEdit {
  /** All the footage, seconds (null: links, or lengths not read yet). */
  inputSeconds: number | null;
  /** The finished video, seconds (null: the AI decides). */
  outputSeconds: number | null;
  look: string | null;
  cutfx: boolean;
  intro: boolean;
  takes: number;
  reference: boolean;
  /** The queue priority it would get (its owner's plan). */
  priority: number;
}

/**
 * The edit's own time, and the wait for the edits ahead of it: one worker, so what's running goes first, then what's
 * queued at its priority or above (it joins the back of its priority). Learned from the same history as the status
 * screen.
 */
export async function estimateNew({ priority, ...e }: NewEdit): Promise<{ eta: Estimate; wait: Estimate | null; ahead: number }> {
  const L = await learned();
  const now = Date.now();
  const own = secondsLeft(L, { kind: "generate", status: "queued", steps: [], ...e }, now, null);
  const before = await db
    .select({
      id: jobs.id,
      type: jobs.type,
      kind: kindSql,
      status: jobs.status,
      steps: jobs.steps,
      inputSeconds: jobs.inputSeconds,
      outputSeconds: jobs.outputSeconds,
      profile: jobs.profile,
      payload: jobs.payload,
      startedAt: jobs.startedAt,
    })
    .from(jobs)
    .where(or(eq(jobs.status, "running"), and(eq(jobs.status, "queued"), gte(jobs.priority, priority))));
  const waits = await Promise.all(before.map((a) => aheadSeconds(L, a, now)));
  const ahead = before.filter((a) => !BACKGROUND_JOBS.includes(a.type)).length;
  const w = waits.reduce((x, y) => x + y.s, 0);
  return { eta: rangeOf(own), wait: ahead > 0 && w > 0 ? rangeOf({ s: w, sure: waits.every((x) => x.sure) }) : null, ahead };
}
