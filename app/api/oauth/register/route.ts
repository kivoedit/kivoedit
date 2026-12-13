import { HttpError } from "@/lib/api";
import { corsPreflight, OAUTH_CORS, OAUTH_SCOPE, registerClient } from "@/lib/oauth";
import { clientIp, rateLimit } from "@/lib/ratelimit";

const fail = (error: string, description: string, status = 400) => Response.json({ error, error_description: description }, { status, headers: { ...OAUTH_CORS, "Cache-Control": "no-store" } });

/**
 * POST /api/oauth/register (RFC 7591 dynamic client registration): an MCP app registers its redirect addresses and
 * gets a client id (a signed record, lib/oauth.ts). Public clients only: PKCE, no client secret.
 */
export async function POST(req: Request) {
  try {
    rateLimit("oauth", `ip:${clientIp(req)}`);
  } catch (e) {
    return fail("too_many_requests", e instanceof HttpError ? e.message : "Too many requests.", 429);
  }
  const text = await req.text().catch(() => "");
  if (text.length > 20_000) return fail("invalid_client_metadata", "The registration is too large.");
  let meta: unknown;
  try {
    meta = JSON.parse(text);
  } catch {
    return fail("invalid_client_metadata", "Send the client metadata as JSON.");
  }
  const r = registerClient(meta);
  if (!r.ok) return fail(r.error, r.description);
  return Response.json(
    {
      client_id: r.clientId,
      client_id_issued_at: r.client.issuedAt,
      client_name: r.client.name,
      redirect_uris: r.client.redirectUris,
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: OAUTH_SCOPE,
    },
    { status: 201, headers: { ...OAUTH_CORS, "Cache-Control": "no-store" } },
  );
}

export const OPTIONS = corsPreflight;
