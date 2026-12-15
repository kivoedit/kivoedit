import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { BuddyId } from "@/components/brand/buddy-art";
import { Kivo } from "@/components/brand/Kivo";
import type { KivoCharacter, KivoMood } from "@/components/brand/kivo-art";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { cx } from "@/components/ui";
import { PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * The site pages' shared pieces (pricing, styles, templates, FAQ, legal): an inner-page hero on the knit panel, the
 * small chip above a title, a section head, and the closing call to action with the crew. Server components only, so
 * the pages stay cached (no request data); the signed-in buttons are picked by CSS (.if-in / .if-out).
 */

export const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** The small white pill above a title: a knit-blue stitch dot, then the label. */
export function Chip({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <p className={cx("site-chip", className)} style={style}>
      <span aria-hidden className="site-chip-dot" />
      {children}
    </p>
  );
}

/**
 * An inner page's hero: the grey knit panel (like the home hero), a chip, a big display title with one sewn accent,
 * the line under it and whatever the page adds (buttons, a search, facts). `art` sits behind, absolutely placed.
 */
export function SiteHero({
  id,
  eyebrow,
  title,
  sub,
  children,
  art,
  className,
  inner,
}: {
  id: string;
  eyebrow: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
  art?: ReactNode;
  className?: string;
  /** Extra classes for the panel (padding for an overlapping card below). */
  inner?: string;
}) {
  return (
    <section aria-labelledby={id} className={cx("px-3 sm:px-4", className)}>
      <div className={cx("site-hero knit relative isolate overflow-hidden rounded-[32px] bg-surface px-5 pb-16 pt-12 sm:px-10 sm:pb-20 sm:pt-20", inner)}>
        {art}
        <div className="relative mx-auto max-w-[880px] text-center">
          <Chip className="anim-up-10 mx-auto">{eyebrow}</Chip>
          <h1 id={id} className="site-h1 anim-up-20 mx-auto mt-5" style={d(80)}>
            {title}
          </h1>
          {sub && (
            <p className="anim-up-20 mx-auto mt-5 max-w-[36rem] text-[17px] leading-[1.6] text-fog sm:text-[18.5px]" style={d(160)}>
              {sub}
            </p>
          )}
          {children && (
            <div className="anim-up-20 mt-8" style={d(240)}>
              {children}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** A section's title block: chip, display title, a line under it. */
export function SectionHead({ id, eyebrow, title, sub, className, left }: { id?: string; eyebrow?: ReactNode; title: ReactNode; sub?: ReactNode; className?: string; left?: boolean }) {
  return (
    <div data-reveal className={cx("max-w-2xl", left ? "text-left" : "mx-auto text-center", className)}>
      {eyebrow && <Chip className={left ? undefined : "mx-auto"}>{eyebrow}</Chip>}
      <h2 id={id} className={cx("site-h2", Boolean(eyebrow) && "mt-4")}>
        {title}
      </h2>
      {sub && <p className={cx("mt-4 max-w-xl text-[17px] leading-[1.6] text-fog", !left && "mx-auto")}>{sub}</p>}
    </div>
  );
}

/** The trial's facts in one line each, the same words as the trial card (lib/plans.ts). */
export const trialFacts = () => [`$${TRIAL.price} for ${TRIAL.days} days of ${PLANS[TRIAL.plan].name}`, "Cancel in one click", "Failed edits never count"];

/** The main button: the $1 trial for visitors, the app for people already signed in (CSS picks, the page is cached). */
export function TrialButtons({ className, size = "btn-lg", inLabel = "Open KivoEdit" }: { className?: string; size?: string; inLabel?: string }) {
  return (
    <>
      <Link href={TRIAL_HREF} className={cx("if-out btn btn-primary", size, className)}>
        {TRIAL_CTA} <IconArrowRight className="size-4" />
      </Link>
      <Link href="/app" className={cx("if-in btn btn-primary", size, className)}>
        {inLabel} <IconArrowRight className="size-4" />
      </Link>
    </>
  );
}

/**
 * The closing call to action: a navy knit panel with the title, the trial button and its facts on the left, and one
 * character standing on the bottom edge on the right with something to say (the page's own: a style friend on Styles,
 * Cap on Templates...). One focal point; the footer underneath has the whole crew.
 */
export function CrewCta({
  title,
  sub,
  id = "cta-h",
  who = "kivo",
  mood = "wave",
  say,
  secondary = { href: "/pricing", label: "See plans" },
}: {
  title: ReactNode;
  sub?: ReactNode;
  id?: string;
  who?: KivoCharacter | BuddyId;
  mood?: KivoMood;
  /** The speech bubble beside the character. */
  say?: string;
  secondary?: { href: string; label: string } | null;
}) {
  return (
    <section aria-labelledby={id} className="px-3 pb-6 sm:px-4">
      <div data-reveal className="site-cta relative isolate mx-auto grid max-w-[1180px] overflow-hidden rounded-[32px] md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="px-6 pb-4 pt-14 text-center sm:px-12 md:pb-16 md:pt-16 md:text-left lg:px-16">
          <h2 id={id} className="mx-auto max-w-[17ch] font-display text-[clamp(34px,4.6vw,58px)] font-bold leading-[1.02] tracking-[-0.03em] text-white md:mx-0">
            {title}
          </h2>
          {sub && <p className="mx-auto mt-4 max-w-[34rem] text-[17px] leading-[1.6] text-white/75 md:mx-0">{sub}</p>}
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center md:justify-start">
            <TrialButtons className="w-full sm:w-auto" />
            {secondary && (
              <Link href={secondary.href} className="btn btn-lg site-btn-ghost w-full sm:w-auto">
                {secondary.label}
              </Link>
            )}
          </div>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-white/75 md:justify-start">
            {trialFacts().map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <IconCheck className="size-4 text-white" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden className="site-cta-host">
          {say && <p className="site-cta-say">{say}</p>}
          <Kivo character={who} mood={mood} size="clamp(132px, 34vw, 220px)" nap={false} />
        </div>
      </div>
    </section>
  );
}
