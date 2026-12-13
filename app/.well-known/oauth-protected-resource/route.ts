import { appOrigin, corsPreflight, OAUTH_CORS, protectedResourceMetadata } from "@/lib/oauth";

/**
 * GET /.well-known/oauth-protected-resource (RFC 9728): tells an MCP app that /api/mcp signs in with KivoEdit's own
 * authorization server. The MCP endpoint's 401 points to the path-suffixed copy (./api/mcp); both answer the same.
 */
export function GET(req: Request) {
  return Response.json(protectedResourceMetadata(appOrigin(req)), { headers: { ...OAUTH_CORS, "Cache-Control": "public, max-age=300" } });
}

export const OPTIONS = corsPreflight;
