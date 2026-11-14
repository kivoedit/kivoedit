import { z } from "zod";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { setCancelAtPeriodEnd } from "@/lib/billing";

/** POST /api/billing/cancel — { resume: false } cancels at period end; { resume: true } undoes it. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const { resume } = await parseBody(req, z.object({ resume: z.boolean().default(false) }));
  await setCancelAtPeriodEnd(user.id, !resume);
  return json({ ok: true });
});
