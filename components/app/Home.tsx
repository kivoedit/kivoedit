"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CaptionStyleId, Vibe } from "@/engine/types";
import { IconArrowRight, IconFilm, IconLink, IconUpload, IconWand } from "../icons";
import { cx } from "../ui";
import { Composer, type ComposerHandle, type ComposerPlan } from "./Composer";
import type { ProjectCardData } from "./Projects";

const greeting = (h: number) => (h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const STATUS: Record<string, { label: string; cls: string }> = {
  ready: { label: "Ready", cls: "bg-success/15 text-success" },
  processing: { label: "Editing", cls: "bg-night-4 text-snow" },
  queued: { label: "Queued", cls: "bg-night-4 text-snow" },
  failed: { label: "Failed", cls: "bg-danger/15 text-danger" },
  draft: { label: "Draft", cls: "bg-surface text-fog ring-1 ring-edge" },
};
const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** Ref 02's glass iris, drawn in CSS (no video to download). It opens with a circular clip, then slowly turns. */
function Orb() {
  return (
    <div aria-hidden className="orb mx-auto" style={d(200)}>
      <div className="orb-core">
        <div className="orb-swirl" />
      </div>
      <div className="orb-glass" />
    </div>
  );
}

/** Ref 02's headline: uppercase, and each word rises out of its own mask. */
function RisingWords({ text, start }: { text: string; start: number }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i} className="mask-line mr-[0.28em] last:mr-0">
          <span style={d(start + i * 70)}>{w}</span>
        </span>
      ))}
    </>
  );
}

/**
 * The app home, laid out like Ref 02's assistant: the light from the top, the segmented mode toggle and the status pill,
 * the orb, a greeting, the uppercase headline, the composer in a gradient hairline, three quick actions and the recent
 * list. Every action drives the existing composer.
 */
export function Home({
  name,
  plan,
  appEditor = true,
  initial,
  recent,
}: {
  name: string;
  plan: ComposerPlan;
  appEditor?: boolean;
  initial: { prompt?: string; style?: Vibe | "auto"; link?: string; caption?: CaptionStyleId; mode?: "edit" | "enhance"; format?: string };
  recent: ProjectCardData[];
}) {
  const ref = useRef<ComposerHandle>(null);
  const first = name.split(" ")[0];
  // The time of day only exists in the browser; render a neutral line first so server and client agree.
  const [hello, setHello] = useState("Welcome back");
  useEffect(() => setHello(greeting(new Date().getHours())), []);
  const [mode, setMode] = useState<"edit" | "enhance">(initial.mode ?? "edit");
  // Edits the worker is on right now, from your latest projects.
  const running = recent.filter((p) => p.status === "processing" || p.status === "queued").length;

  const actions: Array<{ icon: React.ReactNode; tone: string; title: string; sub: string; run: () => void }> = [
    { icon: <IconUpload className="size-5" />, tone: "bg-night-4 text-snow ring-edge", title: "Upload raw clips", sub: "From your phone or computer", run: () => ref.current?.openFiles() },
    { icon: <IconLink className="size-5" />, tone: "bg-night-4 text-snow ring-edge", title: "Paste a link", sub: "Google Drive, Dropbox or a video URL", run: () => ref.current?.openLink() },
    { icon: <IconWand className="size-5" />, tone: "bg-night-4 text-snow ring-edge", title: "Polish my own cut", sub: "Keep my edit, add captions and sound", run: () => ref.current?.pickFormat("polish") },
  ];

  return (
    <div className="relative isolate min-h-[calc(100dvh-4rem)] overflow-hidden">
      <div aria-hidden className="beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px]" />

      {/* Under the top bar: the mode toggle on the left, the status pill on the right. */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6">
        <div role="radiogroup" aria-label="What KivoEdit does" className="anim-tile relative grid grid-cols-2 rounded-full border border-edge bg-surface p-1" style={d(300)}>
          <span aria-hidden className={cx("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", mode === "enhance" && "translate-x-full")} />
          {(
            [
              ["edit", "Auto edit"],
              ["enhance", "Polish my cut"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => mode !== m && ref.current?.pickFormat(m === "enhance" ? "polish" : "auto")}
              className={cx("relative z-10 h-9 min-w-[118px] rounded-full px-4 text-[13.5px] font-semibold transition-colors", mode === m ? "text-snow" : "text-faint hover:text-snow")}
            >
              {label}
            </button>
          ))}
        </div>
        <Link href="/app/projects" className="chip-glass anim-tile inline-flex h-10 items-center gap-2.5 rounded-full pl-3.5 pr-1.5 text-[13.5px] text-fog transition hover:text-snow" style={d(340)}>
          <span aria-hidden className={cx("size-2 rounded-full", running > 0 ? "animate-blink bg-snow" : "bg-edge-2")} />
          {running > 0 ? "Edits running" : "No edits running"}
          <span className="min-w-7 rounded-full bg-night-4 px-2 py-0.5 text-center text-[12px] font-semibold tabular-nums text-snow">{running}</span>
        </Link>
      </div>

      <div className="relative mx-auto max-w-[740px] px-4 pb-12 pt-8 text-center sm:px-6 sm:pt-10">
        <Orb />
        <p className="anim mt-7 text-[17px] text-faint" style={d(420)} suppressHydrationWarning>
          {hello}
          {first ? `, ${first}` : ""}
        </p>
        <h1 className="mt-2 text-[clamp(26px,2.6vw,34px)] font-medium uppercase leading-[1.12] tracking-[-0.01em] text-snow">
          <RisingWords text="What are we making today?" start={480} />
        </h1>
        <p className="anim mt-3 text-[16px] text-fog" style={d(700)}>
          Drop raw clips, pick a format. KivoEdit edits everything.
        </p>

        <div className="anim mt-8 text-left" style={d(780)}>
          {!appEditor && (
            <div className="mb-4 flex flex-col items-start gap-3 rounded-[16px] border border-edge bg-surface p-4 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm text-snow">
                You are on the <b>{plan.name}</b> plan: your AI agent (Claude, Codex, Cursor or ChatGPT) does the editing. Uploads and downloads work here; to edit inside KivoEdit, upgrade to Creator.
              </p>
              <div className="flex shrink-0 gap-2">
                <Link href="/app/connections" className="btn btn-white btn-sm">
                  Connect your AI
                </Link>
                <Link href="/app/billing?plan=creator" className="btn btn-primary btn-sm">
                  Upgrade
                </Link>
              </div>
            </div>
          )}
          <Composer
            ref={ref}
            plan={plan}
            initialPrompt={initial.prompt}
            initialStyle={initial.style}
            initialLink={initial.link}
            initialCaption={initial.caption}
            initialMode={initial.mode}
            initialFormat={initial.format}
            onModeChange={setMode}
          />
        </div>

        <ul className="mt-4 grid gap-3 text-left sm:grid-cols-3">
          {actions.map((a, i) => (
            <li key={a.title} className="anim" style={d(860 + i * 70)}>
              <button type="button" onClick={a.run} className="card card-hover flex h-full w-full items-center gap-3 rounded-[14px] p-3.5 text-left sm:flex-col sm:items-start sm:gap-3 sm:p-4">
                <span className={cx("flex size-10 shrink-0 items-center justify-center rounded-[12px] ring-1", a.tone)}>{a.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-snow">{a.title}</span>
                  <span className="mt-0.5 block text-[13px] text-faint">{a.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="recent-h" className="anim relative mx-auto max-w-[740px] px-4 pb-24 sm:px-6" style={d(1080)}>
          <h2 id="recent-h" className="text-[14px] font-medium text-fog">
            Recent videos
          </h2>
          {/* Ref 02's history: a thin tree line on the left, the list fading out towards the bottom. */}
          <ol className="relative mt-3 border-l border-edge-2 pl-4 [mask-image:linear-gradient(to_bottom,#000_62%,rgb(0_0_0/0.25))]">
            {recent.slice(0, 4).map((p) => {
              const st = STATUS[p.status] ?? STATUS.draft!;
              return (
                <li key={p.id} className="relative before:absolute before:-left-4 before:top-1/2 before:h-px before:w-3 before:bg-edge-2">
                  <Link href={`/app/p/${p.id}`} className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 py-1.5 transition hover:bg-surface">
                    <span className="relative h-11 w-[26px] shrink-0 overflow-hidden rounded-md bg-night-4 ring-1 ring-black/5">
                      {p.thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
                      ) : (
                        <IconFilm className="absolute inset-0 m-auto size-3.5 text-faint" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-snow">{p.title}</span>
                      <span className="mt-0.5 block text-[12.5px] text-faint sm:hidden">{day(p.updatedAt)}</span>
                    </span>
                    <span className={cx("hidden shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold sm:inline", st.cls)}>{st.label}</span>
                    <span className="hidden w-14 shrink-0 text-right text-[13px] text-faint sm:block">{day(p.updatedAt)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link href="/app/projects" className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[14px] font-medium text-fog transition hover:text-snow">
            See more <IconArrowRight className="size-3.5" />
          </Link>
        </section>
      )}
    </div>
  );
}
