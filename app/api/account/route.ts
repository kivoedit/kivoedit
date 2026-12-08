import { z } from "zod";
import { deleteAccount } from "@/lib/account";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/**
 * DELETE /api/account — { confirm: "<the account's email address>" } deletes the account for good: any paid plan is
 * cancelled at once, then every video, clip and setting is deleted (lib/account.ts). The client signs out afterwards.
 */
export const DELETE = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const { confirm } = await parseBody(req, z.object({ confirm: z.string().trim().max(320) }));
  if (confirm.toLowerCase() !== user.email.toLowerCase()) throw new HttpError(400, "Type your account's email address exactly to confirm.", "confirm");
  const result = await deleteAccount(user.id);
  return json({ ok: true, ...result });
});
