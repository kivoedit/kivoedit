import { appOrigin, corsPreflight, OAUTH_CORS, protectedResourceMetadata } from "@/lib/oauth";

/** GET /.well-known/oauth-protected-resource/api/mcp (RFC 9728, path-suffixed): the metadata of /api/mcp itself. */
export function GET(req: Request) {
  return Response.json(protectedResourceMetadata(appOrigin(req)), { headers: { ...OAUTH_CORS, "Cache-Control": "public, max-age=300" } });
}

export const OPTIONS = corsPreflight;
