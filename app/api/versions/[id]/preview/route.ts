import { json, requireUser, route } from "@/lib/api";
import { previewData } from "@/lib/preview";

/** GET /api/versions/:id/preview — what the editor's live preview needs to play this version and changes to it. */
export const GET = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  return json(await previewData(id, user.id));
});
