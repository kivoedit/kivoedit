import Link from "next/link";
import { FORMATS, type Format } from "@/lib/formats";
import { IconArrowRight } from "../icons";
import { clipById, type ShowcaseClip } from "../marketing/showcase-data";
import { LoopVideo } from "./LoopVideo";
import { SectionHead } from "./SectionHead";

/** The designed looks, in gallery order. Each card is a real KivoEdit edit (npm run showcase) of free stock footage. */
const LOOKS = ["depth", "slam", "gold", "halo", "studio", "explainer", "ribbon", "collage"];

/**
 * One card per style: the clip plays while it's on screen (at most six at once, components/site/LoopVideo.tsx) and the
 * card opens the composer with that style picked. A style shows a "New" badge while `NEW` lists it.
 */
const NEW = new Set<string>();

export function StyleGallery() {
  const cards = LOOKS.map((id) => FORMATS.find((f) => f.id === id))
    .map((f) => (f?.clip ? { f, clip: clipById(f.clip) } : null))
    .filter((c): c is { f: Format; clip: ShowcaseClip } => Boolean(c?.clip));
  return (
    <section id="styles" className="scroll-mt-24 px-5 py-20 sm:py-28">
      <div className="mx-auto max-w-[1180px]">
        <SectionHead eyebrow="Styles" title="Pick a look. Kivo does the rest." sub="Each style is a whole recipe: the cut, captions, graphics and sound. Every video here is a real KivoEdit edit." />
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {cards.map(({ f, clip }) => (
            <li key={f.id} className="group relative aspect-[9/16] overflow-hidden rounded-[22px] bg-night-4 shadow-[0_1px_2px_rgb(12_12_12/0.06)] sm:rounded-[26px]">
              <LoopVideo src={clip.src} poster={clip.poster} playLabel={`Play the ${f.label} example`} className="transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]" />
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              {NEW.has(f.id) && <span className="tag tag-blue absolute left-3 top-3 z-[6]">New</span>}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[6] p-3.5 text-left sm:p-4">
                <p className="font-display text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[22px]">{f.label}</p>
                <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/80 sm:text-[13.5px]">{f.blurb}</p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100 max-lg:hidden">
                  Use this style <IconArrowRight className="size-3.5" />
                </span>
              </div>
              <Link href={`/app?format=${f.id}`} className="absolute inset-0 z-[5] rounded-[inherit]" aria-label={`Make a video in the ${f.label} style`} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
