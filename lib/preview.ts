import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assets, projects, versions } from "@/db/schema";
import { config } from "@/engine/config";
import { emojiAvailable } from "@/engine/emoji-files";
import { loadTracks } from "@/engine/music";
import type { TrackInfo } from "@/engine/music-pick";
import { soundLibrary } from "@/engine/sfx-library";
import type { SoundFile } from "@/engine/sfx-plan";
import { shotDuration, type EDL, type EditOptions, type Word } from "@/engine/types";
import { HttpError } from "./api";
import { previewUrl } from "./storage";

/**
 * Everything the editor's live preview needs to play a version, and every change to it, in the browser
 * (components/app/preview): the edit itself, a link to each clip's preview copy (worker/proxies.ts), the words spoken
 * in each clip, the B-roll footage, the music and the sound library. Media links are same-origin (WebGL needs it).
 */

/** What the worker records about a clip after each job (worker/clip-facts.ts), in assets.meta. */
export interface ClipFacts {
  /** Engine id: a1, a2, … in upload order. */
  id: string;
  sha256: string;
  duration: number;
  width: number;
  height: number;
  /** Frames a second (absent in facts saved before it was recorded). */
  fps?: number;
  hasAudio: boolean;
  /** Words spoken in the clip (source seconds); null when it was never transcribed. */
  words: Word[] | null;
}

export interface PreviewSource {
  id: string;
  name: string;
  /** Same-origin link to the preview copy, or to the upload itself while the copy is being made. */
  url: string;
  /** False while the preview copy is being made: the upload may not play in every browser. */
  proxy: boolean;
  duration: number;
  width: number;
  height: number;
  /** Frames a second of the upload (a paused preview shows the source frame the render picks; 30 when unknown). */
  fps: number;
  hasAudio: boolean;
  /** Words spoken in it (source seconds), for captions after a trim. */
  words: Word[];
}

/** A sound the preview may play: the library entry without its server path. */
export type PreviewSound = Omit<SoundFile, "file"> & { url: string };

export interface PreviewData {
  versionId: string;
  edl: EDL;
  options: EditOptions;
  sources: PreviewSource[];
  /** B-roll footage by storage key. */
  broll: Record<string, string>;
  /** A track plays from musicBase + its id; the library's index lets the editor pick "new music" itself. */
  musicBase: string;
  tracks: TrackInfo[];
  sounds: PreviewSound[];
  /** Emoji images live at emojiBase + id + ".png" ("" when the server has none). */
  emojiBase: string;
  /** Some clips have no preview copy yet (the worker is making them). */
  pending: boolean;
}

/** The worker's file paths stay on the server (B-roll keeps a marker that it has footage). */
export const withoutServerPaths = (edl: EDL): EDL => ({
  ...edl,
  music: edl.music ? { ...edl.music, file: "" } : edl.music,
  broll: edl.broll?.map((b) => ({ ...b, file: b.file ? "kept" : undefined })),
});

/** Each clip's words in source time, rebuilt from the version's own captions (versions made before clip facts existed). */
export function wordsFromEdl(edl: EDL): Map<string, Word[]> {
  const out = new Map<string, Word[]>();
  const speedOf = new Map<string, number>();
  for (const s of edl.shots) speedOf.set(s.assetId, s.speed || 1);
  for (const w of edl.words ?? []) {
    const list = out.get(w.assetId) ?? [];
    const len = (w.end - w.start) * (speedOf.get(w.assetId) ?? 1);
    if (!list.some((x) => Math.abs(x.start - w.src) < 0.01)) list.push({ text: w.text, start: w.src, end: w.src + len });
    out.set(w.assetId, list);
  }
  for (const list of out.values()) list.sort((a, b) => a.start - b.start);
  return out;
}

export async function previewData(versionId: string, userId: string): Promise<PreviewData> {
  const [row] = await db
    .select({ edl: versions.edl, options: versions.options, projectId: versions.projectId, userId: projects.userId })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(eq(versions.id, versionId));
  if (!row || row.userId !== userId) throw new HttpError(404, "Version not found.");
  const edl = row.edl as EDL;
  const rows = await db
    .select({ name: assets.name, key: assets.key, proxyKey: assets.proxyKey, meta: assets.meta })
    .from(assets)
    .where(and(eq(assets.projectId, row.projectId), eq(assets.status, "uploaded")))
    .orderBy(asc(assets.position));

  const fallbackWords = wordsFromEdl(edl);
  const known = new Map((edl.sources ?? []).map((s) => [s.id, s]));
  const sources: PreviewSource[] = await Promise.all(
    rows.map(async (r, i) => {
      const id = `a${i + 1}`;
      const facts = r.meta as ClipFacts | null;
      const s = known.get(id);
      return {
        id,
        name: r.name,
        url: await previewUrl(r.proxyKey ?? r.key),
        proxy: Boolean(r.proxyKey),
        duration: facts?.duration ?? s?.duration ?? 0,
        width: facts?.width ?? s?.width ?? 0,
        height: facts?.height ?? s?.height ?? 0,
        fps: facts?.fps ?? s?.fps ?? 30,
        hasAudio: facts?.hasAudio ?? s?.hasAudio ?? true,
        words: facts?.words ?? fallbackWords.get(id) ?? [],
      };
    }),
  );

  const broll: Record<string, string> = {};
  for (const b of edl.broll ?? []) if (b.key && !broll[b.key]) broll[b.key] = await previewUrl(b.key);

  const [lib, library] = await Promise.all([soundLibrary().catch(() => null), loadTracks(config.musicDir).catch(() => [])]);
  const tracks: TrackInfo[] = library.map((t) => ({ id: t.id, title: t.title, moods: t.moods, bpm: t.bpm, offset: t.offset, duration: t.duration }));
  const sounds: PreviewSound[] = (lib?.sounds ?? []).map(({ file: _file, ...s }) => ({ ...s, url: `/api/media/lib/sfx/${encodeURIComponent(s.id)}` }));

  const clean = withoutServerPaths(edl);
  return {
    versionId,
    edl: clean,
    options: row.options as EditOptions,
    sources,
    broll,
    musicBase: "/api/media/lib/music/",
    tracks,
    sounds,
    emojiBase: emojiAvailable() ? "/api/media/lib/emoji/" : "",
    pending: sources.some((s) => !s.proxy) && edl.shots.some((sh) => shotDuration(sh) > 0),
  };
}
