import type { CSSProperties, ReactNode } from "react";

/**
 * KivoEdit's sewn accent (docs/DESIGN.md, "Knit & cut"): a word or two underlined with a hand-stitched thread in Kivo
 * blue, like the knitting on the crew. It sews itself in once, left to right (`delay` in ms), and holds still for the
 * lite tier and reduced motion. Use it once per view, on the words that matter most.
 */
export function Stitched({ children, delay = 500, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={className ? `stitched ${className}` : "stitched"}>
      {children}
      <svg aria-hidden viewBox="0 0 200 14" preserveAspectRatio="none" className="stitched-thread" style={{ "--sew-delay": `${delay}ms` } as CSSProperties}>
        <path d="M3 9 C 38 3, 72 12, 108 7 S 170 3, 197 8" />
      </svg>
    </span>
  );
}

/** A highlighter swipe in the pale knit blue behind a phrase; it draws itself in once (`delay` in ms). */
export function Marker({ children, delay = 400, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={className ? `marker ${className}` : "marker"} style={{ "--marker-delay": `${delay}ms` } as CSSProperties}>
      {children}
    </span>
  );
}
