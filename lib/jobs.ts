import { eq } from "drizzle-orm";
import { db, sql, type Exec } from "@/db";
import { jobs, type Job } from "@/db/schema";
import type { Part } from "@/engine/part";
import type { ReferenceLocks } from "@/engine/reference";
import type { OptionsPatch } from "@/engine/plan-revise";
import type { EditOptions, ManualEdit } from "@/engine/types";
import { newId } from "./id";

/**
 * Job queue on Postgres (no Redis needed). Workers claim jobs with FOR UPDATE SKIP LOCKED,
 * so several worker processes/servers can run safely against the same database.
 */
export interface GeneratePayload {
  options: EditOptions;
  variations: number;
  /** Videos reserved from the quota for this job (refunded on failure). */
  charged: number;
  /**
   * "Edit like this video": the user's reference (an upload's storage key or a link), studied before the edit and
   * never cut into it. locks = settings the user chose themselves, which the reference leaves alone.
   */
  reference?: { key?: string; url?: string; name: string; locks: ReferenceLocks };
}

export type Fix = "shorter" | "longer" | "more_animation" | "less_animation" | "new_music" | "captions_on" | "captions_off" | "regenerate";

export interface RevisePayload {
  baseVersionId: string;
  instruction?: string;
  fix?: Fix;
  /** Direct option changes: the format picker, or an agent's kivoedit_restyle (look, style, length, captions, music). */
  patch?: OptionsPatch;
  /** A hand edit from the timeline editor or an agent's timeline ops (rendered as arranged, no AI). */
  edit?: ManualEdit;
  /** Change only these shots of the base version (with `instruction`); everything else stays exactly as it is. */
  part?: Part;
  charged: number;
  userMessageId?: string;
}

/**
 * Preview copies of the project's clips for the editor (worker/proxies.ts). Queued after the first edit at the lowest
 * priority: a change anyone asks for runs first. Never shown as "editing" and never blocks a change (BACKGROUND_JOBS).
 */
export interface ProxyPayload {
  reason: "first-edit" | "missing";
}

/** Job types that run quietly in the background: the editor doesn't wait for them and changes can start meanwhile. */
export const BACKGROUND_JOBS = ["proxy"];

/** Lowest priority: background work waits until no one is waiting for an edit. */
export const BACKGROUND_PRIORITY = -10;

export async function enqueueJob(
  input: { projectId: string; userId: string; type: "generate" | "revise" | "proxy"; payload: GeneratePayload | RevisePayload | ProxyPayload; priority: number },
  exec: Exec = db,
) {
  const id = newId("j");
  await exec.insert(jobs).values({ id, ...input, status: "queued", message: "Waiting for a free editor" });
  return id;
}

export async function claimJob(workerId: string): Promise<Job | null> {
  const rows = await sql<Array<{ id: string }>>`
    update jobs set status = 'running', locked_by = ${workerId}, locked_at = now(), started_at = coalesce(started_at, now()),
      attempts = attempts + 1, message = 'Starting'
    where id = (
      select id from jobs where status = 'queued'
      order by priority desc, created_at asc
      limit 1 for update skip locked
    )
    returning id`;
  const id = rows[0]?.id;
  if (!id) return null;
  const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
  return job ?? null;
}

export type JobUpdate = Partial<Pick<Job, "stage" | "message" | "progress" | "lockedAt" | "steps" | "inputSeconds" | "outputSeconds" | "profile">>;

export async function updateJob(id: string, fields: JobUpdate) {
  await db.update(jobs).set({ ...fields, lockedAt: new Date() }).where(eq(jobs.id, id));
}

export async function finishJob(id: string, status: "done" | "failed", error?: string) {
  await db
    .update(jobs)
    .set({ status, error: error ?? null, finishedAt: new Date(), progress: status === "done" ? 1 : undefined, message: status === "done" ? "Done" : "Failed" })
    .where(eq(jobs.id, id));
}

/** Jobs whose worker died (no heartbeat for 10 min) go back to the queue, up to 3 attempts. */
export async function recoverStaleJobs(): Promise<Array<{ id: string; status: string }>> {
  return sql<Array<{ id: string; status: string }>>`
    update jobs set
      status = case when attempts >= 3 then 'failed' else 'queued' end,
      error = case when attempts >= 3 then 'The editor stopped responding. Please try again.' else error end,
      finished_at = case when attempts >= 3 then now() else null end,
      locked_by = null
    where status = 'running' and locked_at < now() - interval '10 minutes'
    returning id, status`;
}
