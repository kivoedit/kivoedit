import { json, requireUser, route } from "@/lib/api";
import { stopJob } from "@/lib/job-stop";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/jobs/:id/stop: the editor's Stop button. 200 when it stopped at once (still queued), 202 while it stops. */
export const POST = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("edit", user.id);
  const { id } = await ctx.params;
  const r = await stopJob(id, user.id);
  return json(r, r.state === "stopped" ? 200 : 202);
});
