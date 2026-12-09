import { isLocalStorage, openRange, verifyPreviewSignature } from "@/lib/storage";

/**
 * Preview media from the bucket on this app's origin (lib/storage.ts: previewUrl): the editor's preview draws video
 * with WebGL, which only reads same-origin video. Range requests pass straight through, so seeking stays quick. Signed
 * and short-lived like the bucket's own links; development serves files through /api/storage instead.
 */
export const runtime = "nodejs";

type Ctx = { params: Promise<{ key: string[] }> };

export async function GET(req: Request, ctx: Ctx) {
  if (isLocalStorage()) return new Response("Not found", { status: 404 });
  const { key: parts } = await ctx.params;
  const key = parts.map(decodeURIComponent).join("/");
  const url = new URL(req.url);
  if (!verifyPreviewSignature(key, url.searchParams.get("exp"), url.searchParams.get("sig"))) return new Response("Invalid or expired link", { status: 403 });
  const range = req.headers.get("range");
  const res = await openRange(key, range && /^bytes=\d*-\d*$/.test(range) ? range : null);
  if (!res) return new Response("Not found", { status: range ? 416 : 404 });
  return new Response(res.body, { status: res.status, headers: res.headers });
}
