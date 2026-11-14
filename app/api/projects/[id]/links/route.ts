import { z } from "zod";
import { addLinks } from "@/lib/actions";
import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/projects/:id/links — add video links (Drive, Dropbox, direct files). The worker downloads them. */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  rateLimit("write", user.id);
  const { id } = await ctx.params;
  const body = await parseBody(req, z.object({ urls: z.array(z.string().url().max(2000)).min(1).max(10), rightsConfirmed: z.boolean() }));
  if (!body.rightsConfirmed) throw new HttpError(400, "Please confirm you own these videos or have permission to use them.");
  return json({ links: await addLinks(user.id, id, body.urls) });
});
