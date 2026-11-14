import { rm } from "node:fs/promises";
import path from "node:path";
import { and, eq, inArray, lt, notInArray, sql as dsql } from "drizzle-orm";
import { db } from "@/db";
import { assets, jobs, projects } from "@/db/schema";
import { config as engineConfig } from "@/engine/config";
import { storage } from "./storage";

/** Days raw uploads are kept after a project's last activity (finished videos are kept until the user deletes them). */
export const rawRetentionDays = () => Math.max(1, Number(process.env.RAW_RETENTION_DAYS ?? 7));

/**
 * Delete raw clips of projects idle for longer than the retention window.
 * Projects with a running/queued job are skipped. Returns the number of projects purged.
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
    await rm(path.join(engineConfig.workDir, "work", p.id), { recursive: true, force: true }).catch(() => undefined);
    await db.update(assets).set({ status: "purged" }).where(eq(assets.projectId, p.id));
    console.log(`[retention] removed raw clips of project ${p.id}`);
  }
  return rows.length;
}

/** True when a project's original clips were removed (it can no longer be re-edited). */
export async function sourcesPurged(projectId: string): Promise<boolean> {
  const [row] = await db
    .select({ n: dsql<number>`count(*)::int` })
    .from(assets)
    .where(and(eq(assets.projectId, projectId), eq(assets.status, "purged")));
  return (row?.n ?? 0) > 0;
}
