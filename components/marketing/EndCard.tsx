import Link from "next/link";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";
import { ctaLabel, START_HREF, type Offer } from "@/lib/offer";
import { CaptionWords } from "./Signature";

/**
 * The last clip of an inner page, the way a video ends: a dark end card with a clapperboard strip, one line, the main
 * button and the crew taking a bow. Signed-in visitors get "Open KivoEdit" (the if-in / if-out classes).
 */
export function EndCard({ offer, id = "end" }: { offer: Offer; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-28 px-3 pb-10 pt-6 sm:px-5">
      <div className="crew-band relative isolate mx-auto max-w-[1180px] overflow-hidden rounded-[36px] text-center text-white shadow-[0_40px_80px_-40px_rgb(16_21_58/0.7)] sm:rounded-[44px]">
        <div aria-hidden className="clap-strip h-5 w-full" />
        <div aria-hidden className="stitched-stars -z-10 opacity-70" />
        <div className="px-6 pt-14 sm:pt-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[12px] font-bold ring-1 ring-white/15">
            🎬 <span className="font-mono tabular-nums text-white/60">00:01:00</span> That&rsquo;s a wrap
          </p>
          <h2 id={`${id}-h`} className="mx-auto mt-5 max-w-[13em] text-[clamp(34px,5vw,60px)] font-semibold leading-[1.05] tracking-[-0.04em]">
            <CaptionWords text="Your next video, edited by Kivo" />
          </h2>
          <p className="mx-auto mt-4 max-w-[30rem] text-[17px] text-white/70">Drop in the clips you already have. Kivo does the rest.</p>
          <div className="mt-8 flex justify-center">
            <Link href={START_HREF} className="if-out pill pill-white pill-lg">
              {ctaLabel(offer)} <IconArrowRight className="size-4" />
            </Link>
            <Link href="/app" className="if-in pill pill-white pill-lg">
              Open KivoEdit <IconArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-10 flex items-end justify-center gap-[clamp(4px,1.6vw,16px)]" aria-hidden>
            <Kivo character="snip" mood="cheer" size="clamp(52px, 10vw, 84px)" nap={false} />
            <Kivo character="cap" mood="cheer" size="clamp(52px, 10vw, 84px)" nap={false} />
            <Kivo character="kivo" mood="wave" size="clamp(76px, 15vw, 124px)" nap={false} />
            <Kivo character="beat" mood="cheer" size="clamp(52px, 10vw, 84px)" nap={false} />
            <Kivo character="hue" mood="cheer" size="clamp(52px, 10vw, 84px)" nap={false} />
          </div>
        </div>
      </div>
    </section>
  );
}
