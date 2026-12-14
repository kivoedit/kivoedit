import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/** Set while this browser has a session cookie, so cached pages can show "Open app" (app/layout.tsx). No user data. */
const SIGNED_IN = "kivo_in";
/**
 * /app: first line of authorization: no session cookie → straight to sign-in, before any /app page runs. It only
 * checks that the cookie exists (fast, no database); every page and API route still validates the session itself
 * (lib/page-auth.ts, lib/api.ts), and every query is scoped to the signed-in user.
 */
export function proxy(request: NextRequest) {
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

export const config = { matcher: ["/app/:path*"] };
