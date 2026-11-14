"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { VIBE_PRESETS } from "@/engine/presets";
import type { CaptionStyleId } from "@/engine/types";
import type { ShowcaseClip } from "@/lib/showcase";
import { CaptionSample } from "../art";
import { cx } from "../ui";

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------------- Reel: a muted looping clip that only plays while on screen ---------------- */

export function Reel({
  clip,
  className,
  children,
  captions = true,
  hook = false,
  captionSize = 1,
  captionStyle,
  eager = false,
  progress = false,
  label = false,
  videoClassName,
  videoRef,
}: {
  clip: ShowcaseClip;
  className?: string;
  children?: ReactNode;
  captions?: boolean;
  hook?: boolean;
  captionSize?: number;
  captionStyle?: CaptionStyleId;
  eager?: boolean;
  progress?: boolean;
  label?: boolean;
  videoClassName?: string;
  videoRef?: (v: HTMLVideoElement | null) => void;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reducedMotion()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: "120px" },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  // Volt-rendered edits already have captions/graphics burned in; raw stock clips get them drawn on top.
  const overlay = !clip.edited;
  return (
    <div className={cx(/(^|\s)absolute(\s|$)/.test(className ?? "") ? "" : "relative", "isolate overflow-hidden bg-night-3", className)}>
      <video
        ref={(v) => {
          ref.current = v;
          videoRef?.(v);
        }}
        src={clip.src}
        poster={clip.poster}
        muted
        loop
        playsInline
        preload={eager ? "auto" : "none"}
        onPlaying={() => setPlaying(true)}
        aria-label={`${clip.tag} example`}
        className={cx("absolute inset-0 size-full object-cover transition-opacity duration-700", playing ? "opacity-100" : "opacity-90", videoClassName)}
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.25),transparent_22%,transparent_60%,rgb(0_0_0/0.45))]" />
      {progress && (
        <div className="absolute inset-x-0 top-0 z-[3] h-[3px] bg-white/15">
          <div className="h-full origin-left animate-[progress_9s_linear_infinite] bg-volt" />
        </div>
      )}
      {overlay && hook && clip.hook && (
        <div className="absolute inset-x-0 top-[9%] z-[3] flex justify-center">
          <span className="-rotate-2 animate-[pop_.5s_cubic-bezier(.2,1.4,.4,1)_both] bg-volt px-2 py-0.5 font-sans text-[calc(13px*var(--cs,1))] font-black uppercase tracking-tight text-ink shadow-[0_6px_0_rgb(0_0_0/0.35)]">
            {clip.hook}
          </span>
        </div>
      )}
      {overlay && captions && (
        <div className="absolute inset-x-[6%] bottom-[16%] z-[3] flex justify-center">
          <KineticCaption words={clip.words} styleId={captionStyle ?? clip.caption} size={captionSize} />
        </div>
      )}
      {label && (
        <span className="absolute bottom-2.5 left-2.5 z-[3] rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur">
          {clip.tag}
        </span>
      )}
      {children}
    </div>
  );
}

/* ---------------- Word-by-word captions, the way Volt burns them in ---------------- */

export function KineticCaption({ words, styleId, size = 1, interval = 380, chunk = 3 }: { words: string[]; styleId: CaptionStyleId; size?: number; interval?: number; chunk?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return;
    const t = setInterval(() => setI((x) => (x + 1) % (words.length + 2)), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  const idx = Math.min(i, words.length - 1);
  const group = Math.floor(idx / chunk);
  const shown = words.slice(group * chunk, group * chunk + chunk);
  return (
    <span key={group} className="animate-[pop_.28s_cubic-bezier(.2,1.5,.4,1)_both]">
      <CaptionSample styleId={styleId} words={shown} active={idx % chunk} size={size} />
    </span>
  );
}

/* ---------------- Hero video wall ---------------- */

export function VideoWall({ columns }: { columns: ShowcaseClip[][] }) {
  return (
    <div className="absolute inset-0 overflow-hidden [mask-image:radial-gradient(120%_80%_at_50%_45%,black_35%,transparent_80%)]" aria-hidden>
      <div className="wall-tilt absolute left-1/2 top-[-6%] flex w-[150%] justify-center gap-3 sm:gap-4">
        {columns.map((col, c) => (
          <div key={c} className={cx("w-[clamp(120px,14vw,200px)] shrink-0", c % 2 ? "pt-24" : "", c > 3 ? "hidden md:block" : "", c > 5 ? "hidden xl:block" : "")}>
            <div className={cx("flex flex-col gap-3 sm:gap-4", c % 2 ? "animate-[marquee-y-rev_70s_linear_infinite]" : "animate-[marquee-y_60s_linear_infinite]")} style={{ animationDuration: `${55 + ((c * 13) % 30)}s` }}>
              {[...col, ...col].map((clip, i) => (
                <Reel key={`${clip.id}-${i}`} clip={clip} className="aspect-[9/16] w-full rounded-[18px] ring-1 ring-white/10" captionSize={0.62} label={false} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Before / after slider ---------------- */

export function BeforeAfter({ clip }: { clip: ShowcaseClip }) {
  const box = useRef<HTMLDivElement>(null);
  const raw = useRef<HTMLVideoElement | null>(null);
  const edit = useRef<HTMLVideoElement | null>(null);
  const [pos, setPos] = useState(50);
  const [touched, setTouched] = useState(false);
  const drag = useRef(false);

  // Keep the two videos frame-locked.
  useEffect(() => {
    const t = setInterval(() => {
      const a = edit.current;
      const b = raw.current;
      if (a && b && Math.abs(a.currentTime - b.currentTime) > 0.12) b.currentTime = a.currentTime;
      if (a && b && !a.paused && b.paused) b.play().catch(() => {});
    }, 400);
    return () => clearInterval(t);
  }, []);

  // Gentle sweep until the visitor grabs the handle.
  useEffect(() => {
    if (touched || reducedMotion()) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setPos(50 + Math.sin((now - start) / 1400) * 22);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [touched]);

  const move = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(4, Math.min(96, ((clientX - r.left) / r.width) * 100)));
  }, []);

  return (
    <div
      ref={box}
      className="relative aspect-[9/16] w-full cursor-ew-resize touch-none select-none overflow-hidden rounded-[30px] ring-1 ring-white/10"
      onPointerDown={(e) => {
        drag.current = true;
        setTouched(true);
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => drag.current && move(e.clientX)}
      onPointerUp={() => (drag.current = false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") (setTouched(true), setPos((p) => Math.max(4, p - 5)));
        if (e.key === "ArrowRight") (setTouched(true), setPos((p) => Math.min(96, p + 5)));
      }}
      role="slider"
      tabIndex={0}
      aria-label="Compare the raw clip with the Volt edit"
      aria-valuenow={Math.round(pos)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {/* After: graded, punched in, captioned */}
      <Reel clip={clip} eager className="absolute inset-0" hook progress captionSize={1.05} videoClassName="scale-[1.14] [filter:saturate(1.25)_contrast(1.08)_brightness(1.03)]" videoRef={(v) => (edit.current = v)}>
        <span className="absolute right-3 top-4 z-[4] rounded-full bg-volt px-2.5 py-1 text-[11px] font-semibold text-ink">Volt edit</span>
      </Reel>
      {/* Before: flat, unedited */}
      <div className="absolute inset-0 z-[5]" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Reel clip={clip} eager captions={false} className="absolute inset-0" videoClassName="[filter:saturate(.35)_contrast(.82)_brightness(1.06)]" videoRef={(v) => (raw.current = v)}>
          <span className="absolute left-3 top-4 z-[4] rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] text-white/85 backdrop-blur">RAW · IMG_2291.MOV</span>
          <span className="absolute bottom-4 left-3 z-[4] rounded-md bg-black/60 px-2 py-1 font-mono text-[10px] text-white/70 backdrop-blur">“um… so… yeah”  · 0:47</span>
        </Reel>
      </div>
      <div className="absolute inset-y-0 z-[6] w-[2px] bg-white shadow-[0_0_20px_rgb(255_255_255/0.6)]" style={{ left: `${pos}%` }}>
        <div className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-xl">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M9 7 4 12l5 5M15 7l5 5-5 5" />
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Chat editing demo ---------------- */

const SCRIPT: Array<{ user: string; volt: string; style: CaptionStyleId; zoom: boolean; tag: string }> = [
  { user: "30s storytime, big captions, cut the pauses", volt: "Done — 14 pauses removed, captions on. Here's v1.", style: "karaoke", zoom: false, tag: "v1" },
  { user: "make it punchier", volt: "Tighter cuts and punch-in zooms on every beat. v2 is ready.", style: "bold", zoom: true, tag: "v2" },
  { user: "switch the captions to neon", volt: "Neon captions on — same cut, nothing else changed. v3.", style: "neon", zoom: true, tag: "v3" },
];

export function ChatDemo({ clip }: { clip: ShowcaseClip }) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"typing" | "thinking" | "done">("typing");
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (reducedMotion()) {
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
    } else if (phase === "thinking") timer = setTimeout(() => setPhase("done"), 1400);
    else
      timer = setTimeout(() => {
        setStep((x) => (x + 1) % SCRIPT.length);
        setTyped("");
        setPhase("typing");
      }, 3200);
    return () => clearTimeout(timer);
  }, [step, phase, typed]);

  const shown = SCRIPT.slice(0, step);
  const cur = SCRIPT[step]!;
  const live = phase === "done" ? cur : (SCRIPT[step - 1] ?? SCRIPT[0]!);
  return (
    <div className="grid items-center gap-8 md:grid-cols-[1fr_260px]">
      <div className="flex min-h-[340px] flex-col justify-end gap-3 rounded-[28px] border border-white/10 bg-white/[0.03] p-5 backdrop-blur">
        {shown.map((s) => (
          <ChatPair key={s.tag} user={s.user} volt={s.volt} tag={s.tag} />
        ))}
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-snow px-3.5 py-2 text-[14px] text-ink">
          {typed}
          {phase === "typing" && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-blink bg-ink" />}
        </div>
        {phase !== "typing" && (
          <div className="max-w-[85%] animate-rise rounded-2xl rounded-bl-md border border-white/10 bg-night-3 px-3.5 py-2 text-[14px] text-snow/90">
            {phase === "thinking" ? (
              <span className="inline-flex items-center gap-1.5 text-fog">
                <span className="size-1.5 animate-blink rounded-full bg-volt" /> Re-editing…
              </span>
            ) : (
              <>
                {cur.volt} <span className="ml-1 rounded-full bg-volt/15 px-2 py-0.5 text-[11px] text-volt">{cur.tag}</span>
              </>
            )}
          </div>
        )}
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/40 px-3 py-2.5 text-[13px] text-fog">
          <span className="flex-1">Tell Volt what to change…</span>
          <span className="flex size-7 items-center justify-center rounded-xl bg-volt text-ink">↑</span>
        </div>
      </div>
      <div className="relative mx-auto w-[240px]">
        <div className="absolute -inset-8 rounded-full bg-volt/10 blur-3xl" />
        <div className="relative rounded-[34px] border-[5px] border-[#1d1f1a] bg-black shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9)]">
          <Reel clip={clip} className="aspect-[9/16] w-full rounded-[28px]" captionStyle={live.style} captionSize={0.95} progress videoClassName={cx("transition-transform duration-700", live.zoom ? "scale-[1.18]" : "scale-100")} />
          <span key={live.tag} className="absolute right-3 top-4 z-[5] animate-[pop_.4s_both] rounded-full bg-black/60 px-2 py-0.5 font-mono text-[11px] text-volt backdrop-blur">
            {live.tag}
          </span>
        </div>
        <div className="mt-4 flex justify-center gap-1.5">
          {SCRIPT.map((s) => (
            <span key={s.tag} className={cx("rounded-full px-2.5 py-1 font-mono text-[11px] transition", s.tag === live.tag ? "bg-volt text-ink" : "bg-white/5 text-fog")}>
              {s.tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChatPair({ user, volt, tag }: { user: string; volt: string; tag: string }) {
  return (
    <>
      <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-snow/90 px-3.5 py-2 text-[14px] text-ink">{user}</div>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-white/10 bg-night-3 px-3.5 py-2 text-[14px] text-snow/80">
        {volt} <span className="ml-1 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-fog">{tag}</span>
      </div>
    </>
  );
}

/* ---------------- Style gallery card ---------------- */

export function StyleCard({ clip, href }: { clip: ShowcaseClip; href: string }) {
  const p = VIBE_PRESETS[clip.vibe];
  return (
    <a href={href} className="group relative block w-[200px] shrink-0 sm:w-[230px]">
      <Reel clip={clip} className="aspect-[9/16] w-full rounded-[22px] ring-1 ring-white/10 transition duration-500 group-hover:-translate-y-2 group-hover:ring-volt/60" hook captionSize={0.78} />
      <div className="mt-3 flex items-center justify-between px-1">
        <div>
          <p className="font-medium text-snow">{p.label}</p>
          <p className="text-xs text-fog">{clip.tag}</p>
        </div>
        <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-snow/70 transition group-hover:border-volt group-hover:bg-volt group-hover:text-ink">Try it</span>
      </div>
    </a>
  );
}
