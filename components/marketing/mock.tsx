"use client";
import { useEffect, useState, type ReactNode } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import type { CaptionStyleId } from "@/engine/types";
import { setMotionPaused, useMotionPaused } from "@/lib/motion";
import { CaptionLine, captionBottom } from "../captionLine";
import { IconCheck, IconPause, IconPlay } from "../icons";
import { GRADES, Scene, type Grade, type SceneId } from "../scenes";
import { cx } from "../ui";
import { clipFor, ShowcaseVideo } from "./media";

/** Real KivoEdit-edited footage for a setting when we have it, else the illustrated scene. */
function SceneMedia({ id, grade }: { id: SceneId; grade: Grade }) {
  const clip = clipFor(id);
  if (!clip) return <Scene id={id} grade={grade} />;
  return <ShowcaseVideo clip={clip} />;
}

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
          "absolute inset-0 overflow-hidden bg-volt-soft",
          bezel ? "rounded-[12cqw] border-[2.2cqw] border-white shadow-[0_30px_70px_-30px_rgb(12_12_12/0.3)] ring-1 ring-black/5" : "rounded-[7cqw]",
        )}
      >
      <div className={cx("absolute inset-0 transition-transform duration-700", zoom && "scale-[1.16]")}>
        <SceneMedia id={scene} grade={grade} />
      </div>
      {letterbox && (
        <>
          <div className="absolute inset-x-0 top-0 h-[9%] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[9%] bg-black" />
        </>
      )}
      {hook && (
        <div className="absolute inset-x-[8%] top-[10%] flex justify-center">
          <span className="-rotate-2 animate-[pop_.5s_cubic-bezier(.2,1.4,.4,1)_both] bg-white px-[2.6cqw] py-[1cqw] text-center font-poppins text-[5.6cqw] font-black uppercase leading-[1.05] text-[#0c0c0c] shadow-[0_1.4cqw_0_rgb(0_0_0/0.35)]">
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

export function MotionToggle({ className, compact }: { className?: string; compact?: boolean }) {
  const paused = useMotionPaused();
  const label = paused ? "Play animations" : "Pause animations";
  if (compact) {
    return (
      <button type="button" onClick={() => setMotionPaused(!paused)} aria-label={label} title={label} className={cx("glass inline-flex size-11 items-center justify-center rounded-full text-snow/80 transition hover:text-snow", className)}>
        {paused ? <IconPlay className="size-3.5" /> : <IconPause className="size-3.5" />}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setMotionPaused(!paused)}
      className={cx("inline-flex h-9 items-center gap-2 rounded-xl border border-edge-2 bg-night-2 px-3 text-xs font-medium text-snow/80 transition hover:border-fog/60 hover:text-snow", className)}
    >
      {paused ? <IconPlay className="size-3.5" /> : <IconPause className="size-3.5" />}
      {label}
    </button>
  );
}
