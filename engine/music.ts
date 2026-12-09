import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { TrackInfo } from "./music-pick";

export { beatGrid, chooseMusicStart, chooseTrack, pickForEdit, pickTrack, type ChosenMusic, type TrackInfo } from "./music-pick";

/**
 * Music library = assets/music/manifest.json + audio files.
 * Only add tracks you have a license for. `offset` = time of the first downbeat, `bpm` = tempo (constant-tempo tracks).
 */
const TrackSchema = z.object({
  id: z.string(),
  file: z.string(),
  title: z.string(),
  moods: z.array(z.string()),
  bpm: z.number().min(40).max(220),
  offset: z.number().min(0).default(0),
  duration: z.number().positive(),
  license: z.string(),
  /** Test signals for engine development. Never put into real edits unless ALLOW_DEV_MUSIC=true. */
  devOnly: z.boolean().default(false),
});
export type Track = z.infer<typeof TrackSchema> & TrackInfo & { path: string };

const isDevTrack = (t: z.infer<typeof TrackSchema>) => t.devOnly || /development only|test signal/i.test(t.license);

export async function loadTracks(dir: string): Promise<Track[]> {
  const manifest = path.join(dir, "manifest.json");
  if (!existsSync(manifest)) return [];
  const raw = JSON.parse(await readFile(manifest, "utf8")) as { tracks?: unknown[] };
  const allowDev = process.env.ALLOW_DEV_MUSIC === "true";
  const tracks: Track[] = [];
  for (const t of raw.tracks ?? []) {
    const parsed = TrackSchema.safeParse(t);
    if (!parsed.success) continue;
    if (isDevTrack(parsed.data) && !allowDev) continue;
    const p = path.resolve(dir, parsed.data.file);
    if (existsSync(p)) tracks.push({ ...parsed.data, path: p });
  }
  return tracks;
}
