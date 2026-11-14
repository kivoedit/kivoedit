import Link from "next/link";
import { getSession } from "@/lib/api";
import { Logo } from "../art";
import { ButtonLink } from "../ui";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/styles", label: "Styles" },
  { href: "/#connect", label: "Connect your AI" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

/** Floating dark glass navigation. */
export async function Nav() {
  const session = await getSession().catch(() => null);
  return (
    <header className="sticky top-3 z-50 px-3 sm:top-4 sm:px-6">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full border border-white/10 bg-[#0d0e0b]/70 pl-5 pr-2 shadow-[0_10px_40px_-12px_rgb(0_0_0/0.6)] backdrop-blur-xl">
        <Logo dark />
        <div className="hidden items-center gap-1 text-[14px] text-snow/70 lg:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-1.5 transition hover:bg-white/[0.06] hover:text-snow">
              {l.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {session ? (
            <ButtonLink href="/app" size="sm">
              Open Volt
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-3 py-1.5 text-sm text-snow/70 hover:text-snow sm:inline">
                Log in
              </Link>
              <ButtonLink href="/login?next=/app" size="sm">
                Try it free
              </ButtonLink>
            </>
          )}
          <details className="relative lg:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full text-snow hover:bg-white/[0.06]" aria-label="Menu">
              <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 6h14M3 10h14M3 14h14" />
              </svg>
            </summary>
            <div className="absolute right-0 mt-3 w-56 rounded-2xl border border-white/10 bg-night-2 p-2 shadow-2xl">
              {LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="block rounded-xl px-3 py-2 text-sm text-snow/85 hover:bg-white/[0.06]">
                  {l.label}
                </Link>
              ))}
              {!session && (
                <Link href="/login" className="block rounded-xl px-3 py-2 text-sm text-snow/85 hover:bg-white/[0.06]">
                  Log in
                </Link>
              )}
            </div>
          </details>
        </div>
      </nav>
    </header>
  );
}
