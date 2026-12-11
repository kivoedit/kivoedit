/**
 * KivoEdit worker: takes edit jobs from the Postgres queue and runs the engine.
 * One job at a time per process (the engine already renders shots in parallel).
 * Scale by running more worker processes or servers against the same database.
 *
 *   npm run worker
 */
import "./env";
import "./sentry";
import { writeFile } from "node:fs/promises";
import { hostname, tmpdir } from "node:os";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db, sql } from "@/db";
import { jobs, workerHeartbeats, type Job } from "@/db/schema";
import { alert, flushErrors, reportError } from "@/lib/alert";
import { spareWork, stopSpareWork } from "@/engine/spare-time";
import { checkEnv } from "@/lib/env-check";
import { claimJob, recoverStaleJobs } from "@/lib/jobs";
import { freeDiskBytes, minFreeDiskBytes, pruneOperationalRows, purgeExpiredSources, runCleanupTasks, sweepWorkerDisk } from "@/lib/retention";
import { failAndRefund, handleRecovered, jobDeadlineMs, processJob } from "./process";

const workerId = `${hostname()}:${process.pid}`;
const startedAt = new Date();
/** Touched every 30 s; the Docker healthcheck (compose.prod.yml) fails when it is more than two minutes old. */
const HEARTBEAT_FILE = process.env.WORKER_HEARTBEAT_FILE || path.join(tmpdir(), "kivoedit-worker.alive");
const BEAT_MS = 30_000;

let stopping = false;
/** The job being run, if any. */
let current: Job | null = null;
/** When the loop last moved on (a new round or a new job): the watchdog compares against it. */
let loopAt = Date.now();
let diskFree: number | null = null;
let restarting = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

function shutdown(signal: string) {
  if (stopping) process.exit(1);
  stopping = true;
  console.log(`\n[worker] ${signal}: ${current ? "finishing the current job, then exiting (press again to force)" : "exiting"}`);
  if (!current) void Promise.all([stopSpareWork(), sql.end(), flushErrors()]).finally(() => process.exit(0));
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
// A stray rejection is reported, not fatal; an uncaught exception leaves the process in an unknown state, so it exits
// (Docker restarts it) once the alert and the Sentry report have had a moment to go out.
process.on("unhandledRejection", (e) => reportError("worker-unhandled", e, "unhandled promise rejection"));
process.on("uncaughtException", (e) => {
  reportError("worker-crash", e, "uncaught exception");
  void flushErrors(1900);
  setTimeout(() => process.exit(1), 2000);
});

/**
 * Every 30 s, from a timer (so it keeps going during a long render): the heartbeat row (/api/health), the heartbeat
 * file (Docker healthcheck), and a fresh lock on the running job so a long step with no progress events isn't taken
 * for an abandoned job. Also the watchdog: a job that ignores its deadline (or a loop that stops moving) restarts the
 * worker instead of hanging silently.
 */
async function beat(): Promise<void> {
  const now = new Date();
  diskFree = await freeDiskBytes().catch(() => diskFree);
  await writeFile(HEARTBEAT_FILE, now.toISOString()).catch((e) => console.error(`[heartbeat] file: ${e instanceof Error ? e.message : e}`));
  const row = { seenAt: now, jobId: current?.id ?? null, diskFreeBytes: diskFree };
  await db
    .insert(workerHeartbeats)
    .values({ workerId, startedAt, ...row })
    .onConflictDoUpdate({ target: workerHeartbeats.workerId, set: row });
  if (current) await db.update(jobs).set({ lockedAt: now }).where(and(eq(jobs.id, current.id), eq(jobs.lockedBy, workerId), eq(jobs.status, "running")));

  const stuckMs = Date.now() - loopAt;
  if (!restarting && stuckMs > jobDeadlineMs() + 10 * 60_000) {
    restarting = true;
    const job = current;
    alert("worker-stuck", `Worker ${workerId} made no progress for ${Math.round(stuckMs / 60_000)} min${job ? ` (job ${job.id} ignored its deadline)` : ""}. Restarting it.`);
    if (job) {
      await Promise.race([failAndRefund(job, "This edit took too long and was stopped. You weren't charged — please try again.", "worker watchdog: the job ignored its deadline"), sleep(10_000)]).catch(() => undefined);
    }
    void flushErrors(1900);
    setTimeout(() => process.exit(1), 2000);
  }
}

/** Below MIN_FREE_DISK_GB the worker sweeps old files, and stops taking jobs until there is room again. */
let lastLowDiskSweep = 0;
async function diskHasRoom(): Promise<boolean> {
  const min = minFreeDiskBytes();
  let free = await freeDiskBytes().catch(() => null);
  if (free === null || free >= min) return true;
  if (Date.now() - lastLowDiskSweep > 5 * 60_000) {
    lastLowDiskSweep = Date.now();
    const swept = await sweepWorkerDisk().catch(() => null);
    if (swept) console.log(`[disk] low on space: removed ${swept.projects} old project folders, ${swept.scratch} scratch folders, ${swept.cacheFiles} cache files`);
    free = await freeDiskBytes().catch(() => null);
    if (free === null || free >= min) return true;
  }
  alert("disk-low", `Worker ${workerId} has ${gb(free)} GB free, under the ${gb(min)} GB minimum: it is not taking new jobs until space is freed.`);
  return false;
}

async function main() {
  checkEnv("worker");
  await beat().catch((e) => reportError("heartbeat", e, "first heartbeat"));
  const beatTimer = setInterval(() => void beat().catch((e) => reportError("heartbeat", e, "heartbeat")), BEAT_MS);
  console.log(`[worker] ${workerId} started — waiting for jobs`);
  let lastRecovery = 0;
  let lastCleanup = 0;
  let lastHourly = 0;
  while (!stopping) {
    loopAt = Date.now();
    try {
      if (Date.now() - lastRecovery > 60_000) {
        lastRecovery = Date.now();
        const recovered = await recoverStaleJobs();
        if (recovered.length) await handleRecovered(recovered);
      }
      // Files of deleted projects and accounts (storage and this worker's own copies).
      if (Date.now() - lastCleanup > 30_000) {
        lastCleanup = Date.now();
        await runCleanupTasks().catch((e) => reportError("cleanup", e, "cleanup tasks"));
      }
      // Hourly housekeeping (every worker may run it; it's idempotent): raw-clip retention, the worker's disk, old rows.
      if (Date.now() - lastHourly > 60 * 60_000) {
        lastHourly = Date.now();
        await purgeExpiredSources().catch((e) => reportError("retention", e, "raw clip retention"));
        await sweepWorkerDisk().catch((e) => reportError("disk-sweep", e, "worker disk sweep"));
        await pruneOperationalRows().catch((e) => reportError("prune", e, "pruning old rows"));
      }
      if (!(await diskHasRoom())) {
        await stopSpareWork();
        await sleep(60_000);
        continue;
      }
      const job = await claimJob(workerId);
      if (!job) {
        // Nothing to do: work that makes the next versions faster (engine/spare-time.ts), one task at a time.
        if (!stopping) spareWork();
        await sleep(1500);
        continue;
      }
      // A job stops it (it waits for the next free moment).
      await stopSpareWork();
      current = job;
      loopAt = Date.now();
      void beat().catch(() => undefined);
      await processJob(job);
      lastCleanup = 0;
    } catch (e) {
      reportError("worker-loop", e, "worker loop");
      await sleep(3000);
    } finally {
      current = null;
    }
  }
  clearInterval(beatTimer);
  await Promise.all([stopSpareWork(), sql.end(), flushErrors()]);
  process.exit(0);
}

void main();
