import { eq } from "drizzle-orm";
import { db, sql } from "@/db";
import { jobs, messages, projects } from "@/db/schema";
import { HttpError } from "./http-error";
import { newId } from "./id";
import { BACKGROUND_JOBS } from "./jobs";
import { settleJob } from "./usage";

/** What the chat and the failure screen say after Stop. */
export const stoppedMessage = (type: string) => `You stopped this ${type === "generate" ? "edit" : "change"}. You weren't charged.`;

/**
 * Stop an edit (POST /api/jobs/:id/stop). One still waiting in the queue ends here and now: refunded, the project back
 * to its last version. A running one is flagged; the worker sees the flag within a few seconds, stops everything the
 * job started (worker/process.ts) and refunds it the same way.
 */
export async function stopJob(jobId: string, userId: string): Promise<{ state: "stopped" | "stopping" }> {
  const [job] = await db
    .select({ id: jobs.id, userId: jobs.userId, projectId: jobs.projectId, type: jobs.type, status: jobs.status })
    .from(jobs)
    .where(eq(jobs.id, jobId));
  if (!job || job.userId !== userId || BACKGROUND_JOBS.includes(job.type)) throw new HttpError(404, "Not found.");
  const text = stoppedMessage(job.type);
  if (job.status === "queued") {
    // Only if no worker took it meanwhile; otherwise the flag below asks the worker.
    const taken = await sql<Array<{ id: string }>>`
      update jobs set status = 'failed', error = 'stopped by the user before it started', message = 'Failed', finished_at = now(), stop_requested_at = now()
      where id = ${jobId} and status = 'queued'
      returning id`;
    if (taken.length) {
      await settleJob(job.userId, job.projectId, job.id, 0, "stopped by the user");
      const [p] = await db.select({ currentVersionId: projects.currentVersionId }).from(projects).where(eq(projects.id, job.projectId));
      await db
        .update(projects)
        .set({ status: p?.currentVersionId ? "ready" : "failed", error: text, updatedAt: new Date() })
        .where(eq(projects.id, job.projectId));
      await db.insert(messages).values({ id: newId("m"), projectId: job.projectId, role: "assistant", text, jobId: job.id });
      return { state: "stopped" };
    }
  }
  const flagged = await sql<Array<{ id: string }>>`
    update jobs set stop_requested_at = coalesce(stop_requested_at, now())
    where id = ${jobId} and status in ('queued', 'running')
    returning id`;
  if (!flagged.length) throw new HttpError(409, "This change has already finished.");
  return { state: "stopping" };
}
