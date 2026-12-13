import { appOrigin, authServerMetadata, corsPreflight, OAUTH_CORS } from "@/lib/oauth";

/** GET /.well-known/oauth-authorization-server (RFC 8414): where an MCP app registers, signs the person in and gets a token. */
export function GET(req: Request) {
  return Response.json(authServerMetadata(appOrigin(req)), { headers: { ...OAUTH_CORS, "Cache-Control": "public, max-age=300" } });
}

export const OPTIONS = corsPreflight;
