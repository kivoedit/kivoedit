import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assets, type Job } from "@/db/schema";
import { config as engineConfig } from "@/engine/config";
import type { EditJobResult } from "@/engine/pipeline";
import type { Word } from "@/engine/types";
import type { ClipFacts } from "@/lib/preview";
import { storage } from "@/lib/storage";

/**
 * What the editor's live preview needs from a finished job (lib/preview.ts), recorded with each saved version:
 *  - each clip's facts (its engine id a1, a2, …, size, length, sound, hash) and the words spoken in it, so the
 *    browser can rebuild captions, zooms and emojis after a trim without the worker;
 *  - the B-roll footage the edit plays, uploaded once per project (the web app can't read the worker's disk).
 * Mutates result.edl (broll[].key) before the version is stored.
 */
export async function rememberClips(job: Job, result: EditJobResult): Promise<void> {
  const rows = await db
    .select({ id: assets.id, meta: assets.meta })
    .from(assets)
    .where(and(eq(assets.projectId, job.projectId), eq(assets.status, "uploaded")))
    .orderBy(asc(assets.position));
  // Engine ids follow upload order: the job read the uploaded clips in this order (worker/process.ts: sourceFiles).
  const sources = result.edl.sources ?? [];
  const hashOf = new Map(sources.map((s, k) => [s.id, result.clipHashes[k]]));
  await Promise.all(
    rows.map(async (row, i) => {
      const id = `a${i + 1}`;
      const src = sources.find((s) => s.id === id);
      const sha256 = hashOf.get(id);
      if (!src || !sha256) return;
      const cached = path.join(engineConfig.workDir, "cache", `words-${sha256}.json`);
      const words = existsSync(cached) ? ((JSON.parse(await readFile(cached, "utf8")) as Word[]) ?? null) : null;
      const before = (row.meta ?? null) as ClipFacts | null;
      const facts: ClipFacts = {
        id,
        sha256,
        duration: src.duration,
        width: src.width,
        height: src.height,
        fps: src.fps,
        hasAudio: src.hasAudio,
        // Words found earlier stay when this job didn't need them (captions off, sound muted).
        words: words ? words.map((w) => ({ text: w.text, start: w.start, end: w.end })) : before?.sha256 === sha256 ? (before.words ?? null) : null,
      };
      if (JSON.stringify(before) !== JSON.stringify(facts)) await db.update(assets).set({ meta: facts }).where(eq(assets.id, row.id));
    }),
  );

  const broll = (result.edl.broll ?? []).filter((b) => b.file && !b.key && existsSync(b.file));
  for (const b of broll) {
    const key = `u/${job.userId}/p/${job.projectId}/broll/${createHash("sha1").update(path.basename(b.file!)).digest("hex").slice(0, 20)}${path.extname(b.file!) || ".mp4"}`;
    if ((await storage.size(key)) === null) await storage.putFile(key, b.file!, "video/mp4");
    b.key = key;
  }
}
