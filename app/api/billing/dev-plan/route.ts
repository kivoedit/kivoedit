import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";

/**
 * POST /api/billing/dev-plan — DEVELOPMENT ONLY. Switch your own plan to test limits before a payment provider is connected.
 * Disabled unless ALLOW_DEV_PLAN_SWITCH=true, and always disabled in production builds.
 */
export const POST = route(async (req: Request) => {
  if (process.env.ALLOW_DEV_PLAN_SWITCH !== "true" || process.env.NODE_ENV === "production") throw new HttpError(404, "Not found.");
  const user = await requireUser();
  const { plan } = await parseBody(req, z.object({ plan: z.enum(["free", "agent", "creator", "pro"]) }));
  await db.update(userTable).set({ plan, updatedAt: new Date() }).where(eq(userTable.id, user.id));
  return json({ ok: true, plan });
});
