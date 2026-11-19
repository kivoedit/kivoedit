import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { hasFinishedVideo, myReview, ReviewInput, submitReview } from "@/lib/reviews";

/** GET /api/reviews: your review (if any), whether you can leave one yet, and your account photo (to offer showing it). */
export const GET = route(async () => {
  const user = await requireUser();
  const [mine, canReview] = await Promise.all([myReview(user.id), hasFinishedVideo(user.id)]);
  return json({ mine, canReview, photo: user.image?.startsWith("https://") ? user.image : null });
});

/** POST /api/reviews: leave (or replace) your review. It stays private until you allow it AND an admin approves it. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const input = await parseBody(req, ReviewInput);
  if (!(await hasFinishedVideo(user.id))) throw new HttpError(403, "Make your first video, then tell us how it went.");
  await submitReview(user.id, input, user.image);
  return json({ ok: true }, 201);
});
