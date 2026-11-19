import { HttpError, json, requireUser, route } from "@/lib/api";
import { runSetupChecks } from "@/lib/setup-checks";

/** GET /api/dev/setup — live integration checks for the Setup page (development only; never returns secrets). */
export const GET = route(async () => {
  if (process.env.NODE_ENV === "production") throw new HttpError(404, "Not found.");
  await requireUser();
  return json({ checks: await runSetupChecks() });
});
