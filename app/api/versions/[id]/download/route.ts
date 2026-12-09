import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { projects, versions } from "@/db/schema";
import { HttpError, requireUser, route } from "@/lib/api";
import { storage } from "@/lib/storage";

/** GET /api/versions/:id/download — redirect to a short-lived signed download URL. */
export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const [row] = await db
    .select({ key: versions.outputKey, number: versions.number, userId: projects.userId, title: projects.title })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(eq(versions.id, id));
  if (!row || row.userId !== user.id) throw new HttpError(404, "Video not found.");
  const safe = row.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 50) || "kivoedit-video";
  const url = await storage.presignGet(row.key, { expiresSec: 600, downloadName: `${safe}-v${row.number}.mp4` });
  return NextResponse.redirect(url, 302);
});
