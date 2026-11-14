import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { newId } from "@/lib/id";
import { storage } from "@/lib/storage";

/** GET /api/projects — the signed-in user's projects, newest first. */
export const GET = route(async () => {
  const user = await requireUser();
  const rows = await db.select().from(projects).where(eq(projects.userId, user.id)).orderBy(desc(projects.updatedAt)).limit(200);
  const list = await Promise.all(
    rows.map(async (p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      updatedAt: p.updatedAt,
      thumbUrl: p.thumbKey ? await storage.presignGet(p.thumbKey, { expiresSec: 6 * 3600 }) : null,
    })),
  );
  return json({ projects: list });
});

/** POST /api/projects — create an empty draft project. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const body = await parseBody(req, z.object({ title: z.string().trim().min(1).max(100).optional() }));
  const id = newId("p");
  await db.insert(projects).values({ id, userId: user.id, title: body.title ?? "Untitled video" });
  return json({ id }, 201);
});
