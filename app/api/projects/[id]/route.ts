import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects, versions } from "@/db/schema";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { activeJob, getOwnedProject, projectDetail } from "@/lib/projects";
import { storage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/projects/:id — project, versions, chat, current job (polled by the editor). */
export const GET = route(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json(await projectDetail(id, user.id));
});

/** PATCH /api/projects/:id — rename, or switch the current version. */
export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const { id } = await ctx.params;
  await getOwnedProject(id, user.id);
  const body = await parseBody(req, z.object({ title: z.string().trim().min(1).max(100).optional(), currentVersionId: z.string().max(64).optional() }));
  let version: { id: string; thumbKey: string | null } | undefined;
  if (body.currentVersionId) {
    [version] = await db
      .select({ id: versions.id, thumbKey: versions.thumbKey })
      .from(versions)
      .where(and(eq(versions.id, body.currentVersionId), eq(versions.projectId, id)));
    if (!version) throw new HttpError(404, "Version not found.");
  }
  await db
    .update(projects)
    .set({
      ...(body.title ? { title: body.title } : {}),
      ...(version ? { currentVersionId: version.id, ...(version.thumbKey ? { thumbKey: version.thumbKey } : {}) } : {}),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id));
  return json({ ok: true });
});

/** DELETE /api/projects/:id — delete the project and all its files. */
export const DELETE = route(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await getOwnedProject(id, user.id);
  if (await activeJob(id)) throw new HttpError(409, "Wait for the current edit to finish before deleting.");
  await storage.deletePrefix(`u/${user.id}/p/${id}/`);
  await db.delete(projects).where(eq(projects.id, id));
  return json({ ok: true });
});
