"use client";
import { useMemo, useState } from "react";
import { IconSpark } from "../../icons";
import { cx } from "../../ui";
import { shotLen, type DraftApi } from "./useDraft";

const CLIP_COLORS = ["#8fb8ef", "#e9a0bd", "#8fd3b8", "#f0c48a", "#b6a6ec", "#88c6e8", "#efa98f", "#a9b8cc"];
const GFX: Record<string, string> = { hook: "Hook", callout: "Callout", number: "Number", list: "List", emphasis: "Big word", cta: "End card", progress: "Progress" };
export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
/** Row heights (px) shared by both timelines and the track labels beside them, so the labels always line up. */
export const TRACK = { ruler: 16, video: 56, gap: 6, text: 24, music: 16 } as const;

/**
 * Editable timeline: real frame thumbnails per shot, drag to reorder, click to select, keyboard friendly
 * (←/→ select, Alt+←/→ move, Delete removes). Text sits on its own lane underneath.
 */
export function TimelineEditor({
  api,
  selected,
  onSelect,
  selectedGraphic,
  onSelectGraphic,
  time,
  onSeek,
}: {
  api: DraftApi;
  selected: number | null;
  onSelect: (i: number | null) => void;
  selectedGraphic: string | null;
  onSelectGraphic: (key: string | null) => void;
  time: number;
  onSeek: (t: number) => void;
}) {
  const { draft, tl, duration, dirty, actions } = api;
  const H = TRACK.video;
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);

  const starts = useMemo(() => {
    let acc = 0;
    return (draft?.shots ?? []).map((s) => {
      const st = acc;
      acc += shotLen(s);
      return st;
    });
  }, [draft]);

  if (!draft || !tl) return null;
  const D = duration || 1;
  const clips = [...new Set(draft.shots.map((s) => s.assetId))];
  const strip = tl.strip;
  const fw = strip ? (H * strip.w) / strip.h : 0;
  const ticks = Array.from({ length: Math.floor(D) + 1 }, (_, i) => i).filter((t) => D < 40 || t % 5 === 0);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const to = e.key === "ArrowRight" ? i + 1 : i - 1;
      if (to < 0 || to >= draft.shots.length) return;
      if (e.altKey) actions.moveShot(i, to);
      onSelect(to);
      (e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      if (draft.shots.length > 1) {
        actions.deleteShot(i);
        onSelect(Math.max(0, Math.min(i, draft.shots.length - 2)));
      }
    }
  };

  return (
    <div className="select-none">
      <div className="relative">
        <div className="relative" style={{ height: TRACK.ruler }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute top-0 h-full border-l border-edge-2/70" style={{ left: `${(t / D) * 100}%` }}>
              {(t % 5 === 0 || D < 12) && <span className="absolute left-1 top-0 font-mono text-[9px] leading-none text-fog">{t}s</span>}
            </span>
          ))}
        </div>

        <div role="listbox" aria-label="Shots — drag to reorder, arrow keys to move between shots" className="flex gap-[3px]" onClick={(e) => e.target === e.currentTarget && onSelect(null)}>
          {draft.shots.map((s, i) => {
            const len = shotLen(s);
            const color = CLIP_COLORS[clips.indexOf(s.assetId) % CLIP_COLORS.length];
            const isSel = selected === i;
            return (
              <button
                key={s.key}
                type="button"
                role="option"
                aria-selected={isSel}
                aria-label={`Shot ${i + 1}, ${len.toFixed(1)} seconds${s.effect !== "none" ? `, ${s.effect.replace("_", " ")}` : ""}`}
                draggable
                onDragStart={(e) => {
                  setDragFrom(i);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(i));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropAt(i);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDropAt(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData("text/plain"));
                  if (Number.isFinite(from) && from !== i) {
                    actions.moveShot(from, i);
                    onSelect(i);
                  }
                  setDragFrom(null);
                  setDropAt(null);
                }}
                onClick={() => {
                  onSelect(i);
                  onSelectGraphic(null);
                  if (!dirty) onSeek(starts[i]! + 0.01);
                }}
                onKeyDown={(e) => onKey(e, i)}
                className={cx(
                  "relative min-w-[26px] overflow-hidden rounded-lg text-left outline-none transition",
                  isSel ? "ring-2 ring-snow ring-offset-1 ring-offset-night-2" : "hover:brightness-125 focus-visible:ring-2 focus-visible:ring-snow/60",
                  dragFrom === i && "opacity-40",
                  dropAt === i && dragFrom !== null && dragFrom !== i && "outline outline-2 outline-snow/70",
                )}
                style={{ flexGrow: len, flexBasis: 0, height: H, background: color }}
              >
                {strip && s.thumb !== null && (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0"
                    style={{ width: fw, backgroundImage: `url(${strip.url})`, backgroundSize: `${fw * strip.count}px ${H}px`, backgroundPosition: `-${fw * s.thumb}px 0`, backgroundRepeat: "no-repeat" }}
                  />
                )}
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <span className="absolute bottom-1 left-1.5 font-mono text-[10px] font-semibold text-white/90">{i + 1}</span>
                {s.transitionIn !== "cut" && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-white" />}
                {s.effect !== "none" && <span aria-hidden className="absolute right-1 top-1 size-1.5 rounded-full bg-white/80" />}
                {s.speed !== 1 && <span className="absolute right-1 bottom-1 font-mono text-[9px] text-white/80">{s.speed}×</span>}
              </button>
            );
          })}
        </div>

        <div className="relative" style={{ height: TRACK.text, marginTop: TRACK.gap }} aria-label="Text and graphics">
          {draft.graphics
            .filter((g) => g.type !== "progress")
            .map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => {
                  onSelectGraphic(g.key);
                  onSelect(null);
                }}
                className={cx(
                  "absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded-md border px-1.5 text-[10px] transition",
                  selectedGraphic === g.key ? "border-snow bg-snow text-white" : "border-edge-2 bg-white text-snow hover:bg-surface",
                )}
                style={{ left: `${(Math.min(g.start, D) / D) * 100}%`, width: `${Math.max(3, ((Math.min(g.end, D) - Math.min(g.start, D)) / D) * 100)}%` }}
                title={`${GFX[g.type] ?? g.type}: ${g.text || g.value || ""}`}
              >
                <IconSpark className="size-2.5 shrink-0" />
                <span className="truncate">{g.text || g.value || GFX[g.type]}</span>
              </button>
            ))}
          {!draft.graphics.length && <span className="absolute inset-0 flex items-center text-[10px] text-faint">No text yet — add a hook in Text</span>}
        </div>

        {!dirty && (
          <div aria-hidden className="pointer-events-none absolute -top-0.5 bottom-0 w-0.5 -translate-x-1/2 rounded-full bg-snow" style={{ left: `${Math.min(100, (time / D) * 100)}%` }}>
            <span className="absolute -left-[3px] -top-0.5 size-2 rounded-full bg-snow" />
          </div>
        )}
      </div>
    </div>
  );
}
