"use client";
import { forwardRef } from "react";
import { FORMATS, type Format } from "@/lib/formats";
import { cx } from "./ui";
import { clipById, ShowcaseVideo } from "./marketing/media";

/**
 * The template row: every card is a real KivoEdit edit of free stock footage, playing muted while on screen.
 * Picking a card sets the format (tap again to go back to "AI decides").
 */
export const StyleCards = forwardRef<HTMLDivElement, { value: string; onChange: (f: Format) => void; className?: string; bleed?: boolean; small?: boolean }>(function StyleCards(
  { value, onChange, className, bleed = true, small = false },
  ref,
) {
  const items = FORMATS.filter((f) => f.clip && clipById(f.clip));
  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label="Video style"
      // bleed: the row scrolls edge to edge on phones (page gutters are 20px); off inside a padded card.
      className={cx("no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 pt-1", bleed ? "-mx-5 scroll-px-5 px-5" : "scroll-px-1 px-1", className)}
    >
      {items.map((f) => {
        const clip = clipById(f.clip!)!;
        const on = value === f.id;
        return (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${f.label}: ${f.blurb}`}
            onClick={() => onChange(on ? FORMATS[0]! : f)}
            className={cx(
              "group relative aspect-[9/16] shrink-0 snap-start overflow-hidden rounded-[18px] border-[3px] border-white bg-volt-soft text-left outline-none transition duration-200",
              small ? "w-[118px] sm:w-[132px]" : "w-[142px] sm:w-[176px]",
              on ? "ring-[3px] ring-snow ring-offset-2 ring-offset-white" : "ring-1 ring-black/5 hover:-translate-y-1 hover:shadow-[0_18px_34px_-18px_rgb(12_12_12/0.3)] focus-visible:ring-[3px] focus-visible:ring-snow/60",
            )}
          >
            <ShowcaseVideo clip={clip} />
            {/* z-10: playing videos get their own compositing layer and would otherwise paint over the label. */}
            <span className="chip-glass pointer-events-none absolute inset-x-1.5 bottom-1.5 z-10 rounded-[12px] px-2.5 py-2">
              <span className="block text-[13px] font-semibold leading-tight text-ink">{f.label}</span>
              <span className="mt-0.5 block truncate text-[11px] text-fog">{f.blurb}</span>
            </span>
            {on && <span className="absolute right-2 top-2 z-10 flex size-6 items-center justify-center rounded-full bg-deep text-[12px] font-bold text-white shadow">✓</span>}
          </button>
        );
      })}
    </div>
  );
});
