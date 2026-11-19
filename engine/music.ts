import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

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
export type Track = z.infer<typeof TrackSchema> & { path: string };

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

export function pickTrack(tracks: Track[], moods: string[], random: () => number): Track | null {
  if (!tracks.length) return null;
  const scored = tracks.map((t) => ({ t, score: t.moods.filter((m) => moods.includes(m)).length }));
  const best = Math.max(...scored.map((s) => s.score));
  const pool = scored.filter((s) => s.score === best).map((s) => s.t);
  return pool[Math.floor(random() * pool.length)] ?? null;
}

/** Start a few bars in (skip slow intros) when the track is long enough, always on a downbeat. */
export function chooseMusicStart(track: Track, editDuration: number): number {
  const beat = 60 / track.bpm;
  const skip = track.offset + 16 * beat;
  return skip + editDuration + 1 <= track.duration ? skip : track.offset;
}

/** Beat times on the OUTPUT timeline (0 = first frame of the edit). */
export function beatGrid(track: Track, musicStart: number, editDuration: number): number[] {
  const beat = 60 / track.bpm;
  const beats: number[] = [];
  const k0 = Math.ceil((musicStart - track.offset) / beat - 1e-6);
  for (let k = Math.max(0, k0); ; k++) {
    const t = track.offset + k * beat - musicStart;
    if (t > editDuration + 2) break;
    if (t >= 0) beats.push(Math.round(t * 1000) / 1000);
  }
  return beats;
}
