"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { CaptionStyleId, Vibe } from "@/engine/types";
import { Kivo } from "../brand/Kivo";
import type { KivoMood } from "../brand/kivo-art";
import { IconArrowRight, IconFilm } from "../icons";
import { cx } from "../ui";
import { Composer, type ComposerHandle, type ComposerMode, type ComposerPlan, type ComposerStage } from "./Composer";
import type { ProjectCardData } from "./Projects";
import { CaptionGrid, ShortsSteps, StyleGrid } from "./StartGallery";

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

/** What Kivo says under the greeting once footage is in, by the composer's way in. */
const READY_LINE: Record<ComposerMode, string> = {
  edit: "Got it. Tell me what you want, or pick a template.",
  enhance: "Got it. Pick a caption look, then Create.",
  shorts: "Got it. Press Create and I'll find the best moments.",
};

const GALLERY: Record<ComposerMode, { title: string; sub: string }> = {
  edit: { title: "Start from a template", sub: "Every card is a real KivoEdit edit. Viral edits need no one talking: cars, sport, gym, parties. Or show KivoEdit a video you love and it edits yours the same way." },
  enhance: { title: "Pick your captions", sub: "Word-by-word captions with the spoken word lit up. Key words, emojis and zooms come with them." },
  shorts: { title: "How Shorts work", sub: "Each Short uses one video from your plan." },
};

/**
 * The app home: Kivo's greeting, one composer with three ways in (AI edit, Add captions, Long video → Shorts), the
 * gallery that goes with the chosen way (edit styles, caption looks, or how Shorts work), and the recent videos.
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
  const [mode, setMode] = useState<ComposerMode>(initial.mode ?? "edit");
  const [formatId, setFormatId] = useState(initial.format ?? "auto");
  const [caption, setCaption] = useState<CaptionStyleId | "auto">(initial.caption ?? "auto");
  const [reference, setReference] = useState<string | null>(null);
  const running = recent.filter((p) => p.status === "processing" || p.status === "queued").length;
  const composerTop = useRef<HTMLDivElement>(null);

  // Kivo waves hello, then follows the composer: perks up while files are dragged over, cheers when footage lands,
  // works while it sends, and frowns at a problem. Between those it idles (blinks, watches the pointer, naps).
  const [stage, setStage] = useState<ComposerStage>("empty");
  const [waving, setWaving] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setWaving(false), 2600);
    return () => window.clearTimeout(t);
  }, []);
  const [cheer, setCheer] = useState(false);
  const lastStage = useRef<ComposerStage>("empty");
  useEffect(() => {
    const was = lastStage.current;
    lastStage.current = stage;
    if (stage !== "ready" || (was !== "empty" && was !== "drag")) return;
    setCheer(true);
    const t = window.setTimeout(() => setCheer(false), 1400);
    return () => {
      window.clearTimeout(t);
      setCheer(false);
    };
  }, [stage]);
  const mood: KivoMood = stage === "sending" ? "render" : stage === "error" ? "oops" : stage === "drag" ? "listen" : cheer ? "cheer" : waving ? "wave" : running > 0 ? "render" : "idle";
  const line =
    stage === "sending" ? (
      "On it! Sending your footage."
    ) : stage === "error" ? (
      "Something needs a fix. The note under the box says what."
    ) : stage === "drag" ? (
      "Drop them in the box."
    ) : stage === "ready" ? (
      READY_LINE[mode]
    ) : running > 0 ? (
      <>
        I&apos;m editing {running} {running === 1 ? "video" : "videos"} for you.{" "}
        <Link href="/app/projects" className="font-medium text-snow underline underline-offset-2">
          See {running === 1 ? "it" : "them"}
        </Link>
      </>
    ) : recent.length === 0 ? (
      "Drop a clip below and I'll edit it."
    ) : (
      "Ready when you are."
    );

  // Picking from the gallery scrolls the composer back into view on phones, where it's off screen.
  const toComposer = useCallback(() => {
    const el = composerTop.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div className="relative isolate min-h-[calc(100dvh-4rem)] overflow-hidden">
      <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <div className="flex min-w-0 items-end gap-2.5">
            <span className="kivo-enter shrink-0" style={d(80)}>
              <Kivo mood={mood} size={54} />
            </span>
            <div className="anim mb-2 min-w-0 rounded-[18px] rounded-bl-[6px] border border-edge bg-white px-3.5 py-2 shadow-[0_8px_22px_-14px_rgb(12_12_12/0.3)]" style={d(220)}>
              <p className="text-[14.5px] font-semibold text-snow" suppressHydrationWarning>
                {hello}
                {first ? `, ${first}` : ""}!
              </p>
              <p className="text-[13px] leading-snug text-fog">{line}</p>
            </div>
          </div>
          <Link href="/app/projects" className="chip-glass anim-tile hidden h-10 items-center gap-2.5 rounded-full pl-3.5 pr-1.5 text-[13.5px] text-fog transition hover:text-snow sm:inline-flex" style={d(200)}>
            <span aria-hidden className={cx("size-2 rounded-full", running > 0 ? "animate-blink bg-snow" : "bg-edge-2")} />
            {running > 0 ? "Edits running" : "No edits running"}
            <span className="min-w-7 rounded-full bg-night-4 px-2 py-0.5 text-center text-[12px] font-semibold tabular-nums text-snow">{running}</span>
          </Link>
        </div>

        <div className="mx-auto max-w-[860px] pb-6 pt-6 text-center sm:pt-8">
          <h1 className="anim text-[clamp(28px,3.2vw,40px)] font-medium leading-[1.1] tracking-[-0.02em] text-snow" style={d(240)}>
            What are we <span className="accent">making</span> today?
          </h1>
          <p className="anim mx-auto mt-3 max-w-[560px] text-[16px] text-fog" style={d(320)}>
            Drop your footage, then pick a template, show KivoEdit a video to copy, or just tell the AI what you want. Face or faceless, every edit comes back ready to post.
          </p>

          <div ref={composerTop} className="anim mt-7 scroll-mt-20 text-left" style={d(400)}>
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
              onFormatChange={setFormatId}
              onCaptionChange={setCaption}
              onReferenceChange={setReference}
              onStageChange={setStage}
            />
          </div>
        </div>

        <section aria-labelledby="gallery-h" className="anim pb-14" style={d(520)}>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="gallery-h" className="text-[19px] font-semibold tracking-[-0.01em] text-snow">
                {GALLERY[mode].title}
              </h2>
              <p className="mt-1 text-[14px] text-fog">{GALLERY[mode].sub}</p>
            </div>
          </div>
          {mode === "edit" && (
            <StyleGrid
              value={formatId}
              reference={reference}
              onPick={(id) => {
                ref.current?.pickFormat(id);
                toComposer();
              }}
              onReference={() => {
                ref.current?.openReference();
                toComposer();
              }}
            />
          )}
          {mode === "enhance" && (
            <CaptionGrid
              value={caption}
              onPick={(id) => {
                ref.current?.pickCaption(id);
                toComposer();
              }}
            />
          )}
          {mode === "shorts" && <ShortsSteps />}
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="recent-h" className="anim mx-auto max-w-[860px] pb-24" style={d(620)}>
            <div className="flex items-center justify-between">
              <h2 id="recent-h" className="text-[15px] font-semibold text-snow">
                Recent videos
              </h2>
              <Link href="/app/projects" className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[14px] font-medium text-fog transition hover:text-snow">
                See all <IconArrowRight className="size-3.5" />
              </Link>
            </div>
            <ol className="mt-2 divide-y divide-edge rounded-[18px] border border-edge bg-white">
              {recent.slice(0, 5).map((p) => {
                const st = STATUS[p.status] ?? STATUS.draft!;
                return (
                  <li key={p.id}>
                    <Link href={`/app/p/${p.id}`} className="flex min-h-16 items-center gap-3 px-3 py-2 transition first:rounded-t-[18px] last:rounded-b-[18px] hover:bg-surface">
                      <span className="relative h-12 w-[28px] shrink-0 overflow-hidden rounded-md bg-night-4 ring-1 ring-black/5">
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
          </section>
        )}
      </div>
    </div>
  );
}
