import Link from "next/link";
import { getSession } from "@/lib/api";
import { PLANS } from "@/lib/plans";
import { Logo } from "../art";
import { ButtonLink } from "../ui";
import { NavLinks } from "./NavLinks";

/** Lime announcement strip: only things that are true today. */
function Strip() {
  const seg = (k: number) => (
    <span key={k} aria-hidden={k > 0} className="flex shrink-0 items-center gap-3 pr-8">
      <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-black not-italic text-volt">NEW</span>
      <span>12 caption fonts · Enhance finished videos · Edit from Claude, Codex &amp; Cursor · 2 free videos, no card</span>
      <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-black not-italic text-volt">AGENT PLAN ${PLANS.agent.usd.monthly}/MO</span>
    </span>
  );
  return (
    <div className="h-8 overflow-hidden bg-volt text-[12px] font-extrabold uppercase italic tracking-wide text-ink">
      <div className="flex w-max animate-rail items-center py-1.5 [animation-duration:45s]">{[0, 1, 2, 3].map(seg)}</div>
    </div>
  );
}

/** Announcement strip + floating rounded header (sticky). */
export async function Nav() {
  const session = await getSession().catch(() => null);
  return (
    <>
      <Strip />
      <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
        <nav aria-label="Main" className="mx-auto flex h-14 max-w-5xl items-center gap-3 rounded-2xl border border-edge bg-night-2/85 pl-4 pr-2 shadow-[0_12px_40px_-16px_rgb(0_0_0/0.8)] backdrop-blur-xl">
          <Logo dark />
          <div className="ml-auto hidden items-center gap-0.5 text-[13.5px] font-medium lg:flex">
            <NavLinks variant="bar" />
          </div>
          <div className="ml-auto flex items-center gap-1.5 lg:ml-2">
            {session ? (
              <ButtonLink href="/app" size="sm">
                Open Volt
              </ButtonLink>
            ) : (
              <>
                <Link href="/login" className="hidden rounded-lg px-3 py-1.5 text-[13.5px] font-medium text-snow/80 hover:text-snow sm:inline">
                  Log in
                </Link>
                <ButtonLink href="/login?next=/app" size="sm">
                  Start free
                </ButtonLink>
              </>
            )}
            <details className="relative lg:hidden">
              <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl text-snow hover:bg-white/[0.06]" aria-label="Open menu">
                <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M3 6h14M3 10h14M3 14h14" />
                </svg>
              </summary>
              <div className="absolute right-0 mt-3 w-60 rounded-2xl border border-edge bg-night-2 p-2 shadow-2xl">
                <NavLinks variant="menu" />
                {!session && (
                  <Link href="/login" className="block rounded-xl px-3 py-2.5 text-sm text-snow/85 hover:bg-white/[0.06]">
                    Log in
                  </Link>
                )}
              </div>
            </details>
          </div>
        </nav>
      </header>
    </>
  );
}
