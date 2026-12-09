import { readFile } from "node:fs/promises";
import path from "node:path";
import { config } from "@/engine/config";
import { emojiFile } from "@/engine/emoji-files";
import { BUNDLED_FONTS } from "@/engine/fonts";
import { loadTracks } from "@/engine/music";
import { soundLibrary } from "@/engine/sfx-library";
import { requireUser, route } from "@/lib/api";

/**
 * KivoEdit's own media for the editor's live preview: the music library, the sound effects and the 3D emojis, the
 * same files the worker renders with (they ship in the app image). Signed-in users only; the browser keeps them a day.
 *   /api/media/lib/music/<trackId>   /api/media/lib/sfx/<soundId>   /api/media/lib/emoji/<emojiId>
 *   /api/media/lib/font/<file>       (the caption fonts, engine/fonts.ts)
 */
export const runtime = "nodejs";

const TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
};

async function fileFor(kind: string, id: string): Promise<string | null> {
  if (kind === "music") return (await loadTracks(config.musicDir)).find((t) => t.id === id)?.path ?? null;
  if (kind === "sfx") return (await soundLibrary()).sounds.find((s) => s.id === id)?.file ?? null;
  if (kind === "emoji") return /^[a-z0-9_-]{1,40}$/.test(id) ? emojiFile(id) : null;
  if (kind === "font") return Object.values(BUNDLED_FONTS).includes(id) ? path.join(config.fontsDir, id) : null;
  return null;
}

export const GET = route(async (_req: Request, ctx: { params: Promise<{ kind: string; id: string }> }) => {
  await requireUser();
  const { kind, id } = await ctx.params;
  const file = await fileFor(kind, decodeURIComponent(id));
  // The files live in folders chosen at run time (the app image ships them): not traced into the server build.
  const body = file ? await readFile(/*turbopackIgnore: true*/ file).catch(() => null) : null;
  if (!file || !body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Content-Length": String(body.length), "Cache-Control": "private, max-age=86400" },
  });
});
