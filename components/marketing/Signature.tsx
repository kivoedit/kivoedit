import type { ReactNode } from "react";

/**
 * A title that plays like KivoEdit's own boxed captions: as it scrolls up the screen, a blue box jumps from word to
 * word the way captions follow speech, and each word stays lit once said (app/globals.css, .cap-title). Browsers
 * without scroll-driven animations, the lite tier and reduced motion show it plain.
 */
export function CaptionWords({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className="cap-title">
      {words.map((w, i) => (
        <span key={i} className="cap-w" style={{ ["--k" as string]: (i / words.length).toFixed(3) }}>
          {w}
        </span>
      )).reduce<ReactNode[]>((out, el, i) => (i ? [...out, " ", el] : [el]), [])}
    </span>
  );
}

/**
 * The cut between two sections, KivoEdit's signature divider: a dashed edit line that snips open as it scrolls by,
 * with the scissors and the next clip's timecode and name in the middle.
 */
export function Cut({ time, label }: { time: string; label: string }) {
  return (
    <div aria-hidden className="cut relative mx-auto flex max-w-[1180px] items-center gap-3 px-5 py-6">
      <span className="cut-l h-0 flex-1 border-t-2 border-dashed border-edge-2" />
      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-deep py-1.5 pl-2 pr-3.5 text-[12px] font-bold text-white shadow-[0_10px_24px_-12px_rgb(21_26_58/0.6)]">
        <span className="cut-snip grid size-6 place-items-center rounded-full bg-hot text-[13px]">✂️</span>
        <span className="font-mono tabular-nums text-white/70">{time}</span>
        {label}
      </span>
      <span className="cut-r h-0 flex-1 border-t-2 border-dashed border-edge-2" />
    </div>
  );
}
