/**
 * KivoEdit worker: takes edit jobs from the Postgres queue and runs the engine.
 * One job at a time per process (the engine already renders shots in parallel).
 * Scale by running more worker processes or servers against the same database.
 *
 *   npm run worker
 */
import "./env";
import { hostname } from "node:os";
import { sql } from "@/db";
import { claimJob, recoverStaleJobs } from "@/lib/jobs";
import { checkEnv } from "@/lib/env-check";
import { purgeExpiredSources } from "@/lib/retention";
import { handleRecovered, processJob } from "./process";

const workerId = `${hostname()}:${process.pid}`;
let stopping = false;
let busy = false;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function shutdown(signal: string) {
  if (stopping) process.exit(1);
  stopping = true;
  console.log(`\n[worker] ${signal}: ${busy ? "finishing the current job, then exiting (press again to force)" : "exiting"}`);
  if (!busy) void sql.end().finally(() => process.exit(0));
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

async function main() {
  checkEnv("worker");
  console.log(`[worker] ${workerId} started — waiting for jobs`);
  let lastRecovery = 0;
  let lastPurge = 0;
  while (!stopping) {
    try {
      if (Date.now() - lastRecovery > 60_000) {
        lastRecovery = Date.now();
        const recovered = await recoverStaleJobs();
        if (recovered.length) await handleRecovered(recovered);
      }
      // Raw-clip retention: hourly sweep (every worker may run it; it's idempotent).
      if (Date.now() - lastPurge > 60 * 60_000) {
        lastPurge = Date.now();
        await purgeExpiredSources().catch((e) => console.error("[retention]", e instanceof Error ? e.message : e));
      }
      const job = await claimJob(workerId);
      if (!job) {
        await sleep(1500);
        continue;
      }
      busy = true;
      await processJob(job);
    } catch (e) {
      console.error("[worker] loop error:", e instanceof Error ? e.message : e);
      await sleep(3000);
    } finally {
      busy = false;
    }
  }
  await sql.end();
  process.exit(0);
}

void main();
