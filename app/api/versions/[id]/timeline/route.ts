import { json, requireUser, route } from "@/lib/api";
import { editableTimeline } from "@/lib/projects";

/** GET /api/versions/:id/timeline — the exact edit of one version, for the timeline editor. */
export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json(await editableTimeline(id, user.id));
});
