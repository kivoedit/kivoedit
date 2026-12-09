import { addReferenceUpload, FileSpec } from "@/lib/actions";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/**
 * POST /api/projects/:id/reference — "Edit like this video": a signed upload URL for the reference video. PUT the
 * file there, then pass the returned key as `reference` to /generate. Only its style is used, never its footage.
 */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const { id } = await ctx.params;
  const file = await parseBody(req, FileSpec);
  return json(await addReferenceUpload(user.id, id, file));
});
