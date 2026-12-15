import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";
import { FORMATS, TEMPLATES } from "@/lib/formats";
import { PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { PRO_STYLES } from "@/lib/styles";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";
import { APP_LOGOS, type AppLogo } from "./app-logos";
import { HeroFan, HeroPhones, SeeItInAction } from "./HeroClient";
import { TrustedBy } from "./TrustedBy";
import { CountUp } from "./LandingClient";
import { ScrollLift } from "./motion";

export const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;
/** design.md button-secondary: the glossy blue conversion button. */
export const glossy = "btn btn-primary";
/** design.md button-primary: white with a dark label. */
export const pill = "btn btn-white";
export const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const formatFor = (clip: string) => FORMATS.find((f) => f.clip === clip);
export const shortLabel = (clip: string) => (formatFor(clip)?.label ?? clip).split(" / ")[0]!;

/* ---------------- type ---------------- */

/** Emphasis: the phrase in bold with a soft grey underline. */
export function Accent({ children }: { children: ReactNode }) {
  return <span className="accent">{children}</span>;
}

/** A small grey label above a section title. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[14px] font-semibold text-faint", className)}>{children}</p>;
}

/** Section titles: Inter semibold, tight, ink. */
export function H2({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <h2 id={id} className={cx("text-[clamp(32px,3.6vw,46px)] font-semibold leading-[1.1] tracking-[-0.035em] text-snow", className)}>
      {children}
    </h2>
  );
}

export function Head({ eyebrow, title, sub, className, id }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; className?: string; id?: string }) {
  return (
    <div data-reveal className={cx("mx-auto mb-12 max-w-2xl text-center sm:mb-14", className)}>
      {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
      <H2 id={id}>{title}</H2>
      {sub && <p className="mx-auto mt-4 max-w-xl text-[17px] leading-[1.55] text-fog">{sub}</p>}
    </div>
  );
}

/** Inner-page hero on the grey panel: label, a big title, the subtitle. */
export function PageHero({ eyebrow, title, sub, children, left }: { eyebrow: string; title: ReactNode; sub?: ReactNode; children?: ReactNode; left?: boolean }) {
  return (
    <div className={cx("relative", left ? "text-left" : "text-center")}>
      <div className="anim-up-10">
        <Eyebrow>{eyebrow}</Eyebrow>
      </div>
      <h1 className={cx("anim-up-20 mt-3 max-w-3xl text-[clamp(38px,5vw,60px)] font-medium leading-[1.08] tracking-[-0.035em] text-snow", !left && "mx-auto")} style={delay(100)}>
        {title}
      </h1>
      {sub && (
        <p className={cx("anim-up-20 mt-5 max-w-xl text-[17px] leading-[1.6] text-fog sm:text-lg", !left && "mx-auto")} style={delay(200)}>
          {sub}
        </p>
      )}
      {children && (
        <div className="anim-up-20" style={delay(300)}>
          {children}
        </div>
      )}
    </div>
  );
}

/* ---------------- Stats: big numbers, quiet labels ---------------- */

export interface Stat {
  glyph?: string;
  value: number;
  suffix?: string;
  label: string;
}

/** A clean row of facts, counted up once they come into view. */
export function StatRow({ items, className, onLoad }: { items: Stat[]; className?: string; onLoad?: boolean }) {
  return (
    <ul className={cx("mx-auto grid w-full max-w-[980px] grid-cols-2 gap-y-8 md:grid-cols-4 md:divide-x md:divide-edge", className)}>
      {items.map((s, i) => (
        <li key={s.label} {...(onLoad ? { className: "anim flex flex-col items-center text-center" } : { "data-reveal": true, className: "flex flex-col items-center text-center" })} style={delay(onLoad ? 500 + i * 80 : i * 80)}>
          <p className="text-[clamp(28px,3vw,40px)] font-semibold leading-none tracking-[-0.04em] text-snow tabular-nums">
            <CountUp value={s.value} delay={480 + i * 90} duration={1500 + i * 80} />
            {s.suffix}
          </p>
          <p className="mt-2 text-[14px] text-faint">{s.label}</p>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- 1. Hero ---------------- */

const TRUST: Array<[AppLogo, string]> = [
  ["openai", "ChatGPT"],
  ["claude", "Claude"],
  ["cursor", "Cursor"],
];

/** The AI apps that really connect to KivoEdit, in black (no invented customer logos). */
function TrustRow() {
  return (
    <Link href="/#how" className="trust anim group inline-flex items-center rounded-full outline-offset-4" style={delay(50)} aria-label="Works with ChatGPT, Claude and Cursor. See how">
      {TRUST.map(([logo, name], i) => (
        <span key={name} className="trust-ring" style={{ zIndex: [1, 2, 4][i] }}>
          <span className="flex size-full items-center justify-center rounded-full bg-white">
            <svg viewBox="0 0 24 24" aria-hidden className="size-[64%]" fill="#0c0c0c">
              <path d={APP_LOGOS[logo]} />
            </svg>
          </span>
        </span>
      ))}
      <span className="trust-pill">
        <span className="sm:hidden">Works with your AI</span>
        <span className="max-sm:hidden">
          Works with <b className="font-semibold text-snow">ChatGPT, Claude &amp; Cursor</b>
        </span>
      </span>
    </Link>
  );
}

export function Hero() {
  // Facts counted from the code itself, so they can never drift from what the product does.
  const facts: Stat[] = [
    { value: PRO_STYLES.length, label: "Styles, each with its own AI skill" },
    { value: TEMPLATES.length, label: "Templates, face or faceless" },
    { value: CAPTION_STYLE_IDS.length, label: "Caption styles" },
    { value: CAPTION_LANGUAGES.length, label: "Caption languages" },
  ];
  return (
    <section id="hero" aria-labelledby="hero-h" className="px-3 sm:px-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface">
        <HeroPhones />
        <ScrollLift className="relative z-10 mx-auto flex max-w-[880px] flex-col items-center px-5 pb-16 pt-10 text-center sm:max-w-[360px] sm:px-0 sm:pb-24 sm:pt-20 md:max-w-[480px] lg:max-w-[880px] lg:px-5 lg:pb-28 lg:pt-24">
          <HeroFan />
          <TrustRow />
          <h1 id="hero-h" className="mt-8 text-snow">
            <span className="anim-line text-[clamp(34px,5.4vw,70px)] font-semibold leading-[1.06] tracking-[-0.04em]" style={delay(120)}>
              The <span className="hero-pill">#1 AI Editing</span> Platform
            </span>
            <span className="anim-line mx-auto mt-4 max-w-[24ch] text-[clamp(23px,2.7vw,34px)] font-medium leading-[1.2] tracking-[-0.03em] text-fog" style={delay(260)}>
              Turns raw video into fully edited videos in about <span className="accent">2 minutes.</span>
            </span>
          </h1>
          <p className="anim mt-6 max-w-[32rem] text-[clamp(16px,1.4vw,18px)] leading-[1.6] text-fog" style={delay(420)}>
            Talking videos or faceless edits like cars, gym and travel. Pick a template or just say what you want: KivoEdit cuts, captions, adds music and effects, then changes anything you ask in plain words.
          </p>
          <div className="mt-9 flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
            {/* The page is cached for everyone: CSS picks the signed-in button (html[data-in], app/layout.tsx). */}
            <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-hero anim-pulse w-full min-w-[210px] sm:w-auto" style={delay(540)}>
              {TRIAL_CTA} <IconArrowRight className="size-[18px]" />
            </Link>
            <Link href="/app" className="if-in btn btn-primary btn-hero anim-pulse w-full min-w-[210px] sm:w-auto" style={delay(540)}>
              Open KivoEdit <IconArrowRight className="size-[18px]" />
            </Link>
            <SeeItInAction className="anim w-full sm:w-auto" style={delay(600)} />
          </div>
          <ul className="anim mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-fog" style={delay(680)}>
            {[`$${TRIAL.price} for ${TRIAL.days} days of ${PLANS[TRIAL.plan].name}`, "Cancel anytime", "Ready in about 2 minutes"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <IconCheck className="size-4 text-snow" />
                {t}
              </li>
            ))}
          </ul>
          <TrustedBy className="anim mt-7" style={delay(740)} />
        </ScrollLift>
      </div>
      <StatRow items={facts} onLoad className="mt-14 px-2 sm:mt-16" />
    </section>
  );
}
