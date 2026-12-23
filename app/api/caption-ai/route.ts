import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { captionAiAccess, captionAiRequest, chargeCaptionAi, generateCaptions } from "@/lib/caption-ai";
import { rateLimit } from "@/lib/ratelimit";

/**
 * POST /api/caption-ai — one Caption AI generation.
 * Order matters: session -> paid/admin entitlement (server-side, lib/caption-ai.ts) -> monthly allowance ->
 * rate limit -> AI. Unpaid accounts get 403 caption_ai_paid_only and no AI call is made for them.
 * Requires the "caption" rule in lib/ratelimit.ts (see README-INTEGRATION.md).
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const access = await captionAiAccess(user.id, user.email);
  if (!access.allowed) throw new HttpError(403, "Caption AI is included with Creator and Pro.", "caption_ai_paid_only");
  if (access.remaining !== null && access.remaining <= 0)
    throw new HttpError(429, `You've used this month's Caption AI generations on ${access.planName}. They reset next month.`, "caption_ai_limit");
  rateLimit("caption", user.id);
  const body = await parseBody(req, captionAiRequest);
  const result = await generateCaptions(body);
  await chargeCaptionAi(user.id);
  return json({ ...result, remaining: access.remaining === null ? null : access.remaining - 1 });
});
