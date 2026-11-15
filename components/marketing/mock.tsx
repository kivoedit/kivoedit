"use client";
import { useEffect, useState, type ReactNode } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import type { CaptionStyleId } from "@/engine/types";
import { setMotionPaused, useMotionPaused } from "@/lib/motion";
import { CaptionLine, captionBottom } from "../captionLine";
import { IconCheck, IconPause, IconPlay } from "../icons";
import { Scene, type Grade, type SceneId } from "../scenes";
import { cx } from "../ui";

/* ---------------- timing ---------------- */

function useTick(ms: number) {
  const paused = useMotionPaused();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setT((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms, paused]);
  return t;
}

/** Word-by-word captions, chunked the way the style chunks them in the export. */
export function KineticCaption({ styleId, words, interval = 400 }: { styleId: CaptionStyleId; words: string[]; interval?: number }) {
  const t = useTick(interval);
  const per = Math.max(1, Math.min(4, CAPTION_STYLES[styleId].wordsPerChunk));
  const idx = t % words.length;
  const chunk = Math.floor(idx / per);
  const shown = words.slice(chunk * per, chunk * per + per);
  return (
    <span key={`${styleId}-${chunk}`} className="inline-block animate-[pop_.26s_cubic-bezier(.2,1.5,.4,1)_both]">
      <CaptionLine styleId={styleId} words={shown} active={idx % per} />
    </span>
  );
}

/* ---------------- phone ---------------- */

export function PhoneMock({
  scene,
  caption,
  words,
  grade = "none",
  hook,
  children,
  className,
  progress = true,
  letterbox = false,
  zoom = false,
  bezel = true,
}: {
  scene: SceneId;
  caption?: CaptionStyleId;
  words?: string[];
  grade?: Grade;
  hook?: string;
  children?: ReactNode;
  className?: string;
  progress?: boolean;
  letterbox?: boolean;
  zoom?: boolean;
  bezel?: boolean;
}) {
  // The outer element is the size container; the frame inside sizes its radius/bezel in container units.
  return (
    <div className={cx("phone relative aspect-[9/16]", className)}>
      <div
        className={cx(
          "absolute inset-0 overflow-hidden bg-black",
          bezel ? "rounded-[12cqw] border-[2.2cqw] border-[#1c1d1a] shadow-[0_30px_70px_-30px_rgb(0_0_0/0.9)] ring-1 ring-white/10" : "rounded-[7cqw]",
        )}
      >
      <div className={cx("absolute inset-0 transition-transform duration-700", zoom && "scale-[1.16]")}>
        <Scene id={scene} grade={grade} />
      </div>
      {letterbox && (
        <>
          <div className="absolute inset-x-0 top-0 h-[9%] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[9%] bg-black" />
        </>
      )}
      {hook && (
        <div className="absolute inset-x-[8%] top-[10%] flex justify-center">
          <span className="-rotate-2 animate-[pop_.5s_cubic-bezier(.2,1.4,.4,1)_both] bg-volt px-[2.6cqw] py-[1cqw] text-center font-display text-[5.6cqw] font-black uppercase leading-[1.05] text-ink shadow-[0_1.4cqw_0_rgb(0_0_0/0.35)]">
            {hook}
          </span>
        </div>
      )}
      {children}
      {caption && words?.length ? (
        <div className="absolute inset-x-[6%] flex justify-center text-center" style={{ bottom: captionBottom(caption) }}>
          <KineticCaption styleId={caption} words={words} />
        </div>
      ) : null}
      {progress && (
        <div className="absolute inset-x-[7%] bottom-[3.5%] h-[1cqw] overflow-hidden rounded-full bg-white/25">
          <div className="h-full origin-left animate-[progress_10s_linear_infinite] rounded-full bg-white" />
        </div>
      )}
      </div>
    </div>
  );
}

/* ---------------- pause / play all motion ---------------- */

export function MotionToggle({ className }: { className?: string }) {
  const paused = useMotionPaused();
  return (
    <button
      type="button"
      onClick={() => setMotionPaused(!paused)}
      className={cx("inline-flex h-9 items-center gap-2 rounded-xl border border-edge-2 bg-night-2 px-3 text-xs font-medium text-snow/80 transition hover:border-fog/60 hover:text-snow", className)}
    >
      {paused ? <IconPlay className="size-3.5" /> : <IconPause className="size-3.5" />}
      {paused ? "Play animations" : "Pause animations"}
    </button>
  );
}

/* ---------------- "same clip, different style" switcher (Captions-style) ---------------- */

const STYLES: Array<{ id: string; label: string; scene: SceneId; grade: Grade; caption: CaptionStyleId; words: string[]; hook?: string; letterbox?: boolean; pace: string; moves: string; music: string }> = [
  { id: "hype", label: "Hype", scene: "gym", grade: "hype", caption: "impact", words: ["one", "more", "rep", "let's", "go"], hook: "DAY 47", pace: "Very fast — cuts on every beat", moves: "Punch-ins, shakes, flashes", music: "High energy" },
  { id: "cinematic", label: "Cinematic", scene: "sunset", grade: "cinematic", caption: "cinema", words: ["we", "made", "it", "to", "the", "top"], letterbox: true, pace: "Slow — long, steady shots", moves: "Push-ins, fades to black", music: "Swelling, emotional" },
  { id: "aesthetic", label: "Aesthetic", scene: "beach", grade: "aesthetic", caption: "minimal", words: ["slow", "mornings", "by", "the", "sea"], pace: "Relaxed — soft and dreamy", moves: "Gentle zooms", music: "Calm, lo-fi" },
  { id: "talking", label: "Talking head", scene: "podcast", grade: "vlog", caption: "bold", words: ["the", "best", "advice", "I", "ever", "got"], hook: "3 THINGS I WISH I KNEW", pace: "Follows your speech", moves: "Pauses removed, subtle punch-ins", music: "Under your voice" },
];

export function StyleSwitcher() {
  const [i, setI] = useState(0);
  const s = STYLES[i]!;
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_300px] lg:gap-16">
      <div>
        <div role="tablist" aria-label="Editing style" className="inline-flex flex-wrap gap-1 rounded-2xl border border-edge bg-night-2 p-1">
          {STYLES.map((x, k) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={k === i}
              onClick={() => setI(k)}
              className={cx("h-10 rounded-xl px-4 text-sm font-semibold transition", k === i ? "bg-volt text-ink shadow-[0_3px_0_var(--color-volt-shadow)]" : "text-snow/70 hover:text-snow")}
            >
              {x.label}
            </button>
          ))}
        </div>
        <dl className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-edge bg-edge sm:grid-cols-2">
          {[
            ["Pacing", s.pace],
            ["Moves", s.moves],
            ["Captions", `${CAPTION_STYLES[s.caption].label} · ${CAPTION_STYLES[s.caption].family ?? "Serif"}`],
            ["Music", s.music],
          ].map(([k, v]) => (
            <div key={k} className="bg-night-2 p-5">
              <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-faint">{k}</dt>
              <dd key={`${s.id}-${k}`} className="mt-1.5 animate-[pop_.3s_ease-out_both] text-[15px] font-medium text-snow">
                {v}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm text-fog">Same footage, one tap apart. Or leave it on Auto and Volt picks the style from what it sees.</p>
      </div>
      <div className="relative mx-auto w-full max-w-[280px]">
        <PhoneMock key={s.id} scene={s.scene} grade={s.grade} caption={s.caption} words={s.words} hook={s.hook} letterbox={s.letterbox} />
      </div>
    </div>
  );
}

/* ---------------- chat editing demo ---------------- */

const SCRIPT: Array<{ user: string; volt: string; caption: CaptionStyleId; zoom: boolean; tag: string }> = [
  { user: "30s storytime, big captions, cut the pauses", volt: "Done — 14 pauses removed, captions on. Here's v1.", caption: "karaoke", zoom: false, tag: "v1" },
  { user: "make it punchier", volt: "Tighter cuts and punch-in zooms on every beat. v2 is ready.", caption: "bold", zoom: true, tag: "v2" },
  { user: "switch the captions to comic", volt: "Comic captions on — same cut, nothing else changed. v3.", caption: "comic", zoom: true, tag: "v3" },
];

export function ChatDemo() {
  const paused = useMotionPaused();
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"typing" | "thinking" | "done">("typing");
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (paused) {
      setStep(2);
      setPhase("done");
      setTyped(SCRIPT[2]!.user);
      return;
    }
    const s = SCRIPT[step]!;
    let timer: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      if (typed.length < s.user.length) timer = setTimeout(() => setTyped(s.user.slice(0, typed.length + 1)), 38);
      else timer = setTimeout(() => setPhase("thinking"), 350);
    } else if (phase === "thinking") timer = setTimeout(() => setPhase("done"), 1300);
    else
      timer = setTimeout(() => {
        setStep((x) => (x + 1) % SCRIPT.length);
        setTyped("");
        setPhase("typing");
      }, 3200);
    return () => clearTimeout(timer);
  }, [step, phase, typed, paused]);

  const cur = SCRIPT[step]!;
  const live = phase === "done" ? cur : (SCRIPT[step - 1] ?? SCRIPT[0]!);
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[1fr_200px]">
      <div className="flex h-[360px] flex-col justify-end gap-2.5 overflow-hidden rounded-2xl border border-edge bg-night-2 p-4 [mask-image:linear-gradient(180deg,transparent,black_16%)]">
        {SCRIPT.slice(0, step).map((s) => (
          <div key={s.tag} className="space-y-2.5">
            <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-snow px-3.5 py-2 text-[13.5px] text-ink">{s.user}</p>
            <p className="w-fit max-w-[88%] rounded-2xl rounded-bl-md border border-edge bg-night-3 px-3.5 py-2 text-[13.5px] text-snow/85">
              {s.volt} <span className="ml-1 rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-fog">{s.tag}</span>
            </p>
          </div>
        ))}
        <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-snow px-3.5 py-2 text-[13.5px] text-ink">
          {typed}
          {phase === "typing" && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-ink" />}
        </p>
        {phase !== "typing" && (
          <p className="w-fit max-w-[88%] animate-rise rounded-2xl rounded-bl-md border border-edge bg-night-3 px-3.5 py-2 text-[13.5px] text-snow/90">
            {phase === "thinking" ? (
              <span className="inline-flex items-center gap-1.5 text-fog">
                <span className="size-1.5 animate-blink rounded-full bg-volt" /> Re-editing…
              </span>
            ) : (
              <>
                {cur.volt} <span className="ml-1 rounded-md bg-volt/15 px-1.5 py-0.5 font-mono text-[11px] text-volt">{cur.tag}</span>
              </>
            )}
          </p>
        )}
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-edge bg-night px-3 py-2.5 text-[13px] text-faint">
          <span className="flex-1">Tell Volt what to change…</span>
          <span className="flex size-7 items-center justify-center rounded-lg bg-volt text-ink">↑</span>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[200px]">
        <PhoneMock scene="studio" caption={live.caption} words={["okay", "storytime", "this", "is", "wild"]} zoom={live.zoom} />
        <div className="mt-3 flex justify-center gap-1.5">
          {SCRIPT.map((s) => (
            <span key={s.tag} className={cx("rounded-lg px-2 py-0.5 font-mono text-[11px] transition", s.tag === live.tag ? "bg-volt text-ink" : "bg-white/5 text-fog")}>
              {s.tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- small check list used by feature rows ---------------- */

export function Checks({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2.5 text-[15px] text-snow/85">
      {items.map((p) => (
        <li key={p} className="flex items-start gap-3">
          <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" />
          {p}
        </li>
      ))}
    </ul>
  );
}
