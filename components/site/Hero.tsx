import Link from "next/link";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS } from "@/engine/types";
import { PLANS } from "@/lib/plans";
import { ctaLabel, START_HREF, type Offer } from "@/lib/offer";
import { PRO_STYLES } from "@/lib/styles";
import { STYLE_BUDDIES } from "../brand/buddy-art";
import { CREW_EMOJI } from "../brand/crew";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight, IconPlay } from "../icons";
import { ShowcaseVideo } from "../marketing/media";
import { clipById } from "../marketing/showcase-data";
import { MascotRow } from "./MascotRow";

/** The real style edits floating around the headline on wide screens: where each sits, its tilt and its bob. */
const FLOATS: Array<{ style: string; pos: string; tilt: number; delay: number }> = [
  { style: "headline", pos: "left-[3%] top-[150px] w-[158px]", tilt: -7, delay: 0 },
  { style: "gilded", pos: "left-[8%] top-[470px] w-[128px]", tilt: 5, delay: 1.4 },
  { style: "poster", pos: "right-[3%] top-[130px] w-[164px]", tilt: 6, delay: 0.7 },
  { style: "velvet", pos: "right-[8.5%] top-[480px] w-[124px]", tilt: -5, delay: 2.1 },
];

function HeroFloats() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] hidden xl:block">
      {FLOATS.map(({ style, pos, tilt, delay }) => {
        const s = PRO_STYLES.find((p) => p.f.id === style);
        const clip = s?.f.clip ? clipById(s.f.clip) : null;
        if (!s || !clip) return null;
        const b = STYLE_BUDDIES[s.buddy];
        return (
          <div key={style} className={`hero-float absolute ${pos}`} style={{ rotate: `${tilt}deg`, ["--d" as string]: `${delay}s` }}>
            <div className="hero-float-bob relative aspect-[9/16] overflow-hidden rounded-[20px] border-[4px] border-white bg-ink shadow-[0_26px_50px_-20px_rgb(21_26_58/0.55)] ring-1 ring-black/5">
              <ShowcaseVideo clip={clip} />
              <span className="absolute left-1.5 top-1.5 z-10 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold shadow-sm" style={{ color: b.deep }}>
                <span>{CREW_EMOJI[s.buddy]}</span>
                {s.f.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0 text-volt" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="m4.5 12.5 4.8 4.8L19.5 7" />
  </svg>
);

const chip = "inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-3.5 py-1 text-[13.5px] font-medium text-fog shadow-[inset_0_0_0_1px_var(--color-edge)]";

/**
 * The first screen: two facts in pills, the headline with Kivo and Snip in tiles inside the words, one line on what
 * KivoEdit does, three ways in, what you get, the knitted crew and the numbers, on soft drifting colour with gold stars
 * stitched in like the ones on Kivo's yarn. On wide screens four real style edits float around the headline (they load
 * and play only while on screen, components/marketing/media.tsx).
 */
export function Hero({ offer }: { offer: Offer }) {
  return (
    <section className="relative isolate overflow-hidden px-5 pb-8 pt-10 text-center sm:pt-14">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_50%_42%,#e4ecfd_0%,rgb(228_236_253/0)_100%)]" />
      <div aria-hidden className="stitched-stars -z-10 mx-auto max-w-[1180px]" />
      <div aria-hidden className="hero-blob hero-blob-a" />
      <div aria-hidden className="hero-blob hero-blob-b" />
      <HeroFloats />
      <div className="flex flex-wrap items-center justify-center gap-2">
        <a href="#works-with" className={`${chip} pl-1.5 transition-colors hover:text-ink`}>
          <span className="tag tag-blue">✨ New</span>
          KivoEdit inside Claude and ChatGPT
          <span aria-hidden>→</span>
        </a>
        <span className={`${chip} max-sm:hidden`}>
          <span aria-hidden>🎬</span>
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
        <Link href={START_HREF} className="if-out pill pill-blue pill-lg">
          {ctaLabel(offer)} <IconArrowRight className="size-[18px]" />
        </Link>
        <Link href="/app" className="if-in pill pill-blue pill-lg">
          Open KivoEdit <IconArrowRight className="size-[18px]" />
        </Link>
        <a href="#styles" className="pill pill-white pill-lg">
          See the styles
        </a>
        <a href="#how" className="pill pill-ghost pill-lg max-sm:hidden">
          <IconPlay className="size-4" /> How it works
        </a>
      </div>

      {!offer.inviteOnly && (
        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] font-medium text-fog">
          <li className="inline-flex items-center gap-1.5">
            <Tick />
            {PLANS.free.videos} free videos
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Tick />
            No card needed
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Tick />
            Change anything by chatting
          </li>
        </ul>
      )}

      <MascotRow />

      <dl className="mx-auto mt-12 grid max-w-[920px] grid-cols-2 overflow-hidden rounded-[28px] bg-white text-center shadow-[0_20px_50px_-30px_rgb(21_26_58/0.35)] ring-1 ring-edge sm:grid-cols-4">
        {(
          [
            [String(PRO_STYLES.length), "styles, each with its own AI editor", "🎨"],
            [String(CAPTION_STYLE_IDS.length), "caption styles", "💬"],
            [String(CAPTION_LANGUAGES.length), "caption languages", "🌍"],
            ["3", "shapes: 9:16, 1:1 and 16:9", "📐"],
          ] as const
        ).map(([n, label, emoji], i) => (
          <div key={label} className={`flex flex-col-reverse items-center gap-1 px-4 py-6 ${i % 2 ? "border-l border-edge" : ""} ${i > 1 ? "max-sm:border-t sm:border-l" : ""}`}>
            <dt className="text-[13.5px] leading-snug text-fog">{label}</dt>
            <dd className="flex items-center gap-2 font-display text-[clamp(34px,4vw,46px)] font-black leading-none tracking-[-0.04em] text-ink">
              <span aria-hidden className="text-[0.55em]">
                {emoji}
              </span>
              {n}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
