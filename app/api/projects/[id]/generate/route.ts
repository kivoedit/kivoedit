import { startGeneration, type GenerateInput } from "@/lib/actions";
import { json, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/projects/:id/generate — start the AI edit (prompt + style/format/length or "auto"). */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("edit", user.id);
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as GenerateInput;
  const { jobId } = await startGeneration(user.id, id, body);
  return json({ jobId }, 202);
});
