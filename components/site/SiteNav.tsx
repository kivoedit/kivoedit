import Link from "next/link";
import { ctaLabel, START_HREF, type Offer } from "@/lib/offer";
import { LogoMark } from "../art";
import { SiteMenu } from "./SiteMenu";

/**
 * Where the menu goes: the pages, and the home page's "How it works" (on the home page itself that link only scrolls).
 * "Styles" is the templates page: /styles was once sent there permanently and browsers remember that.
 */
export const SITE_LINKS: Array<[string, string]> = [
  ["/templates", "Styles"],
  ["/#how", "How it works"],
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
];

/**
 * The floating black pill: the logo, Menu, and the main button. No session is read here, so pages stay cached: the
 * "Open app" button replaces "Try it free" through html[data-in] (app/layout.tsx), before the first paint.
 */
export function SiteNav({ offer }: { offer: Offer }) {
  const cta = ctaLabel(offer);
  return (
    <header className="sticky top-0 z-50 px-3 pt-3">
      <div className="relative mx-auto flex h-[58px] max-w-[760px] items-center justify-between gap-2 rounded-full bg-ink pl-2.5 pr-2 text-white shadow-[0_1px_0_rgb(255_255_255/0.08)_inset,0_18px_40px_-18px_rgb(12_12_12/0.55)]">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-full pl-1 pr-2" aria-label="KivoEdit home">
          <LogoMark invert className="size-8" />
          <span className="font-display text-[20px] font-extrabold leading-none tracking-[-0.03em]">KivoEdit</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center md:flex">
          {SITE_LINKS.map(([href, label]) => (
            <a key={href} href={href} className="rounded-full px-3.5 py-2 text-[14.5px] font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white">
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <SiteMenu links={SITE_LINKS} cta={cta} />
          <Link href={START_HREF} className="if-out pill pill-white pill-sm">
            {cta}
          </Link>
          <Link href="/app" className="if-in pill pill-white pill-sm">
            Open app
          </Link>
        </div>
      </div>
    </header>
  );
}
