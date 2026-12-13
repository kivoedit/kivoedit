import Link from "next/link";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";

/** The new site's 404: Kivo looking a little lost, and the two places most people meant to go. */
export function SiteNotFound() {
  return (
    <section aria-labelledby="nf-h" className="px-5 pb-16 pt-10 sm:pb-24 sm:pt-16">
      <div className="relative mx-auto max-w-[760px] overflow-hidden rounded-[36px] bg-gradient-to-b from-[#eef5ff] to-[#d6e8ff] px-6 pb-0 pt-14 text-center sm:rounded-[44px] sm:pt-16">
        <p className="tag tag-blue">🧶 Error 404</p>
        <h1 id="nf-h" className="mx-auto mt-4 max-w-[12em] font-display text-[clamp(36px,6vw,64px)] font-black leading-[1.02] tracking-[-0.045em] text-ink">
          Kivo can&rsquo;t find that page
        </h1>
        <p className="mx-auto mt-4 max-w-[28rem] text-[16.5px] leading-relaxed text-fog">The link may be old, or the page moved. Everything else is right where you left it.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <Link href="/" className="pill pill-ink pill-lg">
            Go home <IconArrowRight className="size-4" />
          </Link>
          <Link href="/templates" className="pill pill-white pill-lg">
            See the styles
          </Link>
        </div>
        <div className="mt-10 flex items-end justify-center gap-[clamp(4px,1.6vw,14px)]" aria-hidden>
          <Kivo character="snip" mood="think" size="clamp(56px, 11vw, 92px)" />
          <Kivo character="kivo" mood="oops" size="clamp(88px, 17vw, 140px)" nap={false} />
          <Kivo character="cap" mood="think" size="clamp(56px, 11vw, 92px)" />
        </div>
      </div>
    </section>
  );
}
