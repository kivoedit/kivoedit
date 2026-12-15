"use client";
import { useMemo, useState } from "react";
import { IconSpark } from "../../icons";
import { cx } from "../../ui";
import { shotLen, type DraftApi } from "./useDraft";

/** Shots from the same clip share a colour: tints of knit blue and navy (the palette is locked), under the thumbnails. */
const CLIP_COLORS = ["#9fb4ea", "#c7d3f3", "#7f97d9", "#b4bfd9", "#dbe3f7", "#8e9bc0", "#aebde6", "#cfd6e6"];
const GFX: Record<string, string> = { hook: "Hook", callout: "Callout", number: "Number", list: "List", emphasis: "Big word", cta: "End card", progress: "Progress" };
import { fmt, TRACK } from "./format";
import { Ruler } from "./Ruler";
export { fmt, TRACK };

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
        <Ruler duration={D} />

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
                  "relative min-w-[26px] cursor-grab overflow-hidden rounded-[8px] text-left shadow-[inset_0_0_0_1px_rgb(21_26_58/0.08)] outline-none transition active:cursor-grabbing",
                  isSel ? "z-[1] ring-[2.5px] ring-volt ring-offset-2 ring-offset-white" : "hover:brightness-110 focus-visible:ring-[2.5px] focus-visible:ring-volt/70",
                  dragFrom === i && "opacity-40",
                  dropAt === i && dragFrom !== null && dragFrom !== i && "outline-2 outline-offset-2 outline-dashed outline-volt",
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
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[rgb(21_26_58/0.5)] via-transparent to-transparent" />
                <span className="ke-shot-num">{i + 1}</span>
                {s.transitionIn !== "cut" && <span aria-hidden className="absolute inset-y-1 left-0 w-[3px] rounded-r-full bg-white" />}
                {s.effect !== "none" && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_rgb(21_26_58/0.25)]" />}
                {s.speed !== 1 && <span className="absolute bottom-1 right-1.5 font-mono text-[9px] font-semibold text-white">{s.speed}×</span>}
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
                  "absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded-[7px] border px-1.5 text-[10.5px] font-semibold transition",
                  selectedGraphic === g.key ? "border-volt bg-volt text-white" : "border-[var(--ke-line)] bg-[var(--ke-wash)] text-snow hover:border-volt",
                )}
                style={{ left: `${(Math.min(g.start, D) / D) * 100}%`, width: `${Math.max(3, ((Math.min(g.end, D) - Math.min(g.start, D)) / D) * 100)}%` }}
                title={`${GFX[g.type] ?? g.type}: ${g.text || g.value || ""}`}
              >
                <IconSpark className="size-2.5 shrink-0" />
                <span className="truncate">{g.text || g.value || GFX[g.type]}</span>
              </button>
            ))}
          {!draft.graphics.length && <span className="absolute inset-0 flex items-center rounded-[7px] border border-dashed border-edge-2 px-2 text-[10.5px] text-faint">No text yet — add a hook in Text</span>}
        </div>

        {!dirty && (
          <div aria-hidden className="ke-playhead" style={{ left: `${Math.min(100, (time / D) * 100)}%` }} />
        )}
      </div>
    </div>
  );
}
