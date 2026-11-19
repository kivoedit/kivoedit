import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { addImportedReview, ImportedReviewInput, isAdmin, listAllReviews } from "@/lib/reviews";

/** GET /api/admin/reviews: every review, newest first (ADMIN_EMAILS only). */
export const GET = route(async () => {
  const user = await requireUser();
  if (!isAdmin(user.email)) throw new HttpError(403, "Admins only.");
  return json({ reviews: await listAllReviews() });
});

/** POST /api/admin/reviews: add a real review you received elsewhere (WhatsApp, email, X), with their permission. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  if (!isAdmin(user.email)) throw new HttpError(403, "Admins only.");
  await addImportedReview(await parseBody(req, ImportedReviewInput));
  return json({ ok: true }, 201);
});
