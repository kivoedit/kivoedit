import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/** Set while this browser has a session cookie, so cached pages can show "Open app" (app/layout.tsx). No user data. */
const SIGNED_IN = "kivo_in";
/** Set by /api/preview?v3=1 for founders: / goes to the new home page. */
const PREVIEW = "kivo_v3";

/**
 * - /: founders previewing the new home page (the kivo_v3 cookie) are sent to /v3. A redirect, not a rewrite, so no
 *   cache in front of the site could ever serve the preview as everyone's home page.
 * - /app: first line of authorization: no session cookie → straight to sign-in, before any /app page runs. It only
 *   checks that the cookie exists (fast, no database); every page and API route still validates the session itself
 *   (lib/page-auth.ts, lib/api.ts), and every query is scoped to the signed-in user.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    if (request.cookies.get(PREVIEW)?.value !== "1") return NextResponse.next();
    const v3 = request.nextUrl.clone();
    v3.pathname = "/v3";
    const res = NextResponse.redirect(v3);
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }
  if (getSessionCookie(request)) {
    const res = NextResponse.next();
    if (!request.cookies.has(SIGNED_IN))
      res.cookies.set(SIGNED_IN, "1", { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return res;
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  const res = NextResponse.redirect(login);
  if (request.cookies.has(SIGNED_IN)) res.cookies.delete(SIGNED_IN);
  return res;
}

export const config = { matcher: ["/", "/app/:path*"] };
