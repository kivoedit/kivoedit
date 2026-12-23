import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { effectsOf, FORMATS, TEMPLATE_CATEGORIES } from "@/lib/formats";
import { CAPTION_LANGUAGES } from "@/engine/types";
import { maxClipsPaid, PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { PRO_STYLES } from "@/lib/styles";
import showcase from "@/lib/showcase.json";
import { LogoMark } from "../art";
import { Kivo } from "../brand/Kivo";
import { Stitched } from "../brand/Stitch";
import { IconArrowRight, IconArrowUpRight, IconCheck, IconUpload } from "../icons";
import { cx } from "../ui";
import { delay, H2, Head, login } from "./Landing";
import { ShowcaseVideo } from "./media";
import { ShowcaseClient, type ShowcaseItem } from "./ShowcaseClient";
import { clipById } from "./showcase-data";

/* ======================= 3. Videos edited by KivoEdit ======================= */

export function Showcase() {
  const items: ShowcaseItem[] = FORMATS.filter((f) => f.clip && clipById(f.clip)).map((f) => {
    const clip = clipById(f.clip!)!;
    return {
      id: f.id,
      label: f.label,
      blurb: f.blurb,
      src: clip.src,
      poster: clip.poster,
      facts: [
        ["Template", TEMPLATE_CATEGORIES.find((c) => c.id === f.category)?.label ?? (f.mode === "enhance" ? "Your own cut" : "AI picks")],
        ["Effects", effectsOf(f)],
        ["Captions", f.captionNote ?? (f.captions === "auto" ? "AI picks" : CAPTION_STYLES[f.captions].label)],
        ["Length", f.length === "auto" ? "Fits your footage" : `${f.length} seconds`],
      ],
      href: login(`/app?format=${f.id}`),
    };
  });
  return (
    <section id="videos" aria-labelledby="videos-h" className="scroll-mt-28 border-t border-edge bg-surface py-24 sm:py-28">
      <Head
        id="videos-h"
        title={
          <>
            Videos edited by <span className="accent">KivoEdit</span>
          </>
        }
        sub="Pick a template, drop your footage, get this. Every clip is a real KivoEdit export of free stock footage: turn the sound on to hear the music and the cuts."
        className="mb-8 px-5 sm:mb-10"
      />
      <div data-reveal>
        <ShowcaseClient items={items} />
      </div>
    </section>
  );
}

/* ======================= 4. Three steps, each with a live mock-up ======================= */

function Illus({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("illus relative h-[230px] overflow-hidden rounded-[18px] border border-edge bg-white", className)}>{children}</div>;
}

/** Step 1: three real clips drop into the upload box one after another, each filling its upload bar. */
function UploadIllus() {
  const thumbs = ["look-gilded", "look-chrome", "look-notebook"];
  return (
    <Illus>
      <div className="absolute inset-x-5 bottom-5 top-5 flex flex-col items-center justify-end rounded-[14px] border-2 border-dashed border-edge-2 bg-surface/60 pb-5">
        <span className="btn-primary flex size-10 items-center justify-center rounded-full">
          <IconUpload className="size-[18px]" />
        </span>
        <p className="mt-2.5 text-[13.5px] font-semibold text-snow">Drop clips or paste a link</p>
        <p className="mt-0.5 text-[11.5px] text-faint">Phone videos · Google Drive · Dropbox</p>
      </div>
      {thumbs.map((id, i) => {
        const clip = clipById(id);
        return clip ? (
          <div key={id} className="absolute top-3 w-[46px] animate-[slot-in_4.8s_cubic-bezier(0.22,1,0.36,1)_infinite]" style={{ left: `calc(${30 + i * 20}% - 23px)`, animationDelay: `${i * 0.35}s` }}>
            <div className="relative aspect-[9/16] overflow-hidden rounded-[9px] border-2 border-white bg-night-4 shadow-[0_10px_20px_-10px_rgb(12_12_12/0.45)]" style={{ transform: `rotate(${(i - 1) * 7}deg)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={clip.poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
              <span className="absolute inset-x-1 bottom-1 h-1 overflow-hidden rounded-full bg-white/50">
                <span className="block h-full origin-left animate-[fill-x_4.8s_ease-out_infinite] rounded-full bg-white" style={{ animationDelay: `${i * 0.35 + 0.4}s` }} />
              </span>
            </div>
          </div>
        ) : null;
      })}
    </Illus>
  );
}

const GYM = (showcase as Array<{ id: string; poster: string }>).find((c) => c.id === "look-headline")?.poster ?? "";

/** Step 2: the timeline builds itself: real shots cut in, captions pop, the playhead sweeps, music underneath. */
function EditIllus() {
  const shots: Array<[number, string]> = [
    [14, "50% 30%"],
    [9, "20% 60%"],
    [16, "70% 40%"],
    [11, "40% 80%"],
    [13, "60% 20%"],
    [10, "30% 50%"],
  ];
  const caps = ["ONE", "MORE", "REP", "LET'S GO"];
  const wave = Array.from({ length: 40 }, (_, i) => 25 + Math.round(70 * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21 + 1))));
  return (
    <Illus className="p-4">
      <div className="flex items-end justify-between">
        <span className="flex items-end gap-2">
          {/* Kivo dances while he edits, like he does in the app while your video is being made. */}
          <Kivo size={38} dance nap={false} tap={false} />
          <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-edge bg-white px-2.5 py-1 text-[11.5px] font-semibold text-snow">
            <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-volt" /> KivoEdit is editing
          </span>
        </span>
        <span className="mb-1.5 font-mono text-[12px] text-faint">00:08</span>
      </div>
      <div className="relative mt-3 space-y-2">
        <div className="flex h-10 gap-[3px]">
          {shots.map(([w, pos], i) => (
            <span
              key={i}
              className="block h-full origin-left animate-[cut-in_4.8s_cubic-bezier(0.22,1,0.36,1)_infinite] rounded-[6px] ring-1 ring-black/5"
              style={{ flex: w, animationDelay: `${i * 0.18}s`, backgroundImage: `url(${GYM})`, backgroundSize: "cover", backgroundPosition: pos }}
            />
          ))}
        </div>
        <div className="flex h-7 gap-[3px]">
          {caps.map((c, i) => (
            <span key={c} className="flex flex-1 animate-[chip-pop_4.8s_cubic-bezier(0.22,1,0.36,1)_infinite] items-center justify-center rounded-[6px] bg-deep font-poster text-[11px] tracking-wide text-white" style={{ animationDelay: `${0.6 + i * 0.25}s` }}>
              {c}
            </span>
          ))}
        </div>
        <div className="flex h-9 items-center gap-[2px] rounded-[6px] bg-surface px-1.5 ring-1 ring-edge">
          {wave.map((h, i) => (
            <span key={i} className={cx("flex-1 rounded-full", i % 7 === 0 ? "bg-snow" : "bg-edge-2")} style={{ height: `${h}%` }} />
          ))}
        </div>
        <span aria-hidden className="absolute -bottom-1 -top-1 w-[2px] animate-[sweep_4.8s_linear_infinite] rounded-full bg-snow">
          <span className="absolute -left-[4px] -top-1 size-[10px] rotate-45 rounded-[2px] bg-snow" />
        </span>
      </div>
      <p className="mt-3 text-[11.5px] text-faint">Cut on the beat · captions on every word · hook up front</p>
    </Illus>
  );
}

/** Step 3: the finished edit, an export ring that fills and ticks, and where it's going. */
function PostIllus() {
  const clip = clipById("look-gilded");
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <Illus className="flex items-center justify-center gap-5 px-5">
      <div className="relative aspect-[9/16] h-[186px] overflow-hidden rounded-[16px] border-4 border-white bg-night-4 shadow-[0_18px_36px_-18px_rgb(12_12_12/0.45)] ring-1 ring-edge">{clip && <ShowcaseVideo clip={clip} />}</div>
      <div className="flex w-[132px] flex-col gap-2">
        <div className="flex items-center gap-2.5 rounded-[14px] border border-edge bg-white p-2.5">
          <span className="relative size-[52px] shrink-0">
            <svg viewBox="0 0 52 52" className="size-full -rotate-90" aria-hidden>
              <circle cx="26" cy="26" r={r} fill="none" strokeWidth="4" className="stroke-night-4" />
              <circle cx="26" cy="26" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className="animate-[ring-fill_4.8s_ease-out_infinite] stroke-snow" strokeDasharray={c} style={{ "--c": `${c}` } as CSSProperties} />
            </svg>
            <span className="absolute inset-0 m-auto flex size-6 animate-[check-in_4.8s_ease-out_infinite] items-center justify-center rounded-full bg-snow text-white">
              <IconCheck className="size-3.5" />
            </span>
          </span>
          <span className="text-[11.5px] leading-tight text-fog">
            <b className="block text-[12.5px] text-snow">Exported</b>
            1080p · MP4
          </span>
        </div>
        {["TikTok", "Reels", "Shorts"].map((p, i) => (
          <span key={p} className="flex animate-[chip-pop_4.8s_cubic-bezier(0.22,1,0.36,1)_infinite] items-center justify-between rounded-[12px] border border-edge bg-white px-3 py-2 text-[12px] font-semibold text-snow" style={{ animationDelay: `${2.6 + i * 0.2}s` }}>
            {p} <IconArrowUpRight className="size-3.5" />
          </span>
        ))}
      </div>
    </Illus>
  );
}

const STEPS: Array<{ title: string; text: string; art: ReactNode }> = [
  { title: "Drop your raw clips", text: `Phone videos, a podcast or a Google Drive link. Up to ${maxClipsPaid()} clips at once.`, art: <UploadIllus /> },
  { title: "Pick a template, or just say it", text: "Nine designed looks, from a giant word behind you to a paper collage, or describe the edit in plain words. Cuts, captions, music and effects in a few minutes.", art: <EditIllus /> },
  { title: "Download and post", text: `Export in 9:16, 1:1 or 16:9, with captions in ${CAPTION_LANGUAGES.length} languages. Ask for changes in plain words, any time.`, art: <PostIllus /> },
];

export function Steps() {
  return (
    <section id="how" aria-labelledby="how-h" className="scroll-mt-28 px-5 py-24 sm:py-28">
      <div className="mx-auto max-w-[1180px]">
        <Head id="how-h" title="How it works in 3 steps" sub="No timeline skills, no presets to learn. You bring the footage; KivoEdit does the editing." />
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} data-reveal style={delay(i * 100)} className="flex flex-col rounded-[24px] border border-edge bg-surface p-3 transition duration-300 hover:border-edge-2 hover:shadow-soft">
              {s.art}
              <div className="px-3 pb-3 pt-5">
                <p className="flex items-center gap-2.5 text-[18px] font-semibold tracking-[-0.02em] text-snow">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-snow text-[13px] font-bold text-white">{i + 1}</span>
                  {s.title}
                </p>
                <p className="mt-2 text-[15px] leading-[1.55] text-fog">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div data-reveal className="mt-12 flex justify-center">
          <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-lg">
            {TRIAL_CTA} <IconArrowRight className="size-4" />
          </Link>
          <Link href="/app" className="if-in btn btn-primary btn-lg">
            Open KivoEdit <IconArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ======================= Meet the crew: who does what in an edit, each with a live mock-up ======================= */

type CrewWho = "kivo" | "snip" | "cap" | "beat" | "hue";

function CrewTile({ who, name, job, title, text, className, children }: { who: CrewWho; name: string; job: string; title: string; text: string; className?: string; children: ReactNode }) {
  return (
    <article data-reveal className={cx("crew-tile", className)}>
      <header className="flex items-center gap-3">
        <Kivo character={who} size={56} nap={false} />
        <p className="text-[15px] font-bold text-snow">
          {name} <span className="font-medium text-faint">· {job}</span>
        </p>
      </header>
      <h3 className="mt-4 font-display text-[clamp(21px,1.9vw,25px)] font-bold leading-[1.15] tracking-[-0.025em] text-snow">{title}</h3>
      <p className="mt-2 max-w-[46ch] text-[15px] leading-[1.55] text-fog">{text}</p>
      <div className="crew-demo">{children}</div>
    </article>
  );
}

/** Snip: the ums, false starts and pauses in a real-sounding line are struck out one after another. */
function CutDemo() {
  const words: Array<[string, boolean]> = [
    ["So", false], ["um,", true], ["this is the", false], ["· · 1.4 s", true], ["new setup.", false], ["It", false], ["uh,", true], ["takes", false], ["like,", true], ["two minutes.", false],
  ];
  let cut = 0;
  return (
    <div className="cut-demo">
      <p className="flex flex-wrap gap-x-1.5 gap-y-2 text-[15px] leading-tight text-snow">
        {words.map(([w, gone], i) => (
          <span key={i} className={gone ? "cut-word" : undefined} style={gone ? ({ "--k": cut++ } as CSSProperties) : undefined}>
            {w}
          </span>
        ))}
      </p>
      <p className="mt-4 flex items-center justify-between text-[12.5px] text-faint">
        <span>Cut on word edges · jump cuts hidden with punch-ins</span>
        <span className="rounded-full bg-deep px-2.5 py-1 font-mono text-[11.5px] font-semibold text-white">−4.9 s</span>
      </p>
    </div>
  );
}

/** Cap: captions land word by word on a real edit, the word being said lit in knit blue. */
function CaptionDemo() {
  const clip = clipById("look-pulse");
  const words = ["THIS", "CHANGED", "EVERYTHING"];
  return (
    <div className="caption-demo">
      {clip && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={clip.poster} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      )}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0" />
      <p className="caption-line">
        {words.map((w, i) => (
          <span key={w} className="caption-word" style={{ "--k": i } as CSSProperties}>
            {w}
          </span>
        ))}
      </p>
    </div>
  );
}

/** Beat: cuts snap onto the music's beats as the playhead runs. */
function BeatDemo() {
  const bars = Array.from({ length: 44 }, (_, i) => 22 + Math.round(70 * Math.abs(Math.sin(i * 0.62) * Math.cos(i * 0.19 + 0.8))));
  return (
    <div className="beat-demo">
      <div className="beat-wave">
        {bars.map((h, i) => (
          <span key={i} className={i % 8 === 0 ? "beat-on" : undefined} style={{ height: `${h}%` }} />
        ))}
        {[0, 1, 2].map((k) => (
          <span key={k} aria-hidden className="beat-cut" style={{ "--k": k, left: `${20 + k * 28}%` } as CSSProperties} />
        ))}
        <span aria-hidden className="beat-playhead" />
      </div>
      <p className="mt-3 text-[12.5px] text-faint">Cuts on the beat · music ducked under the voice · sound effects on the hits</p>
    </div>
  );
}

/** Hue: the same frame, raw on the left and graded on the right, the line between them sweeping across. */
function LookDemo() {
  const clip = clipById("look-gilded");
  return (
    <div className="look-demo">
      {clip && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={clip.poster} alt="" loading="lazy" className="look-raw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={clip.poster} alt="" loading="lazy" className="look-graded" />
        </>
      )}
      <span aria-hidden className="look-line" />
      <span className="look-tag left-3">Raw</span>
      <span className="look-tag right-3">Graded</span>
    </div>
  );
}

/** Kivo: the checks he runs on frames of the finished render before you see it. */
function CheckDemo() {
  const checks = ["Hook in the first seconds", "Captions readable on every frame", "Music under the voice", "No black or frozen frames"];
  return (
    <ul className="check-demo">
      {checks.map((c, i) => (
        <li key={c} style={{ "--k": i } as CSSProperties}>
          <span className="check-box">
            <IconCheck className="size-3" />
          </span>
          {c}
        </li>
      ))}
    </ul>
  );
}

export function Crew() {
  return (
    <section id="crew" aria-labelledby="crew-h" className="scroll-mt-28 px-5 py-24 sm:py-28">
      <div className="mx-auto max-w-[1180px]">
        <Head
          id="crew-h"
          title={
            <>
              Meet the <Stitched>crew</Stitched> that edits for you
            </>
          }
          sub="Every KivoEdit video is made by five specialists working together on your footage. Tap one to say hi."
        />
        <div className="grid gap-4 lg:grid-cols-6">
          <CrewTile who="snip" name="Snip" job="cuts" title="Every um, pause and retake, gone" text="Snip reads the transcript word by word and cuts the dead air, false starts and fillers, so the video moves." className="lg:col-span-4">
            <CutDemo />
          </CrewTile>
          <CrewTile who="cap" name="Cap" job="captions" title="Captions on every word" text={`${Object.keys(CAPTION_STYLES).length} caption styles in ${CAPTION_LANGUAGES.length} languages, timed to the speech.`} className="lg:col-span-2">
            <CaptionDemo />
          </CrewTile>
          <CrewTile who="beat" name="Beat" job="music & sound" title="Cut to the beat" text="Music picked for the mood, cuts landed on the beat, and sound effects where they hit." className="lg:col-span-2">
            <BeatDemo />
          </CrewTile>
          <CrewTile who="hue" name="Hue" job="looks" title="A look that fits" text={`Colour, zooms and one of ${PRO_STYLES.length} designed styles, from a chrome word behind you to a story on aged paper.`} className="lg:col-span-2">
            <LookDemo />
          </CrewTile>
          <CrewTile who="kivo" name="Kivo" job="directs" title="Checked before you see it" text="Kivo directs the edit in your style, then watches the render and fixes what he sees." className="lg:col-span-2">
            <CheckDemo />
          </CrewTile>
        </div>
      </div>
    </section>
  );
}

/* ======================= The closing call to action ======================= */

/** The last thing on the home page: the crew cheering on a navy panel, and the trial. */
export function FinalCta() {
  const plan = PLANS[TRIAL.plan];
  return (
    <section aria-labelledby="final-h" className="px-3 pb-6 sm:px-4">
      <div data-reveal className="final-cta knit-light relative overflow-hidden rounded-[32px] bg-deep px-6 py-16 text-center text-white sm:px-10 sm:py-20">
        <div aria-hidden className="mx-auto flex max-w-full items-end justify-center gap-0.5 sm:gap-2">
          {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
            <Kivo key={c} character={c} mood={c === "kivo" ? "cheer" : "idle"} size={c === "kivo" ? "clamp(62px, 18vw, 96px)" : "clamp(42px, 12.5vw, 64px)"} nap={false} />
          ))}
        </div>
        <h2 id="final-h" className="mx-auto mt-8 max-w-[18ch] font-display text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[1.04] tracking-[-0.04em]">
          Your crew is ready when you are.
        </h2>
        <p className="mx-auto mt-5 max-w-[40ch] text-[17px] leading-[1.55] text-white/75">
          Drop your clips and get a finished video in a few minutes. ${TRIAL.price} for {TRIAL.days} days of {plan.name}, then ${plan.usd.monthly}/month. Cancel anytime.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-lg w-full sm:w-auto">
            {TRIAL_CTA} <IconArrowRight className="size-4" />
          </Link>
          <Link href="/app" className="if-in btn btn-primary btn-lg w-full sm:w-auto">
            Open KivoEdit <IconArrowRight className="size-4" />
          </Link>
          <Link href="/pricing" className="btn btn-lg w-full text-white ring-1 ring-white/25 hover:bg-white/10 sm:w-auto">
            See every plan
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ======================= Try it for $1 (a trial card with real facts, no countdown) ======================= */

/** The one $1 offer on the site: it leads the pricing section, above the monthly plans. */
export function TrialCard() {
  // Sign-in first; a visitor who is already signed in goes straight on to the trial (app/login/page.tsx).
  const trial = TRIAL_HREF;
  const plan = PLANS[TRIAL.plan];
  const facts: Array<[string, string]> = [
    [String(TRIAL.days), "days of full access"],
    [String(TRIAL.videos), TRIAL.videos === 1 ? "video to make" : "videos to make"],
    [plan.resolution, plan.watermark ? "export" : "no watermark"],
  ];
  return (
    <div id="trial" aria-labelledby="trial-h" data-reveal className="mx-auto grid max-w-[1100px] scroll-mt-28 items-stretch gap-6 rounded-[28px] border border-edge bg-white p-6 shadow-lift md:grid-cols-[1.05fr_1fr] md:p-10">
        <div className="flex flex-col">
          <span className="w-fit rounded-full bg-deep px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.04em] text-white">{TRIAL.days}-day trial</span>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[12px] border border-edge bg-white">
              <LogoMark className="size-7" />
            </span>
            <h2 id="trial-h" className="font-display text-[clamp(26px,2.8vw,34px)] font-bold leading-[1.08] tracking-[-0.03em] text-snow">
              Full-access KivoEdit
            </h2>
          </div>
          <p className="mt-4 max-w-md text-[15.5px] leading-[1.6] text-fog">
            Every {plan.name} feature for {TRIAL.days} days to test the whole KivoEdit workflow on {TRIAL.videos === 1 ? "a video" : `${TRIAL.videos} videos`}. Then ${plan.usd.monthly}/month with {plan.videos} videos a month, unless you cancel before the trial ends.
          </p>
          <p className="mt-6 font-display text-[clamp(50px,5.4vw,72px)] font-extrabold leading-none tracking-[-0.05em] text-snow">
            Just <Stitched delay={300}>${TRIAL.price}</Stitched>
          </p>
          <Link href={trial} className="btn btn-primary btn-lg mt-7 w-full">
            Try KivoEdit for ${TRIAL.price} <IconArrowRight className="size-4" />
          </Link>
          <p className="mt-3 text-center text-[13px] text-faint">Secure checkout by Whop · cancel in one click</p>
        </div>
        <div className="flex flex-col justify-center rounded-[22px] bg-surface p-5 sm:p-7">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {facts.map(([v, l]) => (
              <div key={l} className="flex flex-col items-center rounded-[16px] border border-edge bg-white px-1.5 py-4 text-center sm:px-2 sm:py-5">
                <span className="text-[clamp(26px,3vw,40px)] font-semibold leading-none tracking-[-0.04em] text-snow">{v}</span>
                <span className="mt-2 text-[11.5px] leading-tight text-faint sm:text-[12.5px]">{l}</span>
              </div>
            ))}
          </div>
          <ul className="mt-6 grid gap-x-4 gap-y-2.5 text-[14px] text-fog sm:grid-cols-2">
            {["Every template and caption style", "Full editor and AI chat", "Shorts from long videos", "Changes in plain words"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <IconCheck className="size-4 shrink-0 text-snow" />
                {t}
              </li>
            ))}
          </ul>
        </div>
    </div>
  );
}

