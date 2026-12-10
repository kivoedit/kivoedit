import { NextResponse, type NextRequest } from "next/server";
import { isFounderEmail } from "@/lib/access";
import { getSession } from "@/lib/api";
import { isAdmin } from "@/lib/reviews";

/** The cookie proxy.ts checks to send a founder from / to the new home page (/v3). */
const PREVIEW_COOKIE = "kivo_v3";

/**
 * GET /api/preview?v3=1 turns the new home page on at / for this browser; ?v3=0 turns it off. Only signed-in founders
 * and admins (FOUNDER_EMAILS, ADMIN_EMAILS) can turn it on. The page itself isn't secret (it's at /v3, unlisted): the
 * switch only keeps visitors on the old home page until the new one is ready.
 */
export async function GET(req: NextRequest) {
  const done = NextResponse.redirect(new URL("/", req.url));
  done.headers.set("Cache-Control", "private, no-store");
  if (req.nextUrl.searchParams.get("v3") === "0") {
    done.cookies.delete(PREVIEW_COOKIE);
    return done;
  }
  const email = (await getSession().catch(() => null))?.user.email;
  if (!email) return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent("/api/preview?v3=1")}`, req.url));
  if (!isFounderEmail(email) && !isAdmin(email)) return NextResponse.json({ error: "Previews are for the KivoEdit team." }, { status: 403 });
  done.cookies.set(PREVIEW_COOKIE, "1", { path: "/", maxAge: 60 * 60 * 24 * 90, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return done;
}
