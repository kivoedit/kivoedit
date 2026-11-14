import { z } from "zod";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { createApiKey, listApiKeys } from "@/lib/apikeys";

/** GET /api/keys — your MCP/API keys (prefix only). */
export const GET = route(async () => {
  const user = await requireUser();
  return json({ keys: await listApiKeys(user.id) });
});

/** POST /api/keys — create a key. The full key is shown once. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("account", user.id);
  const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1).max(60) }));
  return json(await createApiKey(user.id, name), 201);
});
