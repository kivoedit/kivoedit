import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, sql as dsql } from "drizzle-orm";
import { downloadLink, ImportError, parseVideoLink } from "@/lib/importer";
import { db } from "@/db";
import { assets, jobs, messages, projects, versions, type Job } from "@/db/schema";
import { config as engineConfig } from "@/engine/config";
import { ffmpeg, probe } from "@/engine/ffmpeg";
import { RevisionNotUnderstood, runEdit, type EditJobResult, type Progress } from "@/engine/pipeline";
import type { EDL, EditOptions } from "@/engine/types";
import { newId } from "@/lib/id";
import { finishJob, updateJob, type GeneratePayload, type RevisePayload } from "@/lib/jobs";
import { isLocalStorage, localPath, storage } from "@/lib/storage";
import { settleJob, userPlan } from "@/lib/usage";

/** An error whose message is safe and useful to show the user. */
class UserError extends Error {}

const workRoot = () => path.join(engineConfig.workDir, "work");

async function say(projectId: string, text: string, extra: { versionId?: string; jobId?: string } = {}) {
  await db.insert(messages).values({ id: newId("m"), projectId, role: "assistant", text, ...extra });
}

/** Throttled progress writes (also act as the job heartbeat). */
function progressWriter(jobId: string, span: [number, number]) {
  let last = 0;
  let lastStage = "";
  return async (p: Progress) => {
    const now = Date.now();
    if (p.stage === lastStage && now - last < 1000 && p.pct < 1) return;
    last = now;
    lastStage = p.stage;
    await updateJob(jobId, { stage: p.stage, message: p.message, progress: span[0] + (span[1] - span[0]) * p.pct }).catch(() => undefined);
  };
}

/**
 * Local file paths for the project's clips, in upload order (the order defines asset ids a1, a2, …).
 * Linked videos are downloaded first (SSRF-safe) and stored like uploads.
 */
async function sourceFiles(job: Job): Promise<{ files: string[]; notes: string[] }> {
  const projectId = job.projectId;
  const rows = await db
    .select()
    .from(assets)
    .where(and(eq(assets.projectId, projectId), inArray(assets.status, ["uploaded", "pending"])))
    .orderBy(asc(assets.position));
  const notes: string[] = [];

  for (const a of rows.filter((r) => r.source === "url" && r.status === "pending" && r.sourceUrl)) {
    const tmp = path.join(workRoot(), projectId, "src", path.basename(a.key));
    let last = 0;
    await updateJob(job.id, { stage: "ingest", message: `Downloading ${a.name}`, progress: 0.01 });
    try {
      const { size } = await downloadLink(parseVideoLink(a.sourceUrl!), tmp, {
        maxBytes: 4 * 1024 ** 3,
        onProgress: (bytes, total) => {
          if (Date.now() - last < 1000) return;
          last = Date.now();
          const pct = total ? ` (${Math.round((bytes / total) * 100)}%)` : ` (${Math.round(bytes / 1024 ** 2)} MB)`;
          void updateJob(job.id, { stage: "ingest", message: `Downloading ${a.name}${pct}`, progress: 0.02 }).catch(() => undefined);
        },
      });
      await storage.putFile(a.key, tmp, "video/mp4");
      await db.update(assets).set({ status: "uploaded", size }).where(eq(assets.id, a.id));
      a.status = "uploaded";
      a.size = size;
    } catch (e) {
      const msg = e instanceof ImportError ? e.message : "Couldn't download this link.";
      console.error(`[job ${job.id}] link ${a.sourceUrl}: ${e instanceof Error ? e.message : e}`);
      notes.push(`${a.name}: ${msg}`);
      await db.update(assets).set({ status: "failed", error: msg }).where(eq(assets.id, a.id));
      a.status = "failed";
    }
  }

  const usable = rows.filter((r) => r.status === "uploaded");
  if (!usable.length) throw new UserError(notes.length ? `Couldn't get your video:\n${notes.join("\n")}` : "No uploaded clips found for this video.");
  const files: string[] = [];
  for (const a of usable) {
    if (isLocalStorage()) {
      files.push(localPath(a.key));
      continue;
    }
    const file = path.join(workRoot(), projectId, "src", path.basename(a.key));
    const have = await stat(file).catch(() => null);
    if (!have || have.size !== a.size) await storage.getToFile(a.key, file);
    files.push(file);
  }
  return { files, notes };
}

async function enforceFootageLimit(files: string[], userId: string) {
  const plan = await userPlan(userId);
  let total = 0;
  for (const f of files) total += (await probe(f).catch(() => ({ duration: 0 }))).duration;
  if (total > plan.maxFootageMinutes * 60 + 5) {
    throw new UserError(
      `These clips are ${(total / 60).toFixed(1)} min long. The ${plan.name} plan allows up to ${plan.maxFootageMinutes} min of footage per video — remove some clips or upgrade.`,
    );
  }
}

async function saveVersion(job: Job, result: EditJobResult, kind: string, parentId: string | null, instruction: string | null) {
  const versionId = newId("v");
  const base = `u/${job.userId}/p/${job.projectId}/v/${versionId}`;
  const thumb = path.join(path.dirname(result.output), `${versionId}.jpg`);
  await ffmpeg(["-ss", String(Math.min(1, result.edl.duration / 3)), "-i", result.output, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", "-update", "1", thumb]);
  await storage.putFile(`${base}.mp4`, result.output, "video/mp4");
  await storage.putFile(`${base}.jpg`, thumb, "image/jpeg");

  const [{ n } = { n: 0 }] = await db
    .select({ n: dsql<number>`coalesce(max(${versions.number}), 0)::int` })
    .from(versions)
    .where(eq(versions.projectId, job.projectId));
  await db.insert(versions).values({
    id: versionId,
    projectId: job.projectId,
    number: n + 1,
    parentId,
    kind,
    instruction,
    options: result.options,
    edl: result.edl,
    outputKey: `${base}.mp4`,
    thumbKey: `${base}.jpg`,
    duration: result.edl.duration,
    planner: result.edl.planner,
    costUsd: result.costUsd,
  });
  await rm(result.jobDir, { recursive: true, force: true }).catch(() => undefined);
  return { versionId, thumbKey: `${base}.jpg` };
}

function logResult(job: Job, r: EditJobResult) {
  const t = Object.entries(r.timingsMs)
    .map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}s`)
    .join(" ");
  console.log(`[job ${job.id}] ${r.edl.duration.toFixed(1)}s video, ${r.edl.shots.length} shots, planner=${r.edl.planner}, cost=$${r.costUsd.toFixed(4)} ${t}`);
  for (const w of r.warnings) console.log(`[job ${job.id}]   note: ${w}`);
}

async function runGenerate(job: Job) {
  const payload = job.payload as GeneratePayload;
  const { files, notes } = await sourceFiles(job);
  await enforceFootageLimit(files, job.userId);
  const created: string[] = [];
  let firstThumb: string | null = null;
  let shortNote: string | null = null;

  let failedTakes = 0;
  for (let i = 0; i < payload.variations; i++) {
    const options: EditOptions = { ...payload.options, seed: payload.options.seed + i * 101 };
    const span: [number, number] = [i / payload.variations, (i + 1) / payload.variations];
    let result: EditJobResult;
    try {
      result = await runEdit({
        files,
        options,
        jobDir: path.join(workRoot(), job.projectId, "jobs", `${job.id}-${i}`),
        onProgress: progressWriter(job.id, span),
      });
    } catch (e) {
      // The first take failing fails the job; a later take failing keeps the finished ones (and refunds the rest).
      if (!created.length) throw e;
      console.error(`[job ${job.id}] take ${i + 1} failed: ${e instanceof Error ? e.message : e}`);
      failedTakes = payload.variations - i;
      break;
    }
    logResult(job, result);
    if (result.edl.duration < result.options.length - 1) {
      shortNote = `There was only enough usable footage for ${Math.round(result.edl.duration)}s (you asked for ${result.options.length}s) — add more clips for a longer video.`;
    }
    const { versionId, thumbKey } = await saveVersion(job, result, i === 0 ? "generate" : "variation", null, null);
    created.push(versionId);
    firstThumb ??= thumbKey;
  }

  if (failedTakes) await settleJob(job.userId, job.projectId, job.id, created.length, "takes failed");
  await db
    .update(projects)
    .set({ status: "ready", currentVersionId: created[0], thumbKey: firstThumb, error: null, updatedAt: new Date() })
    .where(eq(projects.id, job.projectId));
  await say(
    job.projectId,
    (created.length > 1
      ? `Your ${created.length} versions are ready. Pick one, then ask me for changes — like “make it 20 seconds”, “more zooms” or “add a hook at the start”.`
      : "Your edit is ready. Ask me for changes — like “make it 20 seconds”, “more zooms” or “add a hook at the start”.") +
      (shortNote ? `\n\n${shortNote}` : "") +
      (failedTakes ? `\n\n${failedTakes} take${failedTakes > 1 ? "s" : ""} didn't finish — you weren't charged for ${failedTakes > 1 ? "them" : "it"}.` : "") +
      (notes.length ? `\n\nHeads up — I skipped: ${notes.join("; ")}` : ""),
    { versionId: created[0], jobId: job.id },
  );
}

async function runRevise(job: Job) {
  const payload = job.payload as RevisePayload;
  const [base] = await db.select().from(versions).where(eq(versions.id, payload.baseVersionId));
  if (!base) throw new UserError("The version you were editing no longer exists.");
  const { files } = await sourceFiles(job);
  // Output follows the plan the user has now (upgraded → 1080p, no watermark on the next change).
  const plan = await userPlan(job.userId);
  const baseOptions: EditOptions = { ...(base.options as EditOptions), resolution: plan.resolution, watermark: plan.watermark };

  let result: EditJobResult;
  try {
    result = await runEdit({
      files,
      options: baseOptions,
      revision: { previous: base.edl as EDL, instruction: payload.instruction, fix: payload.fix, patch: payload.patch },
      jobDir: path.join(workRoot(), job.projectId, "jobs", job.id),
      onProgress: progressWriter(job.id, [0, 1]),
    });
  } catch (e) {
    if (e instanceof RevisionNotUnderstood) {
      // Not a failure: answer in the chat, charge nothing.
      await settleJob(job.userId, job.projectId, job.id, 0, "not understood");
      await say(job.projectId, e.message, { jobId: job.id });
      await db.update(projects).set({ status: "ready", updatedAt: new Date() }).where(eq(projects.id, job.projectId));
      return;
    }
    throw e;
  }
  logResult(job, result);
  const kind = payload.instruction ? "prompt" : "fix";
  const { versionId } = await saveVersion(job, result, kind, base.id, payload.instruction ?? payload.fix ?? (payload.patch?.aspect ? `format ${payload.patch.aspect}` : null));
  await db
    .update(projects)
    .set({
      status: "ready",
      currentVersionId: versionId,
      options: result.options,
      revisionsUsed: dsql`${projects.revisionsUsed} + 1`,
      error: null,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, job.projectId));
  const short = result.edl.duration < result.options.length - 1 ? ` (There's only enough usable footage for ${Math.round(result.edl.duration)}s.)` : "";
  await say(job.projectId, (result.reply ?? "Done.") + short, { versionId, jobId: job.id });
}

export async function processJob(job: Job) {
  const started = Date.now();
  console.log(`[job ${job.id}] ${job.type} for project ${job.projectId} (attempt ${job.attempts})`);
  await db.update(projects).set({ status: "processing", updatedAt: new Date() }).where(eq(projects.id, job.projectId));
  await mkdir(workRoot(), { recursive: true });
  try {
    if (job.type === "generate") await runGenerate(job);
    else if (job.type === "revise") await runRevise(job);
    else throw new Error(`Unknown job type ${job.type}`);
    await finishJob(job.id, "done");
    console.log(`[job ${job.id}] done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } catch (e) {
    const internal = e instanceof Error ? e.message : String(e);
    console.error(`[job ${job.id}] failed: ${internal}`);
    await failAndRefund(job, e instanceof UserError ? e.message : "Something went wrong while editing. You weren't charged — please try again.", internal);
  }
}

/** Mark a job failed, refund what it reserved and tell the user in the chat. */
export async function failAndRefund(job: Pick<Job, "id" | "projectId" | "userId" | "payload">, userMessage: string, internal?: string) {
  await finishJob(job.id, "failed", internal ?? userMessage);
  await settleJob(job.userId, job.projectId, job.id, 0, "job failed");
  const [p] = await db.select({ currentVersionId: projects.currentVersionId }).from(projects).where(eq(projects.id, job.projectId));
  await db
    .update(projects)
    .set({ status: p?.currentVersionId ? "ready" : "failed", error: userMessage, updatedAt: new Date() })
    .where(eq(projects.id, job.projectId));
  await say(job.projectId, userMessage, { jobId: job.id });
}

export async function handleRecovered(ids: Array<{ id: string; status: string }>) {
  for (const r of ids) {
    if (r.status !== "failed") {
      console.log(`[recover] job ${r.id} re-queued`);
      continue;
    }
    const [job] = await db.select().from(jobs).where(eq(jobs.id, r.id));
    if (job) await failAndRefund(job, "The editor stopped responding. You weren't charged — please try again.");
  }
}
