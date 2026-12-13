import Link from "next/link";
import { PRO_STYLES } from "@/lib/styles";
import { STYLE_BUDDIES } from "../brand/buddy-art";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";

/**
 * The designed styles, each with its knitted friend (components/brand/buddy-art.ts) on the style's own colours. A card
 * opens the composer with that style picked. Friends hold still here (only blinks and eyes move) since there are many.
 * `className` adds to the section's (room below it, where the next section brings none).
 */
export function StyleCrew({ id = "styles", headingId = "styles-h", className = "" }: { id?: string; headingId?: string; className?: string }) {
  if (!PRO_STYLES.length) return null;
  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-24 px-5 pt-16 sm:pt-24 ${className}`}>
      <div className="mx-auto max-w-[1180px]">
        <div className="flex flex-col gap-2 px-1 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
          <h2 id={headingId} className="shrink-0 font-display text-[clamp(28px,3.6vw,42px)] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink">
            Pro styles
          </h2>
          <p className="max-w-[34rem] text-[15.5px] leading-relaxed text-fog lg:text-right">
            For someone talking to camera, or a voiceover alone with Archive. Each style has its own editing skills and its own friend, who directs your edit the way the style is made.
          </p>
        </div>
        <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {PRO_STYLES.map(({ buddy, f }) => {
            const b = STYLE_BUDDIES[buddy];
            return (
              <li key={f.id} className="group relative overflow-hidden rounded-[22px] sm:rounded-[26px]" style={{ background: `radial-gradient(120% 80% at 50% 28%, ${b.light} 0%, ${b.main}40 55%, #ffffff 100%)` }}>
                <div className="flex justify-center px-4 pt-6 sm:pt-8">
                  <Kivo character={buddy} size="min(46%, 150px)" nap={false} tap={false} still />
                </div>
                <div className="relative px-4 pb-5 pt-2 text-center sm:px-6 sm:pb-6">
                  <p className="font-display text-[21px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[24px]">{f.label}</p>
                  <p className="mt-1 text-[13px] leading-snug text-fog sm:text-[14px]">
                    <b className="font-semibold text-ink">{b.name}</b> {b.does}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12.5px] font-semibold text-ink shadow-[0_1px_2px_rgb(12_12_12/0.08)] transition-transform group-hover:translate-x-0.5">
                    Use {f.label} <IconArrowRight className="size-3.5" />
                  </span>
                </div>
                <Link href={`/app?format=${f.id}`} className="absolute inset-0 rounded-[inherit]" aria-label={`Make a video in the ${f.label} style, with ${b.name}`} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
