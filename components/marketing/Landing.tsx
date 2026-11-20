import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { liveSkills } from "@/engine/skills/registry";
import { ASPECTS, CAPTION_STYLE_IDS, VIBES } from "@/engine/types";
import { FORMATS } from "@/lib/formats";
import { PLANS } from "@/lib/plans";
import { publicReviews } from "@/lib/reviews";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";
import { APP_LOGOS, type AppLogo } from "./app-logos";
import { HeroPhones, SeeItInAction } from "./HeroClient";
import { ReviewAvatar } from "./ReviewAvatar";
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

/** Emphasis, as on the dropmax.io reference: bold with a soft grey underline. */
export function Accent({ children }: { children: ReactNode }) {
  return <span className="accent">{children}</span>;
}

/** A small grey label above a section title. */
export function Eyebrow({ children, className }: { children: ReactNode; badge?: string; className?: string; dark?: boolean }) {
  return <p className={cx("text-[14px] font-semibold text-faint", className)}>{children}</p>;
}

/** Section titles: Inter semibold, tight, ink. */
export function H2({ children, className, id }: { children: ReactNode; className?: string; id?: string; dark?: boolean }) {
  return (
    <h2 id={id} className={cx("text-[clamp(32px,3.6vw,46px)] font-semibold leading-[1.1] tracking-[-0.035em] text-snow", className)}>
      {children}
    </h2>
  );
}

export function Head({ eyebrow, title, sub, className, id }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; className?: string; dark?: boolean; id?: string }) {
  return (
    <div data-reveal className={cx("mx-auto mb-12 max-w-2xl text-center sm:mb-14", className)}>
      {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
      <H2 id={id}>{title}</H2>
      {sub && <p className="mx-auto mt-4 max-w-xl text-[17px] leading-[1.55] text-fog">{sub}</p>}
    </div>
  );
}

/** Inner-page hero on the dropmax.io panel: label, a big title, the subtitle. */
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

/** Kept for older pages; draws nothing (no decorative light in this build). */
export const TopLight = () => null;

/* ---------------- Stats: big numbers, quiet labels ---------------- */

export interface Stat {
  glyph?: string;
  value: number;
  suffix?: string;
  label: string;
}

/** A clean row of facts, counted up once they come into view. */
export function StatRow({ items, className, onLoad }: { items: Stat[]; className?: string; onLoad?: boolean; dark?: boolean }) {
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

/** The AI apps that really connect to EditMax, in black (no invented customer logos). */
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

/**
 * clippfy.pro's "Trusted by" cluster, from real data only: faces of real reviewers who shared their photo (at least
 * three), and the average rating once there are ten real reviews. Until then it isn't shown on the live site;
 * development shows a clearly marked preview so the layout can be judged.
 */
async function HeroProof() {
  const reviews = await publicReviews(40);
  const faces = reviews.filter((r) => r.avatarUrl).slice(0, 4);
  const avg = reviews.length >= 10 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  const preview = process.env.NODE_ENV !== "production" && faces.length < 3 && avg === null;
  if (!preview && faces.length < 3 && avg === null) return null;
  const people = preview ? ["Travel creator", "Fitness coach", "Podcast host", "Food creator"] : faces.map((r) => r.displayName);
  const letters = (name: string) =>
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("");
  return (
    <div className="anim mt-7 flex flex-col items-center gap-2.5 sm:flex-row sm:gap-3.5" style={delay(740)}>
      <div className="flex items-center">
        {people.map((name, i) => {
          const face = !preview ? faces[i]?.avatarUrl : null;
          const ring = "size-10 shrink-0 rounded-full ring-[3px] ring-surface shadow-[0_4px_12px_-4px_rgb(12_12_12/0.35)]";
          const initials = (
            <span aria-hidden className={`${ring} flex items-center justify-center bg-[linear-gradient(145deg,#f3f4f6,#e3e6ea)] text-[13px] font-semibold text-snow`}>
              {letters(name)}
            </span>
          );
          return (
            <span key={name + i} className={i ? "-ml-3" : undefined} title={name}>
              {face ? (
                <ReviewAvatar src={face} className={`${ring} object-cover`}>
                  {initials}
                </ReviewAvatar>
              ) : (
                initials
              )}
            </span>
          );
        })}
      </div>
      <div className="text-center sm:text-left">
        <p className="text-[14.5px] font-semibold text-snow">
          {preview ? "Trusted by creators" : `Trusted by ${reviews.length} creators who reviewed us`}
        </p>
        <p className="text-[13px] text-faint">
          {avg !== null ? (
            <>
              <span className="tracking-[1px] text-snow">★★★★★</span> {avg.toFixed(1)}/5 from {reviews.length} verified reviews
            </>
          ) : preview ? (
            "Preview: real reviewer photos appear here once they share them"
          ) : (
            "Real reviews from people who made videos with EditMax"
          )}
        </p>
      </div>
    </div>
  );
}

export function Hero({ signedIn }: { signedIn: boolean }) {
  const start = signedIn ? "/app" : login("/app");
  // Facts counted from the code itself, so they can never drift from what the product does.
  const facts: Stat[] = [
    { value: liveSkills().length, label: "Editing skills built in" },
    { value: CAPTION_STYLE_IDS.length, label: "Caption styles" },
    { value: VIBES.length, label: "Editing styles" },
    { value: ASPECTS.length, label: "Formats: 9:16, 1:1, 16:9" },
  ];
  return (
    <section id="hero" aria-labelledby="hero-h" className="px-3 sm:px-4">
      <div className="relative overflow-hidden rounded-[28px] bg-surface">
        <HeroPhones />
        <ScrollLift className="relative z-10 mx-auto flex max-w-[880px] flex-col items-center px-5 pb-16 pt-14 text-center sm:pb-24 sm:pt-20 lg:pb-28 lg:pt-24">
          <TrustRow />
          <h1 id="hero-h" className="mt-8 text-snow">
            <span className="anim-line text-[clamp(38px,5.4vw,70px)] font-semibold leading-[1.06] tracking-[-0.04em]" style={delay(120)}>
              The <span className="hero-pill">#1 AI Editing</span> Platform
            </span>
            <span className="anim-line mx-auto mt-4 max-w-[24ch] text-[clamp(23px,2.7vw,34px)] font-medium leading-[1.2] tracking-[-0.03em] text-fog" style={delay(260)}>
              Turns raw video into fully edited videos in <span className="accent">2 minutes.</span>
            </span>
          </h1>
          <p className="anim mt-6 max-w-[32rem] text-[clamp(16px,1.4vw,18px)] leading-[1.6] text-fog" style={delay(420)}>
            Drop your clips. EditMax cuts, captions, adds music and motion graphics, then changes anything you ask in plain words.
          </p>
          <div className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link href={start} className="btn btn-primary btn-hero anim-pulse w-full min-w-[210px] sm:w-auto" style={delay(540)}>
              Try it for free <IconArrowRight className="size-[18px]" />
            </Link>
            <SeeItInAction className="anim w-full sm:w-auto" style={delay(600)} />
          </div>
          <ul className="anim mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-fog" style={delay(680)}>
            {[`${PLANS.free.videos} free videos`, "No card needed", "Ready in about 2 minutes"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <IconCheck className="size-4 text-snow" />
                {t}
              </li>
            ))}
          </ul>
          <HeroProof />
        </ScrollLift>
        <HeroPhones compact />
      </div>
      <StatRow items={facts} onLoad className="mt-14 px-2 sm:mt-16" />
    </section>
  );
}
