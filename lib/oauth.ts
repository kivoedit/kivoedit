import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * One-click sign-in for MCP apps (Claude, ChatGPT, Claude Code, Cursor…): OAuth 2.1 authorization code + PKCE with
 * dynamic client registration, so an app given just https://<app>/api/mcp finds its way here, the person signs in to
 * KivoEdit and presses Allow, and the app gets a token.
 *
 * Stateless, no tables: a registered client's id is its own signed record (name, redirect addresses, date), and an
 * authorization code is a signed, two-minute record (who, which app, where it goes back, the PKCE challenge, a one-time
 * id). Both are HMAC-SHA256 with a key derived from BETTER_AUTH_SECRET, and each kind signs under its own label, so a
 * client id can never pass as a code. The token an app gets is an ordinary KivoEdit API key (lib/apikeys.ts), named
 * after the app: it shows on the Connections page and lasts until revoked there (no refresh tokens, no expiry).
 *
 * Codes are single use through an in-memory list of spent ids (one web process today; with several, move it to
 * Postgres like lib/ratelimit.ts), on top of the two-minute expiry and PKCE (a stolen code is useless without the
 * verifier). Redirect addresses are https on any host, or http on loopback only (native apps such as Claude Code),
 * never with a fragment, and must match exactly what the app registered.
 */

export const OAUTH_SCOPE = "videos";
export const CODE_TTL_MS = 120_000;
const MAX_URIS = 10;
const MAX_URI_CHARS = 2000;
/** All of a client's redirect addresses together, which keeps its id (and the sign-in link carrying it) short enough. */
const MAX_URIS_TOTAL = 2000;
const MAX_STATE_CHARS = 1000;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The app's public origin, no trailing slash: APP_URL in production (behind the proxy), else the request's. */
export function appOrigin(req?: Request) {
  return (process.env.APP_URL || (req ? new URL(req.url).origin : "http://localhost:3100")).replace(/\/$/, "");
}

function signingKey(): Buffer {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") throw new Error("BETTER_AUTH_SECRET is not set, so MCP sign-in is off.");
  return createHmac("sha256", secret || "kivoedit-dev-only-oauth-key").update("kivoedit/oauth/v1").digest();
}

type Kind = "client" | "code";
const B64 = /^[A-Za-z0-9_-]+$/;

function seal(kind: Kind, payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", signingKey()).update(`${kind}.${body}`).digest("base64url");
  return `${body}.${mac}`;
}

function unseal<T>(kind: Kind, token: unknown): T | null {
  if (typeof token !== "string" || token.length > 8000) return null;
  const [body, mac, extra] = token.split(".");
  if (extra !== undefined || !body || !mac || !B64.test(body) || !/^[A-Za-z0-9_-]{43}$/.test(mac)) return null;
  const want = createHmac("sha256", signingKey()).update(`${kind}.${body}`).digest();
  const got = Buffer.from(mac, "base64url");
  // Canonical encoding only: a last character that differs in unused bits would decode to the same bytes.
  if (got.toString("base64url") !== mac || Buffer.from(body, "base64url").toString("base64url") !== body) return null;
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const v = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as unknown;
    return v && typeof v === "object" ? (v as T) : null;
  } catch {
    return null;
  }
}

// ---- Redirect addresses ----

/** Why an address can't be a redirect address, or null when it can. */
export function redirectUriProblem(uri: unknown): string | null {
  if (typeof uri !== "string" || !uri) return "is missing";
  if (uri.length > MAX_URI_CHARS) return `is longer than ${MAX_URI_CHARS} characters`;
  if (uri.includes("#")) return "has a fragment (#)";
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return "isn't a full URL";
  }
  if (u.username || u.password) return "has a user name or password in it";
  if (u.protocol === "https:") return null;
  if (u.protocol === "http:" && LOOPBACK.has(u.hostname)) return null;
  return "must be https, or http on localhost";
}

// ---- Registered clients ----

export interface Client {
  /** The app's name as it registered (shown on the Allow screen and as its key's name). */
  name: string;
  redirectUris: string[];
  issuedAt: number;
}
interface ClientRecord {
  v: 1;
  n: string;
  r: string[];
  t: number;
}

const cleanName = (n: unknown) =>
  (typeof n === "string" ? n : "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || "MCP app";

export type Registration =
  | { ok: true; clientId: string; client: Client }
  | { ok: false; error: "invalid_redirect_uri" | "invalid_client_metadata"; description: string };

/** RFC 7591 dynamic registration: a public client (PKCE, no secret) with its redirect addresses, as a signed id. */
export function registerClient(meta: unknown, now = Date.now()): Registration {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return { ok: false, error: "invalid_client_metadata", description: "Send the client metadata as a JSON object." };
  const m = meta as Record<string, unknown>;
  const uris = m.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0) return { ok: false, error: "invalid_redirect_uri", description: "redirect_uris must list at least one address." };
  if (uris.length > MAX_URIS) return { ok: false, error: "invalid_redirect_uri", description: `At most ${MAX_URIS} redirect_uris.` };
  for (const u of uris) {
    const problem = redirectUriProblem(u);
    if (problem) return { ok: false, error: "invalid_redirect_uri", description: `The redirect address ${problem}.` };
  }
  const list = [...new Set(uris as string[])];
  if (list.reduce((n, u) => n + u.length, 0) > MAX_URIS_TOTAL) return { ok: false, error: "invalid_redirect_uri", description: `The redirect addresses add up to more than ${MAX_URIS_TOTAL} characters.` };
  const grants = m.grant_types;
  if (grants !== undefined && (!Array.isArray(grants) || !grants.includes("authorization_code"))) return { ok: false, error: "invalid_client_metadata", description: "Only the authorization_code grant is supported." };
  const types = m.response_types;
  if (types !== undefined && (!Array.isArray(types) || !types.includes("code"))) return { ok: false, error: "invalid_client_metadata", description: "Only the code response type is supported." };
  const record: ClientRecord = { v: 1, n: cleanName(m.client_name), r: list, t: Math.floor(now / 1000) };
  return { ok: true, clientId: seal("client", record), client: { name: record.n, redirectUris: record.r, issuedAt: record.t } };
}

export function clientFromId(clientId: unknown): Client | null {
  const r = unseal<ClientRecord>("client", clientId);
  if (!r || r.v !== 1 || typeof r.n !== "string" || !Array.isArray(r.r) || !r.r.every((u) => typeof u === "string") || typeof r.t !== "number") return null;
  return { name: cleanName(r.n), redirectUris: r.r, issuedAt: r.t };
}

const clientHash = (clientId: string) => createHash("sha256").update(clientId).digest("base64url").slice(0, 22);

// ---- The authorization request ----

/** The parameters of an authorization request, as the page or the Allow form receives them. */
export type AuthParams = Partial<Record<"response_type" | "client_id" | "redirect_uri" | "state" | "code_challenge" | "code_challenge_method" | "scope" | "resource", string>>;

export interface AuthRequest {
  clientId: string;
  client: Client;
  redirectUri: string;
  state: string | null;
  codeChallenge: string;
}

export type AuthCheck =
  | { ok: true; req: AuthRequest }
  /** The app or its address can't be trusted: say so on the page, never redirect. */
  | { ok: false; show: string }
  /** The app is known and the address is its own: send the error back there. */
  | { ok: false; redirect: string };

/** The app's redirect address with the given parameters added (code, state, iss, or an error). */
export function redirectWith(redirectUri: string, params: Record<string, string | null | undefined>) {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
  return u.toString();
}

const resourceOk = (resource: string, origin: string) => {
  try {
    const r = new URL(resource);
    const o = new URL(origin);
    const host = r.host === o.host || r.host === `www.${o.host}`;
    return host && r.protocol === o.protocol && ["", "/", "/api/mcp", "/api/mcp/"].includes(r.pathname) && !r.search;
  } catch {
    return false;
  }
};

/** Validates an authorization request (RFC 6749 4.1.1 with PKCE S256 required, RFC 8707 resource). */
export function checkAuthRequest(p: AuthParams, origin: string): AuthCheck {
  const client = clientFromId(p.client_id);
  if (!client || !p.client_id) return { ok: false, show: "This app's sign-in link isn't valid. Go back to the app and connect again." };
  const redirectUri = p.redirect_uri || (client.redirectUris.length === 1 ? client.redirectUris[0]! : "");
  if (!redirectUri || !client.redirectUris.includes(redirectUri)) return { ok: false, show: "This app asked to send you to an address it didn't register, so KivoEdit stopped here." };
  const state = p.state ?? null;
  const back = (error: string, description: string): AuthCheck => ({ ok: false, redirect: redirectWith(redirectUri, { error, error_description: description, state, iss: origin }) });
  if (state !== null && state.length > MAX_STATE_CHARS) return back("invalid_request", "state is too long.");
  if (p.response_type !== "code") return back("unsupported_response_type", "Only response_type=code is supported.");
  if (p.code_challenge_method !== "S256") return back("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  if (!p.code_challenge || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge)) return back("invalid_request", "code_challenge must be a base64url SHA-256 (43 characters).");
  if (p.resource && !resourceOk(p.resource, origin)) return back("invalid_target", "This server only issues tokens for its own MCP endpoint.");
  return { ok: true, req: { clientId: p.client_id, client, redirectUri, state, codeChallenge: p.code_challenge } };
}

// ---- Codes ----

interface CodeRecord {
  v: 1;
  u: string;
  c: string;
  r: string;
  p: string;
  e: number;
  j: string;
}

/** A two-minute, single-use code for this person, this app, this redirect address and this PKCE challenge. */
export function issueCode(userId: string, req: AuthRequest, now = Date.now()): string {
  const record: CodeRecord = { v: 1, u: userId, c: clientHash(req.clientId), r: req.redirectUri, p: req.codeChallenge, e: now + CODE_TTL_MS, j: randomBytes(16).toString("base64url") };
  return seal("code", record);
}

declare global {
  var __kivoOauthSpent: Map<string, number> | undefined;
}
const spent = (globalThis.__kivoOauthSpent ??= new Map<string, number>());

export type Redemption =
  | { ok: true; userId: string; client: Client }
  | { ok: false; error: "invalid_request" | "invalid_grant" | "invalid_client"; description: string };

const s256 = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

/** RFC 6749 4.1.3 + RFC 7636: trade a code for its person, checking the app, the address and the PKCE verifier. */
export function redeemCode(p: Partial<Record<"code" | "client_id" | "redirect_uri" | "code_verifier", string>>, now = Date.now()): Redemption {
  for (const [k, v] of spent) if (v < now) spent.delete(k);
  if (!p.code) return { ok: false, error: "invalid_request", description: "code is missing." };
  if (!p.client_id) return { ok: false, error: "invalid_request", description: "client_id is missing." };
  const client = clientFromId(p.client_id);
  if (!client) return { ok: false, error: "invalid_client", description: "Unknown client_id." };
  const code = unseal<CodeRecord>("code", p.code);
  if (!code || code.v !== 1 || typeof code.e !== "number" || typeof code.j !== "string") return { ok: false, error: "invalid_grant", description: "The code isn't valid." };
  if (code.e < now) return { ok: false, error: "invalid_grant", description: "The code has expired. Connect again." };
  if (code.c !== clientHash(p.client_id)) return { ok: false, error: "invalid_grant", description: "The code was issued to another app." };
  const redirectUri = p.redirect_uri ?? (client.redirectUris.length === 1 ? client.redirectUris[0] : undefined);
  if (!redirectUri) return { ok: false, error: "invalid_request", description: "redirect_uri is missing." };
  if (redirectUri !== code.r) return { ok: false, error: "invalid_grant", description: "redirect_uri doesn't match the one the code was issued for." };
  if (!p.code_verifier) return { ok: false, error: "invalid_request", description: "code_verifier is missing (PKCE is required)." };
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(p.code_verifier) || s256(p.code_verifier) !== code.p) return { ok: false, error: "invalid_grant", description: "The PKCE code_verifier doesn't match." };
  if (spent.has(code.j)) return { ok: false, error: "invalid_grant", description: "The code was already used." };
  spent.set(code.j, code.e);
  return { ok: true, userId: code.u, client };
}

// ---- Discovery ----

/** RFC 9728: where the MCP endpoint's sign-in lives. */
export function protectedResourceMetadata(origin: string) {
  return { resource: `${origin}/api/mcp`, authorization_servers: [origin], bearer_methods_supported: ["header"], resource_name: "KivoEdit", scopes_supported: [OAUTH_SCOPE] };
}

/** RFC 8414: the authorization server's endpoints and what it supports. */
export function authServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [OAUTH_SCOPE],
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${origin}/app/connections`,
  };
}

/** Where the MCP endpoint tells an app (in its 401) to look for sign-in. */
export const resourceMetadataUrl = (origin: string) => `${origin}/.well-known/oauth-protected-resource/api/mcp`;

/** Open CORS for the public discovery, registration and token endpoints (they carry no cookies). */
export const OAUTH_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

export const corsPreflight = () => new Response(null, { status: 204, headers: OAUTH_CORS });
