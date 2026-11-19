import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * First line of authorization: no session cookie → straight to sign-in, before any /app page runs.
 * It only checks that the cookie exists (fast, no database); every page and API route still validates the session
 * itself (lib/page-auth.ts, lib/api.ts), and every query is scoped to the signed-in user.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/app/:path*"] };
