import { mkdir, readdir, readFile, rm, stat, statfs, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, lt, notInArray, sql as dsql } from "drizzle-orm";
import { db, type Exec } from "@/db";
import { assets, authEmailSends, cleanupTasks, emailCounters, jobs, projects, workerHeartbeats } from "@/db/schema";
import { config as engineConfig } from "@/engine/config";
import { reportError } from "./alert";
import { newId } from "./id";
import { assertKey, storage } from "./storage";

/** Days raw uploads are kept after a project's last activity (finished videos are kept until the user deletes them). */
export const rawRetentionDays = () => Math.max(1, Number(process.env.RAW_RETENTION_DAYS ?? 7));

/**
 * Delete raw clips of projects idle for longer than the retention window, with what the worker derived from them
 * (cached analyses and transcripts). Projects with a running/queued job are skipped. Returns the number purged.
 */
export async function purgeExpiredSources(limit = 50): Promise<number> {
  const cutoff = new Date(Date.now() - rawRetentionDays() * 86_400_000);
  const busy = db.select({ id: jobs.projectId }).from(jobs).where(inArray(jobs.status, ["queued", "running"]));
  const rows = await db
    .selectDistinct({ id: projects.id, userId: projects.userId })
    .from(projects)
    .innerJoin(assets, eq(assets.projectId, projects.id))
    .where(and(lt(projects.updatedAt, cutoff), notInArray(assets.status, ["purged"]), notInArray(projects.id, busy)))
    .limit(limit);

  for (const p of rows) {
    await storage.deletePrefix(`u/${p.userId}/p/${p.id}/src/`);
    await forgetProjectFiles(p.id).catch(() => undefined);
    await db.update(assets).set({ status: "purged" }).where(eq(assets.projectId, p.id));
    console.log(`[retention] removed raw clips of project ${p.id}`);
  }
  return rows.length;
}

/** True when a project's original clips were removed (it can no longer be re-edited). Pass `exec` inside withUserLock. */
export async function sourcesPurged(projectId: string, exec: Exec = db): Promise<boolean> {
  const [row] = await exec
    .select({ n: dsql<number>`count(*)::int` })
    .from(assets)
    .where(and(eq(assets.projectId, projectId), eq(assets.status, "purged")));
  return (row?.n ?? 0) > 0;
}

/* ---------------- deletion: storage and the worker's own copies ---------------- */

/**
 * Queue the deletion of a deleted project's (or account's) files, in the same transaction as the delete itself.
 * The worker deletes the storage prefixes again (so a failed attempt in the web request is retried) and its own copies.
 */
export async function enqueueCleanup(task: { projectIds: string[]; storagePrefixes: string[]; reason: "project_deleted" | "account_deleted" }, exec: Exec = db): Promise<void> {
  for (const p of task.storagePrefixes) assertKey(p);
  await exec.insert(cleanupTasks).values({ id: newId("cl"), projectIds: task.projectIds, storagePrefixes: task.storagePrefixes, reason: task.reason });
}

/** Worker: carry out queued deletions. Each task is retried every round until it succeeds (alerting from the third failure). */
export async function runCleanupTasks(limit = 20): Promise<number> {
  const rows = await db.select().from(cleanupTasks).orderBy(asc(cleanupTasks.createdAt)).limit(limit);
  let done = 0;
  for (const t of rows) {
    try {
      for (const prefix of t.storagePrefixes) await storage.deletePrefix(prefix);
      for (const id of t.projectIds) await forgetProjectFiles(id);
      await db.delete(cleanupTasks).where(eq(cleanupTasks.id, t.id));
      done++;
    } catch (e) {
      const [row] = await db
        .update(cleanupTasks)
        .set({ attempts: dsql`${cleanupTasks.attempts} + 1` })
        .where(eq(cleanupTasks.id, t.id))
        .returning({ attempts: cleanupTasks.attempts });
      const attempts = row?.attempts ?? 0;
      if (attempts >= 3) reportError("cleanup", e, `deleting the files of a ${t.reason.replace("_", " ")} (task ${t.id}, attempt ${attempts})`);
      else console.error(`[cleanup] task ${t.id} failed (attempt ${attempts}): ${e instanceof Error ? e.message : e}`);
    }
  }
  return done;
}

/* ---------------- the worker's disk ---------------- */

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const CLIP_HASH = /^[0-9a-f]{64}$/;
/** Cache files keyed by a clip's content hash: analysis-*-<sha>.json, voice-*-<sha>.json, words-<sha>.json. */
const CACHE_BY_HASH = /-([0-9a-f]{64})\.json$/;

const workRoot = () => path.join(engineConfig.workDir, "work");
const cacheRoot = () => path.join(engineConfig.workDir, "cache");
export function projectWorkDir(projectId: string): string {
  if (!SAFE_ID.test(projectId)) throw new Error(`Invalid project id: ${projectId}`);
  return path.join(workRoot(), projectId);
}

const days = (key: string, fallback: number) => {
  const n = Number(process.env[key]);
  return process.env[key] && Number.isFinite(n) && n > 0 ? n : fallback;
};
/** Cached analyses, transcripts, translations and stock B-roll not used for this many days are deleted. */
export const cacheMaxAgeDays = () => days("CACHE_MAX_AGE_DAYS", rawRetentionDays() + 1);
/** All projects' render caches together stay under this (RENDER_CACHE_GB, default 8): least recently used go first. */
export const renderCacheCapBytes = () => days("RENDER_CACHE_GB", 8) * 1024 ** 3;
/** A project's downloaded clips stay on the worker this long after its last job (KEEP_CLIPS_HOURS, default 2). */
export const keepClipsMs = () => days("KEEP_CLIPS_HOURS", 2) * 3600_000;
/** The worker stops taking jobs below this much free disk (MIN_FREE_DISK_GB, default 15; 2 in development). */
export const minFreeDiskBytes = () => days("MIN_FREE_DISK_GB", process.env.NODE_ENV === "production" ? 15 : 2) * 1024 ** 3;

/** Free bytes on the disk that holds the worker's files. */
export async function freeDiskBytes(dir = engineConfig.workDir): Promise<number> {
  await mkdir(dir, { recursive: true });
  const s = await statfs(dir);
  return Number(s.bavail) * Number(s.bsize);
}

async function clipHashesOf(projectId: string): Promise<string[]> {
  try {
    const list = JSON.parse(await readFile(path.join(projectWorkDir(projectId), "clips.json"), "utf8")) as unknown;
    return Array.isArray(list) ? list.filter((h): h is string => typeof h === "string" && CLIP_HASH.test(h)) : [];
  } catch {
    return [];
  }
}

async function cacheFilesFor(hashes: string[]): Promise<string[]> {
  if (!hashes.length) return [];
  const want = new Set(hashes);
  const names = await readdir(cacheRoot()).catch(() => [] as string[]);
  return names.filter((n) => want.has(CACHE_BY_HASH.exec(n)?.[1] ?? "")).map((n) => path.join(cacheRoot(), n));
}

/**
 * After each job: remember which clips (by content hash) the project used, so deleting the project also deletes their
 * cached analyses and transcripts, and mark what the job used as fresh (the age sweep goes by modification time).
 */
export async function rememberProjectClips(projectId: string, hashes: string[], alsoFresh: string[] = []): Promise<void> {
  const valid = hashes.filter((h) => CLIP_HASH.test(h));
  const all = [...new Set([...(await clipHashesOf(projectId)), ...valid])];
  await mkdir(projectWorkDir(projectId), { recursive: true });
  await writeFile(path.join(projectWorkDir(projectId), "clips.json"), JSON.stringify(all));
  const now = new Date();
  await Promise.all([...(await cacheFilesFor(valid)), ...alsoFresh].map((f) => utimes(f, now, now).catch(() => undefined)));
}

/**
 * After each job, done or failed: the job's scratch files go. The downloaded clips stay for keepClipsMs() after the
 * project's last job, so the next change starts without a download; the sweep removes them after that, and sooner when
 * the disk runs low (dropKeptClips).
 */
export async function clearProjectScratch(projectId: string): Promise<void> {
  const dir = projectWorkDir(projectId);
  for (const sub of ["jobs", "reference"]) await rm(path.join(dir, sub), { recursive: true, force: true });
  const now = new Date();
  await utimes(path.join(dir, "src"), now, now).catch(() => undefined);
}

/** Projects with a job running right now: their files are in use. */
async function busyProjects(): Promise<Set<string>> {
  return new Set((await db.select({ id: jobs.projectId }).from(jobs).where(eq(jobs.status, "running"))).map((r) => r.id));
}

/**
 * Low disk: remove the clips kept for other projects (not those with a running job), least recently used first,
 * until `bytes` are free. Returns how many projects' clips went.
 */
export async function dropKeptClips(bytes: number): Promise<number> {
  const busy = await busyProjects();
  const ids = (await readdir(workRoot(), { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && SAFE_ID.test(d.name) && !busy.has(d.name));
  const kept: Array<{ dir: string; used: number }> = [];
  for (const { name } of ids) {
    const dir = path.join(workRoot(), name, "src");
    const s = await stat(dir).catch(() => null);
    if (s?.isDirectory()) kept.push({ dir, used: s.mtimeMs });
  }
  let removed = 0;
  for (const k of kept.sort((a, b) => a.used - b.used)) {
    if ((await freeDiskBytes()) >= bytes) break;
    await rm(k.dir, { recursive: true, force: true });
    removed++;
  }
  return removed;
}

/** Delete everything the worker keeps for one project: its work folder and the cached analyses and transcripts of its clips. */
export async function forgetProjectFiles(projectId: string): Promise<void> {
  const files = await cacheFilesFor(await clipHashesOf(projectId));
  await Promise.all(files.map((f) => rm(f, { force: true })));
  await rm(projectWorkDir(projectId), { recursive: true, force: true });
}

/**
 * Worker housekeeping (hourly, and whenever the disk runs low): work folders of projects that no longer exist, scratch
 * a crashed job left behind, and cache files older than cacheMaxAgeDays(). Never touches anything else under the work
 * dir (models, the built-in sound library, local storage in development).
 */
export async function sweepWorkerDisk(): Promise<{ projects: number; scratch: number; cacheFiles: number }> {
  const out = { projects: 0, scratch: 0, cacheFiles: 0 };
  const ids = (await readdir(workRoot(), { withFileTypes: true }).catch(() => []))
    .filter((d) => d.isDirectory() && SAFE_ID.test(d.name))
    .map((d) => d.name);
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const alive = new Set((await db.select({ id: projects.id }).from(projects).where(inArray(projects.id, chunk))).map((r) => r.id));
    for (const id of chunk) {
      if (alive.has(id)) continue;
      await forgetProjectFiles(id);
      out.projects++;
    }
  }
  // A job clears its scratch when it ends; a killed process can't. Six hours is far past the longest job. Clips kept
  // for the next change go once the project has been idle for keepClipsMs(); never while a job of it runs.
  const scratchCutoff = Date.now() - 6 * 3600_000;
  const clipsCutoff = Date.now() - keepClipsMs();
  const busy = await busyProjects();
  for (const id of ids) {
    if (busy.has(id)) continue;
    for (const sub of ["src", "jobs", "reference"]) {
      const p = path.join(workRoot(), id, sub);
      const s = await stat(p).catch(() => null);
      if (s && s.mtimeMs < (sub === "src" ? clipsCutoff : scratchCutoff)) {
        await rm(p, { recursive: true, force: true });
        out.scratch++;
      }
    }
  }
  const cutoff = Date.now() - cacheMaxAgeDays() * 86_400_000;
  // Each project's render cache (mattes kept between its versions) goes by age too.
  const renderCaches = ids.map((id) => path.join(workRoot(), id, "cache"));
  for (const dir of [cacheRoot(), path.join(cacheRoot(), "broll"), path.join(cacheRoot(), "translate"), ...renderCaches]) {
    // turbopackIgnore: a runtime folder (the worker's cache), not something the web build should trace.
    for (const e of await readdir(/*turbopackIgnore: true*/ dir, { withFileTypes: true }).catch(() => [])) {
      if (!e.isFile()) continue;
      const p = path.join(dir, e.name);
      const s = await stat(p).catch(() => null);
      if (s && s.mtimeMs < cutoff) {
        await rm(p, { force: true });
        out.cacheFiles++;
      }
    }
  }
  out.cacheFiles += await trimRenderCaches();
  return out;
}

/**
 * Keep the render caches (work/<project>/cache: shots, cutaways and mattes kept between a project's versions) under
 * renderCacheCapBytes() in total, removing whole entries (a shot's video and its JSON together), least recently used
 * first. Run after every job and with the hourly sweep. Returns the number of entries removed.
 */
export async function trimRenderCaches(cap = renderCacheCapBytes()): Promise<number> {
  const entries = new Map<string, { files: string[]; size: number; used: number }>();
  const ids = (await readdir(workRoot(), { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && SAFE_ID.test(d.name));
  for (const { name: id } of ids) {
    const dir = path.join(workRoot(), id, "cache");
    // turbopackIgnore: a runtime folder (the worker's cache), not something the web build should trace.
    for (const name of await readdir(/*turbopackIgnore: true*/ dir).catch(() => [] as string[])) {
      const file = path.join(dir, name);
      const s = await stat(file).catch(() => null);
      if (!s?.isFile()) continue;
      // shot-<key>.mp4 and shot-<key>.json are one entry (so are a drawing's .mov or .png and its .json, and a file
      // still being written, <name>.part).
      const stem = path.join(dir, name.replace(/(\.(json|mp4|mkv|mov|png|part))+$/, ""));
      const e = entries.get(stem) ?? { files: [], size: 0, used: 0 };
      e.files.push(file);
      e.size += s.size;
      e.used = Math.max(e.used, s.mtimeMs);
      entries.set(stem, e);
    }
  }
  let total = [...entries.values()].reduce((sum, e) => sum + e.size, 0);
  let removed = 0;
  for (const e of [...entries.values()].sort((a, b) => a.used - b.used)) {
    if (total <= cap) break;
    await Promise.all(e.files.map((f) => rm(f, { force: true })));
    total -= e.size;
    removed++;
  }
  return removed;
}

/** Rows that only matter for a short while: sign-in email counts (2 days), heartbeats of workers gone for a day. */
export async function pruneOperationalRows(): Promise<void> {
  await db.delete(authEmailSends).where(lt(authEmailSends.createdAt, new Date(Date.now() - 2 * 86_400_000)));
  await db.delete(workerHeartbeats).where(lt(workerHeartbeats.seenAt, new Date(Date.now() - 86_400_000)));
  // Alert-email counts ("alert/<day>/...", lib/email.ts) older than a week.
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  await db.delete(emailCounters).where(and(dsql`${emailCounters.period} like 'alert/%'`, lt(emailCounters.period, `alert/${weekAgo}`)));
}
