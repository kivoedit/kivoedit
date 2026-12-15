import Link from "next/link";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { Logo } from "../art";
import { IconArrowRight } from "../icons";
import { NavLinks, ScrollState } from "./NavLinks";
import { NavMenu } from "./NavMenu";

/**
 * The floating header bar: a white rounded bar with a hairline border, the logo on the left, the section links in the
 * middle, sign in and the glossy blue "Start for $1" (the trial) on the right.
 *
 * The page is cached and served the same to everyone (no session lookup per visit), so a signed-in visitor's "Open
 * KivoEdit" is picked by CSS: .if-in / .if-out follow html[data-in], set before the first paint (app/layout.tsx).
 */
export function Nav() {
  return (
    <header className="anim-header sticky top-0 z-50 px-3 py-[var(--nav-pad)] sm:px-4">
      <ScrollState />
      <div className="nav-pill mx-auto flex h-[var(--nav-row)] max-w-[1180px] items-center justify-between gap-4 rounded-[18px] border border-edge bg-white/90 pl-4 pr-2.5 shadow-nav backdrop-blur-xl">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <NavLinks />
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/app" className="if-in btn btn-primary btn-sm h-11 px-5">
            Open KivoEdit <IconArrowRight className="size-4" />
          </Link>
          <Link href="/login" className="if-out hidden h-11 items-center rounded-[12px] px-4 text-[15px] font-medium text-fog transition hover:bg-surface hover:text-snow md:inline-flex">
            Sign in
          </Link>
          <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-sm h-11 px-5 max-sm:hidden">
            {TRIAL_CTA}
          </Link>
          <NavMenu trialHref={TRIAL_HREF} />
        </div>
      </div>
    </header>
  );
}
