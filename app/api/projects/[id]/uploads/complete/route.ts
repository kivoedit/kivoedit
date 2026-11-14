import { z } from "zod";
import { completeUploads } from "@/lib/actions";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/projects/:id/uploads/complete — confirm the files really arrived in storage. */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const { id } = await ctx.params;
  const { assetIds } = await parseBody(req, z.object({ assetIds: z.array(z.string()).max(30).optional() }));
  return json(await completeUploads(user.id, id, assetIds));
});
