import { editOptions, musicWanted, type PickedMusic } from "./derive";
import { clamp, seededRandom } from "./num";
import { VIBE_PRESETS, type VibePreset } from "./presets";
import { shotDuration, VIBES, type EDL, type EditOptions, type ManualEdit, type MusicChoice } from "./types";

/**
 * Choosing a track from the music library and laying its beat grid on the edit. Pure (no Node imports): the worker
 * picks with it (engine/pipeline.ts), and the editor's preview picks the very same track for "new music" without
 * asking the server (the library's index comes with the preview data, lib/preview.ts).
 */

/** A library track as the pick needs it (engine/music.ts adds the file's path on the server). */
export interface TrackInfo {
  id: string;
  title: string;
  moods: string[];
  bpm: number;
  /** Time of the first downbeat. */
  offset: number;
  duration: number;
  /** The audio file on the worker; absent in the browser. */
  path?: string;
}

export function pickTrack<T extends TrackInfo>(tracks: T[], moods: string[], random: () => number): T | null {
  if (!tracks.length) return null;
  const scored = tracks.map((t) => ({ t, score: t.moods.filter((m) => moods.includes(m)).length }));
  const best = Math.max(...scored.map((s) => s.score));
  const pool = scored.filter((s) => s.score === best).map((s) => s.t);
  return pool[Math.floor(random() * pool.length)] ?? null;
}

/** Start a few bars in (skip slow intros) when the track is long enough, always on a downbeat. */
export function chooseMusicStart(track: TrackInfo, editDuration: number): number {
  const beat = 60 / track.bpm;
  const skip = track.offset + 16 * beat;
  return skip + editDuration + 1 <= track.duration ? skip : track.offset;
}

/** Beat times on the OUTPUT timeline (0 = first frame of the edit). */
export function beatGrid(track: TrackInfo, musicStart: number, editDuration: number): number[] {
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

export interface ChosenMusic {
  music: MusicChoice;
  beats: number[];
  beatInterval: number;
}

/**
 * Pick the track deterministically from (musicSeed, vibe), so revisions keep the same song unless asked. `avoid`: the
 * track playing now, for "new music" (skipped whenever the library has another).
 */
export function chooseTrack(tracks: TrackInfo[], options: EditOptions, preset: VibePreset, avoid?: string): ChosenMusic | null {
  if (options.music !== "auto") return null;
  const pool = avoid && tracks.some((t) => t.id !== avoid) ? tracks.filter((t) => t.id !== avoid) : tracks;
  // A template's music feel ("phonk" for a car edit) narrows the pick to tracks with that mood, when there are any.
  const feel = options.musicMood ? pool.filter((t) => t.moods.includes(options.musicMood!)) : [];
  const moods = options.musicMood ? [options.musicMood, ...preset.musicMoods] : preset.musicMoods;
  const track = pickTrack(feel.length ? feel : pool, moods, seededRandom(options.musicSeed * 104729 + VIBES.indexOf(options.vibe)));
  if (!track) return null;
  const start = chooseMusicStart(track, options.length);
  return {
    music: { trackId: track.id, file: track.path ?? "", start, volume: preset.musicVolume, duck: preset.keepSpeech, bpm: track.bpm },
    beats: beatGrid(track, start, options.length),
    beatInterval: 60 / track.bpm,
  };
}

/**
 * The track a hand edit asks for (musicWanted): "new music" moves the seed on, music turned back on picks again, both
 * over the length the new cut will have. Undefined: no track wanted; null: the library has nothing to give.
 */
export function pickForEdit(tracks: TrackInfo[], previous: Pick<EDL, "music" | "shots">, options: EditOptions, edit: ManualEdit): PickedMusic | null | undefined {
  const wanted = musicWanted(previous, edit);
  if (!wanted) return undefined;
  const o = editOptions(options, edit);
  const total = (edit.shots ?? previous.shots).reduce((s, x) => s + shotDuration(x), 0);
  const preset = VIBE_PRESETS[o.vibe];
  const m = chooseTrack(tracks, { ...o, musicSeed: o.musicSeed + (wanted === "reroll" ? 1 : 0), music: "auto", length: clamp(Math.round(total), 5, 180) }, preset, wanted === "reroll" ? previous.music?.trackId : undefined);
  return m ? { music: m.music, beats: m.beats, originalAudioVolume: preset.originalAudioVolume } : null;
}
