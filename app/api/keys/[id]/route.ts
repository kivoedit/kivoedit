import { json, requireUser, route } from "@/lib/api";
import { revokeApiKey } from "@/lib/apikeys";

/** DELETE /api/keys/:id — revoke a key. Connected AI clients stop working immediately. */
export const DELETE = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  await revokeApiKey(user.id, id);
  return json({ ok: true });
});
