import Link from "next/link";
import { getSession } from "@/lib/api";
import { Logo } from "../art";
import { IconArrowRight } from "../icons";
import { NavLinks, ScrollState } from "./NavLinks";
import { NavMenu } from "./NavMenu";

const start = `/login?next=${encodeURIComponent("/app")}`;

/**
 * clippfy.pro's floating header bar, in the dropmax.io palette: a white rounded bar with a hairline border, the logo
 * on the left, the section links in the middle, sign in and the glossy blue "Try it free" on the right.
 */
export async function Nav() {
  const signedIn = Boolean(await getSession().catch(() => null));
  return (
    <header className="anim-header sticky top-0 z-50 px-3 py-[var(--nav-pad)] sm:px-4">
      <ScrollState />
      <div className="nav-pill mx-auto flex h-[var(--nav-row)] max-w-[1180px] items-center justify-between gap-4 rounded-[18px] border border-edge bg-white/90 pl-4 pr-2.5 shadow-nav backdrop-blur-xl">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <NavLinks />
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {signedIn ? (
            <Link href="/app" className="btn btn-primary btn-sm h-11 px-5">
              Open KivoEdit <IconArrowRight className="size-4" />
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden h-11 items-center rounded-[12px] px-4 text-[15px] font-medium text-fog transition hover:bg-surface hover:text-snow md:inline-flex">
                Sign in
              </Link>
              <Link href={start} className="btn btn-primary btn-sm h-11 px-5 max-sm:hidden">
                Try it free
              </Link>
            </>
          )}
          <NavMenu signedIn={signedIn} trialHref={start} />
        </div>
      </div>
    </header>
  );
}
