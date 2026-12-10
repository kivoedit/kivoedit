import Link from "next/link";
import { ctaLabel, START_HREF, type Offer } from "@/lib/offer";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight, IconPlay } from "../icons";
import { MascotRow } from "./MascotRow";

const chip = "inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-3.5 py-1 text-[13.5px] font-medium text-fog shadow-[inset_0_0_0_1px_var(--color-edge)]";

/**
 * The first screen: two facts in pills, the headline with Kivo and Snip in tiles inside the words, one line on what
 * KivoEdit does, three ways in, and the crew. No video and no image: it paints from the HTML and two fonts.
 */
export function Hero({ offer }: { offer: Offer }) {
  return (
    <section className="relative overflow-hidden px-5 pb-8 pt-10 text-center sm:pt-14">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <a href="#works-with" className={`${chip} pl-1.5 transition-colors hover:text-ink`}>
          <span className="tag tag-blue">New</span>
          KivoEdit inside Claude and ChatGPT
          <span aria-hidden>→</span>
        </a>
        <span className={`${chip} max-sm:hidden`}>
          <span aria-hidden className="size-2 rounded-full bg-volt" />
          AI editor for Reels, Shorts and TikTok
        </span>
      </div>

      <h1 className="mx-auto mt-7 max-w-[12em] font-display text-[clamp(42px,8.6vw,104px)] font-black leading-[1.02] tracking-[-0.045em] text-ink [text-wrap:wrap]">
        The <span className="hl-num">#1</span>{" "}
        <span className="whitespace-nowrap">
          AI{" "}
          <span className="hl-tile" style={{ background: "linear-gradient(#e9f3ff, #cfe5ff)" }}>
            <Kivo character="kivo" mood="cheer" nap={false} tap={false} />
          </span>
        </span>
        <br className="max-sm:hidden" />{" "}
        <span className="whitespace-nowrap">
          Editing{" "}
          <span className="hl-tile" style={{ background: "linear-gradient(#fff1eb, #ffd9ca)" }}>
            <Kivo character="snip" mood="snip" nap={false} tap={false} />
          </span>
        </span>{" "}
        Platform
      </h1>

      <p className="mx-auto mt-6 max-w-[34rem] text-[17px] leading-relaxed text-fog sm:text-[19px]">
        Drop in your raw clips. Kivo cuts the pauses, writes the captions, adds music and a look, and hands you a video
        that&rsquo;s ready to post.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
        <Link href={START_HREF} className="if-out pill pill-ink pill-lg">
          {ctaLabel(offer)} <IconArrowRight className="size-[18px]" />
        </Link>
        <Link href="/app" className="if-in pill pill-ink pill-lg">
          Open KivoEdit <IconArrowRight className="size-[18px]" />
        </Link>
        <a href="#styles" className="pill pill-white pill-lg">
          See the styles
        </a>
        <a href="#how" className="pill pill-ghost pill-lg max-sm:hidden">
          <IconPlay className="size-4" /> How it works
        </a>
      </div>

      <MascotRow />
    </section>
  );
}
