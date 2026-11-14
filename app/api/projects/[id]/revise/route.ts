import { startRevision } from "@/lib/actions";
import { json, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/projects/:id/revise — change the edit from the chat, a quick fix or the format picker. */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("edit", user.id);
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  return json(await startRevision(user.id, id, body), 202);
});
