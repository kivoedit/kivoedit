import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { VIBE_PRESETS } from "@/engine/presets";
import { FORMATS } from "@/lib/formats";
import { PLANS, TRIAL } from "@/lib/plans";
import showcase from "@/lib/showcase.json";
import { LogoMark } from "../art";
import { IconArrowRight, IconArrowUpRight, IconCheck, IconSpark, IconUpload } from "../icons";
import { cx } from "../ui";
import { AppCarousel } from "./AppCarousel";
import { delay, H2, Head, login } from "./Landing";
import { ShowcaseVideo } from "./media";
import { ShowcaseClient, type ShowcaseItem } from "./ShowcaseClient";
import { clipById } from "./showcase-data";

/* ======================= 3. Videos edited by EditMax ======================= */

const GFX: Record<string, string> = { off: "Off", subtle: "Subtle", rich: "Rich" };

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
        ["Style", f.vibe === "auto" ? "AI picks" : VIBE_PRESETS[f.vibe].label],
        ["Captions", f.captions === "auto" ? "AI picks" : CAPTION_STYLES[f.captions].label],
        ["Length", f.length === "auto" ? "Fits your footage" : `${f.length} seconds`],
        ["Motion graphics", GFX[f.graphics] ?? f.graphics],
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
            Videos edited by <span className="accent">EditMax</span>
          </>
        }
        sub="Every clip here is a real EditMax export of free stock footage. Turn the sound on to hear the music and the cuts."
        className="mb-8 px-5 sm:mb-10"
      />
      <div data-reveal>
        <ShowcaseClient items={items} />
      </div>
    </section>
  );
}

/* ======================= 4. Three steps, each with a live mock-up (clippfy.pro's workflow cards) ======================= */

function Illus({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("illus relative h-[230px] overflow-hidden rounded-[18px] border border-edge bg-white", className)}>{children}</div>;
}

/** Step 1: three real clips drop into the upload box one after another, each filling its upload bar. */
function UploadIllus() {
  const thumbs = ["raw-gym", "travel", "podcast"];
  return (
    <Illus>
      <div className="absolute inset-x-5 bottom-5 top-5 flex flex-col items-center justify-end rounded-[14px] border-2 border-dashed border-edge-2 bg-surface/60 pb-5">
        <span className="btn-primary flex size-10 items-center justify-center rounded-full">
          <IconUpload className="size-[18px]" />
        </span>
        <p className="mt-2.5 text-[13.5px] font-semibold text-snow">Drop clips or paste a link</p>
        <p className="mt-0.5 text-[11.5px] text-faint">Phone videos · Google Drive · up to 30 clips</p>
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

const GYM = (showcase as Array<{ id: string; poster: string }>).find((c) => c.id === "gym")?.poster ?? "";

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
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-white px-2.5 py-1 text-[11.5px] font-semibold text-snow">
          <IconSpark className="size-3.5 animate-[spin_4s_linear_infinite]" /> EditMax is editing
        </span>
        <span className="font-mono text-[12px] text-faint">00:08</span>
      </div>
      <div className="relative mt-4 space-y-2">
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
  const clip = clipById("golden");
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
  { title: "Drop your raw clips", text: "Phone videos, a podcast or a Google Drive link. Up to 30 clips at once.", art: <UploadIllus /> },
  { title: "EditMax edits everything", text: "Cuts, captions, music, a hook and motion graphics, in about two minutes.", art: <EditIllus /> },
  { title: "Download and post", text: "Export in 9:16, 1:1 or 16:9. Ask for changes in plain words, any time.", art: <PostIllus /> },
];

export function Steps({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="how" aria-labelledby="how-h" className="scroll-mt-28 px-5 py-24 sm:py-28">
      <div className="mx-auto max-w-[1180px]">
        <Head id="how-h" title="How it works in 3 steps" sub="No timeline skills, no presets to learn. You bring the footage; EditMax does the editing." />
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

        {/* Or skip the app: your AI asks EditMax over MCP (the three-card stack turns one step every 1.5 s). */}
        <div data-reveal className="mt-4 grid items-center gap-10 rounded-[24px] border border-edge bg-white px-6 py-10 shadow-soft sm:px-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-[14px] font-semibold text-faint">Or let your AI do it</p>
            <h3 className="mt-3 text-[clamp(26px,2.6vw,34px)] font-semibold leading-[1.12] tracking-[-0.03em] text-snow">Ask ChatGPT, Claude or Cursor. EditMax does the edit.</h3>
            <p className="mt-3 max-w-md text-[16px] leading-[1.6] text-fog">Connect your AI once. Then ask for a video in your chat, and it comes back edited, with a link to download.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={signedIn ? "/app/connections" : login("/app/connections")} className="btn btn-white btn-md">
                Connect your AI <IconArrowRight className="size-4" />
              </Link>
              <span className="text-[13.5px] text-faint">
                Agent plan ${PLANS.agent.usd.monthly}/mo · {PLANS.agent.videos} videos
              </span>
            </div>
          </div>
          <AppCarousel />
        </div>
        <div data-reveal className="mt-12 flex justify-center">
          <Link href={signedIn ? "/app" : login("/app")} className="btn btn-primary btn-lg">
            Try it for free <IconArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ======================= 7. Try it for $1 (clippfy.pro's trial card, with real facts instead of a countdown) ======================= */

export function TrialCard({ signedIn }: { signedIn: boolean }) {
  const trial = signedIn ? "/app/billing?plan=trial" : login("/app/billing?plan=trial");
  const plan = PLANS[TRIAL.plan];
  const facts: Array<[string, string]> = [
    [String(TRIAL.days), "days of full access"],
    [String(plan.videos), "videos to make"],
    [plan.resolution, plan.watermark ? "export" : "no watermark"],
  ];
  return (
    <section id="trial" aria-labelledby="trial-h" className="scroll-mt-28 px-5 pb-24 sm:pb-28">
      <div data-reveal className="mx-auto grid max-w-[1100px] items-stretch gap-6 rounded-[28px] border border-edge bg-white p-6 shadow-lift md:grid-cols-[1.05fr_1fr] md:p-10">
        <div className="flex flex-col">
          <span className="w-fit rounded-full bg-deep px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.04em] text-white">{TRIAL.days}-day trial</span>
          <div className="mt-5 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-[12px] border border-edge bg-white">
              <LogoMark className="size-7" />
            </span>
            <h2 id="trial-h" className="text-[clamp(26px,2.8vw,34px)] font-semibold tracking-[-0.03em] text-snow">
              Full-access EditMax
            </h2>
          </div>
          <p className="mt-4 max-w-md text-[15.5px] leading-[1.6] text-fog">
            Every {plan.name} feature for {TRIAL.days} days to test the whole EditMax workflow. Then ${plan.usd.monthly}/month unless you cancel before the trial ends.
          </p>
          <p className="mt-6 text-[clamp(48px,5vw,64px)] font-semibold leading-none tracking-[-0.05em] text-snow">Just ${TRIAL.price}</p>
          <Link href={trial} className="btn btn-primary btn-lg mt-7 w-full">
            Try EditMax for ${TRIAL.price} <IconArrowRight className="size-4" />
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
            {["All 12 caption styles", "Full editor and AI chat", "Music and motion graphics", "Works with your AI (MCP)"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <IconCheck className="size-4 shrink-0 text-snow" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

