import { getSession } from "@/lib/api";
import { appOrigin, checkAuthRequest, issueCode, redirectWith, type AuthParams } from "@/lib/oauth";

const FIELDS = ["response_type", "client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource"] as const;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A small page in KivoEdit's colours (inline styles: the site's CSP allows them, and nothing is loaded). */
function page(title: string, body: string, status = 200, refreshTo?: string) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">${
    refreshTo ? `<meta http-equiv="refresh" content="0;url=${esc(refreshTo)}">` : ""
  }<title>${esc(title)}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f9fc;color:#151a3a;font:16px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:440px;padding:32px 24px;text-align:center}h1{font-size:22px;letter-spacing:-.02em;margin:0 0 8px}p{margin:0 0 16px;color:#5b616e}a{display:inline-block;margin-top:4px;padding:12px 20px;border-radius:12px;background:#3461d1;color:#fff;font-weight:600;text-decoration:none}</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

/** Where to send the person, as a page that moves on by itself (see POST for why this isn't a 303). */
function backTo(url: string, heading: string, note: string) {
  const host = new URL(url).host;
  return page(heading, `<h1>${esc(heading)}</h1><p>${esc(note)} Taking you back to ${esc(host)}…</p><a href="${esc(url)}">Continue to ${esc(host)}</a>`, 200, url);
}

/**
 * POST /api/oauth/authorize: the Allow / Cancel form on /oauth/authorize. Signed-in session, same-origin only, and the
 * request is validated again from the hidden fields. Allow issues a two-minute code (lib/oauth.ts).
 *
 * The answer is a short page that moves on to the app with a meta refresh, not a 303: the site's CSP has
 * form-action 'self', and Chrome applies form-action to the redirects that follow a form post, so a 303 to the app
 * (claude.ai, chatgpt.com, a localhost port) would be blocked. A refresh from a page is a new navigation, not part of
 * the form post.
 */
export async function POST(req: Request) {
  const origin = appOrigin(req);
  const from = req.headers.get("origin");
  const sameOrigin = from ? from === origin : req.headers.get("sec-fetch-site") === "same-origin";
  if (!sameOrigin) return page("Not allowed", "<h1>Not allowed</h1><p>This form only works from KivoEdit itself.</p>", 403);

  const form = await req.formData().catch(() => null);
  if (!form) return page("Something went wrong", "<h1>Something went wrong</h1><p>Go back to the app and connect again.</p>", 400);
  const p: AuthParams = {};
  for (const k of FIELDS) {
    const v = form.get(k);
    if (typeof v === "string" && v) p[k] = v;
  }
  const check = checkAuthRequest(p, origin);
  if (!check.ok) {
    if ("show" in check) return page("Can't connect this app", `<h1>Can't connect this app</h1><p>${esc(check.show)}</p>`, 400);
    return backTo(check.redirect, "Couldn't connect", "The app's request wasn't complete.");
  }

  const session = await getSession().catch(() => null);
  if (!session) {
    const again = `/oauth/authorize?${new URLSearchParams(p as Record<string, string>)}`;
    return Response.redirect(new URL(`/login?next=${encodeURIComponent(again)}`, origin), 303);
  }

  const { req: request } = check;
  if (form.get("decision") !== "allow") {
    return backTo(redirectWith(request.redirectUri, { error: "access_denied", error_description: "The person cancelled.", state: request.state, iss: origin }), "Cancelled", `${request.client.name} wasn't connected.`);
  }
  const code = issueCode(session.user.id, request);
  return backTo(redirectWith(request.redirectUri, { code, state: request.state, iss: origin }), "Connected", `${request.client.name} can now use KivoEdit.`);
}
