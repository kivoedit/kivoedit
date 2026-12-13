import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, isNull, notLike } from "drizzle-orm";
import { db } from "@/db";
import { assets, type Job } from "@/db/schema";
import { config as engineConfig } from "@/engine/config";
import { probe } from "@/engine/ffmpeg";
import { makePreviewProxy } from "@/engine/ingest";
import { isLocalStorage, localPath, storage } from "@/lib/storage";

/**
 * Preview copies of a project's clips for the editor's live preview (lib/preview.ts): small H.264 files with a
 * keyframe every half second, stored beside each upload. A background job (lib/jobs.ts: BACKGROUND_JOBS) queued after
 * the first edit, so the first video is never slower for it. Clips that already have a copy are skipped; a clip that
 * can't be copied is left out (the preview then plays the upload itself where the browser can). A voiceover needs none:
 * Archive, the only style it's made in, plays the last render.
 */
export const proxyKeyOf = (key: string) => `${key}.preview.mp4`;

export async function runProxies(job: Job): Promise<{ made: number; skipped: number }> {
  const rows = await db
    .select()
    .from(assets)
    .where(and(eq(assets.projectId, job.projectId), eq(assets.status, "uploaded"), isNull(assets.proxyKey), notLike(assets.mime, "audio/%")))
    .orderBy(asc(assets.position));
  let made = 0;
  let skipped = 0;
  const dir = path.join(engineConfig.workDir, "jobs", `proxy-${job.id}`);
  await mkdir(dir, { recursive: true });
  try {
    for (const a of rows) {
      const t0 = performance.now();
      try {
        // The clip as the last edit downloaded it (kept a while, lib/retention.ts), else from storage.
        let src = isLocalStorage() ? localPath(a.key) : path.join(engineConfig.workDir, "work", job.projectId, "src", path.basename(a.key));
        if (!isLocalStorage() && (await stat(src).catch(() => null))?.size !== a.size) {
          src = path.join(dir, path.basename(a.key));
          await storage.getToFile(a.key, src);
        }
        const info = await probe(src);
        const out = path.join(dir, `${a.id}.preview.mp4`);
        await makePreviewProxy({ path: src, hdr: info.hdr, hasAudio: info.hasAudio, width: info.width, height: info.height }, out);
        const key = proxyKeyOf(a.key);
        await storage.putFile(key, out, "video/mp4");
        // The project may have been deleted meanwhile: then the copy goes too.
        const updated = await db.update(assets).set({ proxyKey: key }).where(eq(assets.id, a.id)).returning({ id: assets.id });
        if (!updated.length) await storage.deletePrefix(key).catch(() => undefined);
        else made++;
        console.log(`[job ${job.id}] preview copy of ${a.name} (${info.duration.toFixed(1)}s${info.hdr ? ", HDR" : ""}) in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
        await rm(out, { force: true });
      } catch (e) {
        skipped++;
        console.warn(`[job ${job.id}] no preview copy of ${a.name}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
  return { made, skipped };
}

/** Whether any of the project's clips still lacks a preview copy. */
export async function needsProxies(projectId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: assets.id })
    .from(assets)
    .where(and(eq(assets.projectId, projectId), inArray(assets.status, ["uploaded"]), isNull(assets.proxyKey), notLike(assets.mime, "audio/%")))
    .limit(1);
  return Boolean(row);
}
