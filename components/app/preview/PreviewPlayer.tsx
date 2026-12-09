"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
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
  onClick?: () => void;
  className?: string;
}

export const PreviewPlayer = forwardRef<PlayerHandle, PreviewPlayerProps>(function PreviewPlayer({ data, edl, muted, onPlay, onPause, onTimeUpdate, onUnsupported, onClick, className }, ref) {
  const stageRef = useRef<HTMLDivElement>(null);
  const engine = useRef<PreviewEngine | null>(null);
  // The latest callbacks, without rebuilding the engine when they change.
  const cb = useRef({ onPlay, onPause, onTimeUpdate, onUnsupported });
  cb.current = { onPlay, onPause, onTimeUpdate, onUnsupported };
  const latest = useRef({ data, edl, muted });
  latest.current = { data, edl, muted };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let e: PreviewEngine;
    try {
      e = new PreviewEngine(stage, latest.current.data, {
        onPlay: () => cb.current.onPlay?.(),
        onPause: () => cb.current.onPause?.(),
        onTime: (t) => cb.current.onTimeUpdate?.(t),
      });
    } catch (err) {
      stage.replaceChildren();
      cb.current.onUnsupported?.(err instanceof Error ? err.message : String(err));
      return;
    }
    e.setEdl(latest.current.edl);
    e.setMuted(latest.current.muted);
    engine.current = e;
    return () => {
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

  return <div ref={stageRef} onClick={onClick} className={className} style={{ position: "relative", overflow: "hidden", background: "#000" }} />;
});
