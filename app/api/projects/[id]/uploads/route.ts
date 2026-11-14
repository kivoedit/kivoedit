import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assets } from "@/db/schema";
import { addUploads, FileSpec } from "@/lib/actions";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { activeJob, getOwnedProject } from "@/lib/projects";
import { storage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/projects/:id/uploads — register clips, get one signed upload URL per file. */
export const POST = route(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const { id } = await ctx.params;
  const { files } = await parseBody(req, z.object({ files: z.array(FileSpec).min(1).max(30) }));
  return json({ uploads: await addUploads(user.id, id, files) });
});

/** DELETE /api/projects/:id/uploads?assetId=… — remove a clip before the first edit. */
export const DELETE = route(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const project = await getOwnedProject(id, user.id);
  if (project.currentVersionId) throw new HttpError(400, "Clips can't be removed after the first edit.");
  const assetId = new URL(req.url).searchParams.get("assetId");
  if (!assetId) throw new HttpError(400, "assetId is required.");
  if (await activeJob(id)) throw new HttpError(409, "Wait for the current edit to finish.");
  const [removed] = await db.delete(assets).where(and(eq(assets.id, assetId), eq(assets.projectId, id))).returning({ key: assets.key });
  if (removed) await storage.deletePrefix(removed.key).catch(() => {});
  return json({ ok: true });
});
