import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db, withUserLock, type Exec } from "@/db";
import { jobs, projects, user as userTable } from "@/db/schema";
import { HttpError } from "./api";
import { BACKGROUND_JOBS } from "./jobs";
import { cancelMembershipsNow } from "./billing";
import { enqueueCleanup } from "./retention";
import { storage } from "./storage";

const BUSY = "An edit is still running. Wait for it to finish, then delete your account.";

/**
 * Self-serve account deletion, as the privacy policy promises:
 *  1. refused while an edit is queued or running (its worker would write files after they are deleted);
 *  2. every Whop membership that could still charge is cancelled now; if Whop can't be reached, nothing is deleted;
 *  3. the user row is deleted, and with it (cascade) sessions, sign-in methods, API keys, projects, versions, chat,
 *     jobs, usage, subscriptions and reviews, in the same transaction that queues the worker cleanup;
 *  4. everything under u/<id>/ in storage is deleted right away, and again by the worker until it succeeds, which also
 *     removes its own copies (downloaded clips, cached analyses and transcripts).
 */
export async function deleteAccount(userId: string): Promise<{ cancelledMemberships: number }> {
  const activeJobOf = (exec: Exec) =>
    exec.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.userId, userId), inArray(jobs.status, ["queued", "running"]), notInArray(jobs.type, BACKGROUND_JOBS))).limit(1);
  if ((await activeJobOf(db)).length) throw new HttpError(409, BUSY, "busy");

  const cancelledMemberships = await cancelMembershipsNow(userId);

  const prefix = `u/${userId}/`;
  await withUserLock(userId, async (tx) => {
    if ((await activeJobOf(tx)).length) throw new HttpError(409, BUSY, "busy");
    const ids = (await tx.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId))).map((r) => r.id);
    await enqueueCleanup({ projectIds: ids, storagePrefixes: [prefix], reason: "account_deleted" }, tx);
    await tx.delete(userTable).where(eq(userTable.id, userId));
  });
  await storage.deletePrefix(prefix).catch((e) => console.error(`[delete] account ${userId}: storage delete failed, the worker retries it: ${e instanceof Error ? e.message : e}`));
  console.log(`[delete] account ${userId} deleted (${cancelledMemberships} membership${cancelledMemberships === 1 ? "" : "s"} cancelled)`);
  return { cancelledMemberships };
}
