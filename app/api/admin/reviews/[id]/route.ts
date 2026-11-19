import { z } from "zod";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { isAdmin, REVIEW_STATUSES, setReviewStatus } from "@/lib/reviews";

/** PATCH /api/admin/reviews/:id { status }: approve or hide a review (ADMIN_EMAILS only). */
export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  if (!isAdmin(user.email)) throw new HttpError(403, "Admins only.");
  const { id } = await ctx.params;
  const { status } = await parseBody(req, z.object({ status: z.enum(REVIEW_STATUSES) }));
  await setReviewStatus(id, status);
  return json({ ok: true });
});
