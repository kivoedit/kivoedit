"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import type { EDL } from "@/engine/types";
import type { PreviewData } from "@/lib/preview";
import { PreviewEngine } from "./player";

/**
 * The editor's live preview: plays an edit (the version, a draft being changed, or an AI change while it renders)
 * straight from the clips, with the export's own maths. Driven like a <video>: currentTime, play(), pause().
 */
export interface PlayerHandle {
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  play(): Promise<void>;
  pause(): void;
}

export interface PreviewPlayerProps {
  data: PreviewData;
  edl: EDL;
  muted: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  onTimeUpdate?: (t: number) => void;
  /** The browser can't draw the preview (no WebGL 2): show the render instead. */
  onUnsupported?: (why: string) => void;
  /**
   * The player this one replaces (the render, paused at this moment): its picture stays until the footage has loaded
   * and the first frame is drawn, so switching to the live preview never flashes black.
   */
  cover?: RefObject<HTMLVideoElement | null>;
  onClick?: () => void;
  className?: string;
}

export const PreviewPlayer = forwardRef<PlayerHandle, PreviewPlayerProps>(function PreviewPlayer({ data, edl, muted, onPlay, onPause, onTimeUpdate, onUnsupported, cover, onClick, className }, ref) {
  const stageRef = useRef<HTMLDivElement>(null);
  const engine = useRef<PreviewEngine | null>(null);
  // The latest callbacks, without rebuilding the engine when they change.
  const cb = useRef({ onPlay, onPause, onTimeUpdate, onUnsupported });
  cb.current = { onPlay, onPause, onTimeUpdate, onUnsupported };
  const latest = useRef({ data, edl, muted, cover });
  latest.current = { data, edl, muted, cover };
  // What a rebuilt engine carries on from (React may mount the player twice, as development always does): the same
  // moment, under the same picture until its first frame.
  const resumeAt = useRef(0);
  const held = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let e: PreviewEngine;
    try {
      e = new PreviewEngine(stage, latest.current.data, {
        onPlay: () => cb.current.onPlay?.(),
        onPause: () => cb.current.onPause?.(),
        onTime: (t) => cb.current.onTimeUpdate?.(t),
        onFirstFrame: () => {
          held.current?.remove();
          held.current = null;
        },
      });
    } catch (err) {
      stage.replaceChildren();
      cb.current.onUnsupported?.(err instanceof Error ? err.message : String(err));
      return;
    }
    // The first frame comes on a later animation frame, once the footage has loaded: the old picture covers until then.
    held.current ??= holdPicture(stage, latest.current.cover?.current ?? null);
    if (held.current) stage.appendChild(held.current);
    e.setEdl(latest.current.edl);
    e.setMuted(latest.current.muted);
    if (resumeAt.current) e.seek(resumeAt.current);
    engine.current = e;
    return () => {
      resumeAt.current = e.time;
      engine.current = null;
      e.destroy();
    };
  }, []);

  useEffect(() => {
    engine.current?.setData(data);
  }, [data]);
  useEffect(() => {
    engine.current?.setEdl(edl);
  }, [edl]);
  useEffect(() => {
    engine.current?.setMuted(muted);
  }, [muted]);

  useImperativeHandle(
    ref,
    () => ({
      get currentTime() {
        return engine.current?.time ?? 0;
      },
      set currentTime(t: number) {
        engine.current?.seek(t);
      },
      get duration() {
        return engine.current?.duration ?? 0;
      },
      get paused() {
        return engine.current?.paused ?? true;
      },
      play: async () => engine.current?.play(),
      pause: () => engine.current?.pause(),
    }),
    [],
  );

  // isolation: the layers' z-index stays inside the player, under the editor's own buttons and notes.
  return <div ref={stageRef} onClick={onClick} className={className} style={{ position: "relative", overflow: "hidden", isolation: "isolate", background: "#000" }} />;
});

/** The frame a video shows now, to hold over the stage, fitted like the <video> was (contain); null when it has none. */
function holdPicture(stage: HTMLElement, video: HTMLVideoElement | null): HTMLCanvasElement | null {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  // No more pixels than the screen shows.
  const k = Math.min(1, (Math.max(stage.clientWidth, 1) * Math.min(window.devicePixelRatio || 1, 2)) / video.videoWidth);
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(video.videoWidth * k));
  c.height = Math.max(2, Math.round(video.videoHeight * k));
  try {
    c.getContext("2d")?.drawImage(video, 0, 0, c.width, c.height);
  } catch {
    return null;
  }
  Object.assign(c.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", zIndex: "10", pointerEvents: "none" });
  return c;
}
