import { reportError } from "@/lib/alert";
import { HttpError } from "@/lib/api";
import { createApiKey } from "@/lib/apikeys";
import { corsPreflight, OAUTH_CORS, OAUTH_SCOPE, redeemCode } from "@/lib/oauth";
import { clientIp, rateLimit } from "@/lib/ratelimit";

const NO_STORE = { ...OAUTH_CORS, "Cache-Control": "no-store", Pragma: "no-cache" };
const fail = (error: string, description: string, status = 400) => Response.json({ error, error_description: description }, { status, headers: NO_STORE });

/** The token request's parameters: form-encoded as RFC 6749 says, or JSON, which some clients send. */
async function params(req: Request): Promise<Record<string, string>> {
  const text = (await req.text().catch(() => "")).slice(0, 20_000);
  const out: Record<string, string> = {};
  if ((req.headers.get("content-type") ?? "").includes("application/json")) {
    try {
      const v = JSON.parse(text) as unknown;
      if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (typeof x === "string") out[k] = x;
    } catch {
      // falls through to the missing-parameter errors
    }
    return out;
  }
  const form = new URLSearchParams(text);
  for (const k of new Set(form.keys())) if (form.getAll(k).length === 1) out[k] = form.get(k)!;
  return out;
}

/**
 * POST /api/oauth/token: an MCP app trades its authorization code (with the PKCE verifier) for an access token, which is
 * a KivoEdit API key named after the app (lib/apikeys.ts). It lasts until revoked on the Connections page: no expiry
 * and no refresh token.
 */
export async function POST(req: Request) {
  try {
    rateLimit("oauth", `ip:${clientIp(req)}`);
  } catch (e) {
    return fail("too_many_requests", e instanceof HttpError ? e.message : "Too many requests.", 429);
  }
  const p = await params(req);
  if (!p.grant_type) return fail("invalid_request", "grant_type is missing.");
  if (p.grant_type !== "authorization_code") return fail("unsupported_grant_type", "Only the authorization_code grant is supported.");
  const r = redeemCode(p);
  if (!r.ok) return fail(r.error, r.description, r.error === "invalid_client" ? 401 : 400);
  try {
    const key = await createApiKey(r.userId, `${r.client.name} (connected)`);
    return Response.json({ access_token: key.key, token_type: "Bearer", scope: OAUTH_SCOPE }, { headers: NO_STORE });
  } catch (e) {
    reportError("oauth-token", e, "POST /api/oauth/token");
    return fail("server_error", "Couldn't finish connecting. Please try again.", 500);
  }
}

export const OPTIONS = corsPreflight;
