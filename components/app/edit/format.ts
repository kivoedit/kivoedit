/** "1:05.3": a time on the timeline. Shared by the editor and its Edit tools (which load only when opened). */
export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
/** Row heights (px) shared by both timelines and the track labels beside them, so the labels always line up. */
export const TRACK = { ruler: 16, video: 56, gap: 6, text: 24, music: 16 } as const;
