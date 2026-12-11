import { json, requireUser, route } from "@/lib/api";
import { jobStatusFor } from "@/lib/job-live";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/jobs/:id: an edit's phases, time left and who's on screen (lib/job-status.ts). The editor asks every 1.5 s
 * while it works (every 15 s from a hidden tab), so it reads only the job, never the project's videos.
 */
export const GET = route(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const res = json(await jobStatusFor(id, user.id));
  res.headers.set("Cache-Control", "private, no-store");
  return res;
});
