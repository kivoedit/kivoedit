import { z } from "zod";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { startCheckout, startTrialCheckout } from "@/lib/billing";

/** POST /api/billing/checkout — hosted checkout URL for a plan, or for the $1 trial (new members only). */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const body = await parseBody(
    req,
    z.object({ plan: z.enum(["trial", "agent", "creator", "pro"]), interval: z.enum(["month", "year"]).default("month"), currency: z.enum(["usd", "inr"]).default("usd") }),
  );
  if (body.plan === "trial") return json(await startTrialCheckout(user));
  return json(await startCheckout(user, body.plan, body.interval, body.currency));
});
