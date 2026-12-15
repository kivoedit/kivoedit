import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";
import { FORMATS, TEMPLATES } from "@/lib/formats";
import { PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { PRO_STYLES } from "@/lib/styles";
import { Kivo } from "../brand/Kivo";
import type { KivoCharacter } from "../brand/kivo-art";
import { Stitched } from "../brand/Stitch";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";
import { APP_LOGOS, type AppLogo } from "./app-logos";
import { HeroFan, HeroPhones, HeroPrompt, SeeItInAction } from "./HeroClient";
import { TrustedBy } from "./TrustedBy";
import { CountUp } from "./LandingClient";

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
    <h2 id={id} className={cx("font-display text-[clamp(32px,3.8vw,50px)] font-bold leading-[1.06] tracking-[-0.035em] text-snow", className)}>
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
      <h1 className={cx("anim-up-20 mt-3 max-w-3xl font-display text-[clamp(38px,5.2vw,64px)] font-extrabold leading-[1.03] tracking-[-0.04em] text-snow", !left && "mx-auto")} style={delay(100)}>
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

/** A mascot in a white tile, set inside the headline's words like a letter. */
function WordTile({ character, mood }: { character: KivoCharacter; mood: "cheer" | "snip" | "idle" }) {
  return (
    <span className="hl-tile word-tile" aria-hidden>
      <Kivo character={character} mood={mood} nap={false} tap={false} eager />
    </span>
  );
}

/** The crew on the hero's timeline, left to right, each with the part of the edit they do (components/brand/kivo-art.ts). */
const LINEUP: Array<{ id: KivoCharacter; job: string; lead?: boolean }> = [
  { id: "snip", job: "cuts" },
  { id: "cap", job: "captions" },
  { id: "kivo", job: "directs", lead: true },
  { id: "beat", job: "music" },
  { id: "hue", job: "looks" },
];

/**
 * KivoEdit's crew standing on a sewn timeline at the foot of the hero: a playhead sweeps across and each one hops as it
 * passes, like a beat landing on a clip. Each character is the part of an edit they do. Holds still for the lite tier
 * and reduced motion (the crew is still there, just not hopping).
 */
function CrewLine() {
  return (
    <div className="crew-line anim" style={delay(820)} aria-label="Kivo and the crew: Snip cuts, Cap writes captions, Kivo directs, Beat does the music, Hue does the look" role="img">
      {/* The stage: the crew stands on the sewn timeline, the playhead sweeps over it. */}
      <div aria-hidden className="crew-stage">
        <span className="crew-playhead">
          <span />
        </span>
        {LINEUP.map((c, i) => (
          <span key={c.id} className={cx("crew-member", c.lead && "crew-lead")} style={{ "--x": (i + 0.5) / LINEUP.length } as CSSProperties}>
            <span className="crew-body">
              <Kivo character={c.id} nap={false} tap={false} eager size="100%" />
            </span>
          </span>
        ))}
      </div>
      <div aria-hidden className="crew-names">
        {LINEUP.map((c) => (
          <span key={c.id} className="crew-name">
            <b>{c.id[0]!.toUpperCase() + c.id.slice(1)}</b>
            <span>{c.job}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Start from a style: a few of the 9, each with its knitted friend, straight into the app's composer. */
function StyleChips() {
  const picks = PRO_STYLES.filter((s) => ["headline", "chrome", "notebook", "poster", "glass", "archive"].includes(s.f.id));
  return (
    <ul className="anim mt-4 flex flex-wrap items-center justify-center gap-2" style={delay(560)} aria-label="Start from a style">
      {picks.map((s) => (
        <li key={s.f.id}>
          <Link href={login(`/app?format=${s.f.id}`)} className="style-chip">
            <Kivo character={s.buddy} size={22} nap={false} tap={false} still />
            {s.f.label}
          </Link>
        </li>
      ))}
    </ul>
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
      <div className="hero-panel relative overflow-hidden rounded-[32px] bg-surface">
        <HeroPhones />
        <div className="relative z-10 mx-auto flex max-w-[900px] flex-col items-center px-5 pb-10 pt-10 text-center sm:max-w-[380px] sm:px-0 sm:pb-12 sm:pt-16 md:max-w-[500px] lg:max-w-[900px] lg:px-5 lg:pb-14 lg:pt-20">
          <HeroFan />
          <TrustRow />
          <h1 id="hero-h" className="mt-7 font-display font-extrabold text-snow">
            <span className="anim-line text-[clamp(42px,6.8vw,88px)] leading-[1] tracking-[-0.045em]" style={delay(120)}>
              Raw clips <WordTile character="snip" mood="snip" /> in.
            </span>
            <span className="anim-line text-[clamp(42px,6.8vw,88px)] leading-[1] tracking-[-0.045em]" style={delay(220)}>
              <Stitched delay={900}>Scroll-stopping</Stitched> edits <WordTile character="kivo" mood="cheer" /> out.
            </span>
          </h1>
          <p className="anim mx-auto mt-7 max-w-[36rem] text-[clamp(16px,1.45vw,19px)] leading-[1.6] text-fog" style={delay(380)}>
            KivoEdit is the AI video editor with a crew: it cuts the pauses, captions every word, scores it to the beat and styles it, in about 2 minutes. Then change anything just by asking.
          </p>
          <HeroPrompt className="anim mt-8 w-full max-w-[640px]" style={delay(480)} />
          <StyleChips />
          <div className="mt-7 flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
            {/* The page is cached for everyone: CSS picks the signed-in button (html[data-in], app/layout.tsx). */}
            <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-lg anim-pulse w-full min-w-[200px] sm:w-auto" style={delay(620)}>
              {TRIAL_CTA} <IconArrowRight className="size-[18px]" />
            </Link>
            <Link href="/app" className="if-in btn btn-primary btn-lg anim-pulse w-full min-w-[200px] sm:w-auto" style={delay(620)}>
              Open KivoEdit <IconArrowRight className="size-[18px]" />
            </Link>
            <SeeItInAction className="anim btn-lg w-full sm:w-auto" style={delay(680)} />
          </div>
          <ul className="anim mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-fog" style={delay(740)}>
            {[`$${TRIAL.price} for ${TRIAL.days} days of ${PLANS[TRIAL.plan].name}`, "Cancel anytime", "Ready in about 2 minutes"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <IconCheck className="size-4 text-snow" />
                {t}
              </li>
            ))}
          </ul>
          <TrustedBy className="anim mt-6" style={delay(780)} />
          <CrewLine />
        </div>
      </div>
      <StatRow items={facts} onLoad className="mt-14 px-2 sm:mt-16" />
    </section>
  );
}
