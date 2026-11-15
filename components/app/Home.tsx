"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { CaptionStyleId, Vibe } from "@/engine/types";
import type { SceneId } from "../scenes";
import { PhoneMock } from "../marketing/mock";
import { IconArrowRight } from "../icons";
import { cx } from "../ui";
import { Composer, type ComposerHandle, type ComposerPlan } from "./Composer";
import { ProjectGrid, type ProjectCardData } from "./Projects";

const CHIPS: Array<{ label: string; style: Vibe | "auto"; prompt: string }> = [
  { label: "Montage", style: "hype", prompt: "Montage of my best moments, cut to the beat" },
  { label: "Vlog", style: "vlog", prompt: "Vlog in the order I filmed it, keep my voice clear" },
  { label: "Talking head", style: "talking", prompt: "Remove the pauses and filler words, add a hook at the start" },
  { label: "Gym reel", style: "fitness", prompt: "Aggressive gym reel, hard cuts on every beat" },
  { label: "Travel", style: "vlog", prompt: "Travel edit with place labels and upbeat music" },
  { label: "Aesthetic", style: "aesthetic", prompt: "Soft aesthetic edit, slow and dreamy, minimal captions" },
  { label: "Cinematic", style: "cinematic", prompt: "Cinematic edit with slow push-ins and fades" },
  { label: "Funny", style: "funny", prompt: "Funny moments, snappy timing, boxed captions" },
];

const RECIPES: Array<{ title: string; style: Vibe; prompt: string; scene: SceneId; words: string[]; hook?: string }> = [
  { title: "Hook + number reveals", style: "talking", scene: "podcast", words: ["3", "things", "nobody", "tells", "you"], hook: "WATCH THIS", prompt: "Talking head: punchy hook in the first second, show the numbers I mention, rich motion graphics" },
  { title: "30s gym transformation", style: "fitness", scene: "gym", words: ["one", "more", "rep"], hook: "DAY 47", prompt: "30 second gym reel, start with my heaviest set, max animation, big captions" },
  { title: "Trip recap in 45s", style: "vlog", scene: "beach", words: ["day", "one", "in", "bali"], prompt: "45 second trip recap in order, place callouts, keep my voice" },
  { title: "Slow morning routine", style: "aesthetic", scene: "kitchen", words: ["little", "rituals", "matter"], prompt: "Aesthetic morning routine, slow push-ins, minimal captions, calm music" },
  { title: "Funniest moments", style: "funny", scene: "city", words: ["she", "did", "NOT", "say", "that"], prompt: "Cut the funniest moments, impact words on the punchlines" },
  { title: "Product in 15 seconds", style: "hype", scene: "street", words: ["link", "in", "bio"], hook: "NEW DROP", prompt: "15 second product video, fast cuts, hook text, end card 'link in bio'" },
];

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
  initial: { prompt?: string; style?: Vibe | "auto"; link?: string; caption?: CaptionStyleId; mode?: "edit" | "enhance" };
  recent: ProjectCardData[];
}) {
  const ref = useRef<ComposerHandle>(null);
  const [tab, setTab] = useState<"recent" | "recipes">(recent.length ? "recent" : "recipes");
  const first = name.split(" ")[0];
  const apply = (style: Vibe | "auto", prompt: string) => {
    ref.current?.apply({ style, prompt });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="aurora-night grain min-h-dvh">
      <div className="relative z-[2] mx-auto max-w-4xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <h1 className="text-balance text-center font-display text-[36px] font-extrabold leading-[1.05] tracking-[-0.04em] text-snow sm:text-[52px]">
          What are we making today{first ? <>, <span className="text-volt">{first}</span></> : ""}?
        </h1>
        <p className="mt-3 text-center text-fog">Drop your footage or paste a link, then describe the video.</p>
        <div className="mt-9">
          {!appEditor && (
            <div className="mb-4 flex flex-col items-start gap-3 rounded-2xl border border-volt/30 bg-volt/[0.06] p-4 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm text-snow/85">
                You are on the <b>{plan.name}</b> plan: your AI agent (Claude, Codex, Cursor or ChatGPT) does the editing. Uploads and downloads work here; to edit inside Volt, upgrade to Creator.
              </p>
              <div className="flex shrink-0 gap-2">
                <Link href="/app/connections" className="rounded-xl border border-edge-2 px-3 py-2 text-sm text-snow hover:border-fog">
                  Connect your AI
                </Link>
                <Link href="/app/billing?plan=creator" className="rounded-xl bg-volt px-3 py-2 text-sm font-semibold text-ink">
                  Upgrade
                </Link>
              </div>
            </div>
          )}
          <Composer ref={ref} plan={plan} initialPrompt={initial.prompt} initialStyle={initial.style} initialLink={initial.link} initialCaption={initial.caption} initialMode={initial.mode} />
        </div>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
          {CHIPS.map((c) => (
            <button key={c.label} type="button" onClick={() => apply(c.style, c.prompt)} className="shrink-0 rounded-full border border-edge bg-night-3/80 px-3.5 py-1.5 text-[13px] text-snow/80 transition hover:border-edge-2 hover:text-snow">
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative z-[2] mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="rounded-[28px] border border-edge bg-night-2/80 p-4 backdrop-blur sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-edge bg-night-3 p-0.5">
              {(["recent", "recipes"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTab(t)} className={cx("h-8 rounded-full px-4 text-sm transition", tab === t ? "bg-snow text-ink" : "text-snow/70 hover:text-snow")}>
                  {t === "recent" ? "Your projects" : "Recipes"}
                </button>
              ))}
            </div>
            {tab === "recent" && recent.length > 0 && (
              <Link href="/app/projects" className="inline-flex items-center gap-1 text-sm text-fog hover:text-snow">
                All projects <IconArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
          {tab === "recent" ? (
            <ProjectGrid
              items={recent}
              empty={
                <div className="py-14 text-center">
                  <p className="text-2xl font-semibold tracking-tight text-snow">No videos yet.</p>
                  <p className="mt-2 text-sm text-fog">Drop some clips above — or start from a recipe.</p>
                  <button type="button" onClick={() => setTab("recipes")} className="mt-5 text-sm text-volt underline">
                    Browse recipes
                  </button>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {RECIPES.map((r) => (
                <button key={r.title} type="button" onClick={() => apply(r.style, r.prompt)} className="group text-left">
                  <PhoneMock scene={r.scene} caption={r.style === "talking" || r.style === "fitness" || r.style === "hype" ? "bold" : r.style === "funny" ? "comic" : "minimal"} words={r.words} hook={r.hook} progress={false} className="w-full transition duration-300 group-hover:-translate-y-1" />
                  <p className="mt-2.5 text-sm text-snow">{r.title}</p>
                  <p className="line-clamp-2 text-xs text-fog">{r.prompt}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
