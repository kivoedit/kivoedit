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

/**
 * The top of an inner page, framed like a shot in KivoEdit's preview: viewfinder corners, a recording chip with the
 * page's clip number and timecode, and the title as boxed captions. `children` sits under the subtitle (buttons,
 * topic chips).
 */
export function ClipHero({ clip, eyebrow, title, sub, children }: { clip: string; eyebrow: string; title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden px-5 pb-10 pt-12 sm:pb-14 sm:pt-16">
      <div aria-hidden className="hero-blob hero-blob-a" />
      <div aria-hidden className="hero-blob hero-blob-b" />
      <div className="viewfinder relative mx-auto max-w-[980px] px-6 py-12 text-center sm:px-12 sm:py-16">
        <span aria-hidden className="vf-c vf-tl" />
        <span aria-hidden className="vf-c vf-tr" />
        <span aria-hidden className="vf-c vf-bl" />
        <span aria-hidden className="vf-c vf-br" />
        <p className="anim-up-10 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-deep py-1.5 pl-2.5 pr-3.5 text-[12px] font-bold text-white shadow-[0_10px_24px_-12px_rgb(21_26_58/0.6)]">
          <span aria-hidden className="rec-dot size-2 rounded-full bg-hot" />
          <span className="hidden font-mono tabular-nums text-white/70 sm:inline">REC 00:00:00</span>
          <span>
            {clip} · {eyebrow}
          </span>
        </p>
        <h1 className="anim-up-20 mx-auto mt-6 max-w-[14em] text-[clamp(38px,5.4vw,66px)] font-semibold leading-[1.06] tracking-[-0.04em] text-snow [--d:100ms]">
          <CaptionWords text={title} />
        </h1>
        {sub && <div className="anim-up-20 mx-auto mt-5 max-w-[36rem] text-[17px] leading-[1.6] text-fog sm:text-lg [--d:200ms]">{sub}</div>}
        {children && <div className="anim-up-20 [--d:300ms]">{children}</div>}
      </div>
    </header>
  );
}
