import { z } from "zod";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { startCheckout } from "@/lib/billing";

/** POST /api/billing/checkout — hosted checkout URL for new subscribers, or an in-place plan change. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const body = await parseBody(req, z.object({ plan: z.enum(["agent", "creator", "pro"]), interval: z.enum(["month", "year"]).default("month"), currency: z.enum(["usd", "inr"]).default("usd") }));
  return json(await startCheckout(user, body.plan, body.interval, body.currency));
});
