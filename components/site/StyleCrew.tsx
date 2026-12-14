import Link from "next/link";
import { PRO_STYLES } from "@/lib/styles";
import { STYLE_BUDDIES, type BuddyId } from "../brand/buddy-art";
import { CREW_EMOJI } from "../brand/crew";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";
import { ShowcaseVideo } from "../marketing/media";
import { clipById } from "../marketing/showcase-data";

/**
 * The designed styles. Each card plays that style's own edit (a different video for every style, cut in that style,
 * scripts/build-showcase.ts), with its knitted friend sitting on the label and holding up its emoji. "AI decides",
 * with Kivo, comes first. A card opens the composer with that style picked. On phones the cards are a shelf to swipe;
 * wider screens show them all. Videos load only near the screen and play only while visible (ShowcaseVideo).
 * `className` adds to the section's (room below it, where the next section brings none); `dark` sets it on the navy
 * band with a glow (the home page).
 */
export function StyleCrew({ id = "styles", headingId = "styles-h", className = "", dark = false }: { id?: string; headingId?: string; className?: string; dark?: boolean }) {
  if (!PRO_STYLES.length) return null;
  const cards: Array<{ buddy: BuddyId; label: string; href: string; clip: string | null | undefined }> = [
    { buddy: "auto", label: "AI decides", href: "/app", clip: undefined },
    ...PRO_STYLES.map(({ buddy, f }) => ({ buddy, label: f.label, href: `/app?format=${f.id}`, clip: f.clip })),
  ];
  return (
    <section id={id} aria-labelledby={headingId} className={dark ? `crew-band relative isolate mx-2 scroll-mt-24 overflow-hidden rounded-[32px] px-5 py-16 sm:mx-4 sm:rounded-[44px] sm:py-24 ${className}` : `scroll-mt-24 px-5 pt-16 sm:pt-24 ${className}`}>
      {dark && <div aria-hidden className="stitched-stars -z-10 opacity-70" />}
      <div className="rise-in mx-auto max-w-[1180px]">
        <div className="flex flex-col gap-2 px-1 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <div>
            <p className="tag tag-soft w-fit">🧶 Meet the crew</p>
            <h2 id={headingId} className={`mt-3 shrink-0 font-display font-extrabold leading-[1.02] tracking-[-0.035em] ${dark ? "text-[clamp(34px,5vw,60px)] text-white" : "text-[clamp(28px,3.6vw,42px)] text-ink"}`}>
              {dark ? (
                <>
                  {PRO_STYLES.length} styles.{" "}
                  <span className="bg-gradient-to-r from-[#ffd166] via-[#ff8fb1] to-[#9db8ff] bg-clip-text text-transparent">{PRO_STYLES.length} AI editors.</span>
                </>
              ) : (
                "Pro styles"
              )}
            </h2>
          </div>
          <p className={`max-w-[34rem] text-[15.5px] leading-relaxed lg:text-right ${dark ? "text-white/70" : "text-fog"}`}>
            Every card is a real edit in that style. Each style has its own friend and its own editing skills, and that friend directs your video the way the style is made.
          </p>
        </div>
        <ul className="no-scrollbar -mx-5 mt-7 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-3 pt-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:p-0">
          {cards.map(({ buddy, label, href, clip: clipId }) => {
            const b = STYLE_BUDDIES[buddy];
            const clip = clipId ? clipById(clipId) : null;
            return (
              <li
                key={buddy}
                data-tilt="10"
                className={`group relative aspect-[9/16] w-[41vw] max-w-[210px] shrink-0 snap-start overflow-hidden rounded-[22px] border-[3px] transition-[transform,box-shadow] duration-300 lg:w-auto lg:max-w-none hover:-translate-y-1.5 hover:rotate-[-1deg] ${dark ? "border-white/15 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.7)] hover:shadow-[0_30px_60px_-20px_rgb(120_150_255/0.45)]" : "border-white shadow-[0_14px_30px_-18px_rgb(21_26_58/0.45)] ring-1 ring-black/5"}`}
                style={{ background: `radial-gradient(120% 70% at 50% 34%, ${b.light} 0%, ${b.main}38 52%, #fff 100%)` }}
              >
                {clip ? (
                  <ShowcaseVideo clip={clip} />
                ) : (
                  <span className="absolute inset-x-0 top-[16%] flex justify-center">
                    <Kivo character={buddy} size="62%" nap={false} tap={false} still prop />
                  </span>
                )}
                <span className="pointer-events-none absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-white/90 py-0.5 pl-1.5 pr-2 text-[12px] font-bold shadow-sm ring-1 ring-black/5" style={{ color: b.deep }}>
                  <span aria-hidden>{CREW_EMOJI[buddy]}</span>
                  {b.name}
                </span>
                <span className="chip-glass pointer-events-none absolute inset-x-2 bottom-2 z-10 flex items-center justify-between gap-2 rounded-[14px] px-3 py-2.5">
                  {/* The friend sits on the label, its feet just over the edge. */}
                  {clip && (
                    <span className="absolute bottom-[calc(100%-7px)] right-0 w-[46%]">
                      <Kivo character={buddy} size="100%" nap={false} tap={false} still prop />
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block truncate font-display text-[16px] font-extrabold leading-tight tracking-[-0.01em] text-ink">{label}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-fog">{b.does}</span>
                  </span>
                  <IconArrowRight className="size-4 shrink-0 text-ink transition-transform group-hover:translate-x-0.5" />
                </span>
                <Link href={href} className="absolute inset-0 z-30 rounded-[inherit]" aria-label={buddy === "auto" ? "Make a video and let Kivo pick the style" : `Make a video in the ${label} style, with ${b.name}`} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
