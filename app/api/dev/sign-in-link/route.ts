import { HttpError, json, route } from "@/lib/api";
import { devSignInLink } from "@/lib/email";

/**
 * GET /api/dev/sign-in-link?email=… — development only, and only while email isn't set up (no RESEND_API_KEY): the
 * sign-in link just made for that address, so the sign-in page can open it without an inbox. 404 everywhere else.
 */
export const GET = route(async (req: Request) => {
  if (process.env.NODE_ENV === "production" || process.env.RESEND_API_KEY) throw new HttpError(404, "Not found.");
  const email = new URL(req.url).searchParams.get("email") ?? "";
  const url = email ? devSignInLink(email) : null;
  if (!url) throw new HttpError(404, "No sign-in link for that address.");
  return json({ url });
});
