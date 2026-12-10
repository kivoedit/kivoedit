import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import type { CaptionStyleId, Vibe } from "@/engine/types";
import { cx } from "./ui";

/* ---------------- brand ---------------- */

/** KivoEdit mark: an "E" built from three timeline clips, with a playhead dot. `invert`: white tile for dark backgrounds. */
export function LogoMark({ className, dark, invert }: { className?: string; dark?: boolean; invert?: boolean }) {
  const [tile, ink] = invert ? ["#fff", "#0c0c0c"] : ["#0c0c0c", "#fff"];
  return (
    // Solid design.md colours (no gradient, so no shared SVG id that a hidden copy of the logo could break).
    <svg viewBox="0 0 32 32" className={cx("size-7", className)} aria-hidden data-tone={dark ? "on-light" : "brand"}>
      <rect width="32" height="32" rx="9" fill={tile} />
      <rect x="8" y="8" width="16" height="4.2" rx="2.1" fill={ink} />
      <rect x="8" y="13.9" width="10.5" height="4.2" rx="2.1" fill={ink} />
      <circle cx="22.4" cy="16" r="2.3" fill={ink === "#fff" ? ink : "#0075fd"} />
      <rect x="8" y="19.8" width="16" height="4.2" rx="2.1" fill={ink} />
    </svg>
  );
}

export function Logo({ href = "/", dark, className, invert }: { href?: string; dark?: boolean; className?: string; invert?: boolean }) {
  return (
    <Link href={href} className={cx("inline-flex min-h-11 items-center gap-2", className)} aria-label="KivoEdit home">
      <LogoMark dark={dark} />
      <span className={cx("text-[21px] font-extrabold leading-none tracking-[-0.04em]", invert ? "text-white" : "text-snow")}>
        KivoEdit
      </span>
    </Link>
  );
}

/* ---------------- people & scenes ---------------- */

/** Soft silhouette of a person (head + shoulders) — reads as "someone talking to camera". */
export function Silhouette({ className, tone = "rgba(10,10,8,.72)", rim = "rgba(255,230,190,.35)" }: { className?: string; tone?: string; rim?: string }) {
  return (
    <div className={cx("pointer-events-none absolute left-1/2 -translate-x-1/2", className)} aria-hidden>
      <div className="relative">
        <div className="mx-auto aspect-square w-[38%] rounded-full" style={{ background: tone, boxShadow: `inset -6px 4px 14px ${rim}` }} />
        <div className="mx-auto -mt-[6%] aspect-[1.7/1] w-full rounded-t-[48%]" style={{ background: tone, boxShadow: `inset -10px 8px 24px ${rim}` }} />
      </div>
    </div>
  );
}

type Poster = { scenes: string[]; slot: number; label: string };

export const POSTERS: Record<Vibe, Poster> = {
  hype: {
    label: "Hype",
    slot: 0.55,
    scenes: [
      "radial-gradient(70% 55% at 28% 22%, #d4e33a 0%, transparent 58%), radial-gradient(60% 50% at 85% 95%, #39410a 0%, transparent 60%), linear-gradient(160deg,#1b2003,#050604)",
      "radial-gradient(65% 50% at 72% 30%, #ff7b3d 0%, transparent 56%), linear-gradient(200deg,#2b0d02,#070302)",
      "radial-gradient(90% 55% at 50% 105%, #bece16 0%, transparent 56%), linear-gradient(180deg,#101203,#000)",
    ],
  },
  aesthetic: {
    label: "Aesthetic",
    slot: 1.8,
    scenes: [
      "radial-gradient(70% 55% at 30% 22%, #fff4e8 0%, transparent 62%), radial-gradient(70% 70% at 82% 85%, #e5d3f3 0%, transparent 62%), linear-gradient(170deg,#f3d9c9,#d8c7ea)",
      "radial-gradient(60% 50% at 70% 30%, #fffaf0 0%, transparent 60%), linear-gradient(180deg,#cfe4d6,#f1e6cc)",
      "radial-gradient(70% 60% at 40% 70%, #ffe9dc 0%, transparent 60%), linear-gradient(160deg,#e6d6f2,#f6eade)",
    ],
  },
  cinematic: {
    label: "Cinematic",
    slot: 2.2,
    scenes: [
      "radial-gradient(60% 35% at 50% 62%, #f2a24e 0%, transparent 62%), linear-gradient(180deg,#0a1b25,#18262d 55%,#3a281a)",
      "radial-gradient(50% 40% at 30% 40%, #7fa6b3 0%, transparent 60%), linear-gradient(170deg,#0b0f14,#1f2a33)",
      "radial-gradient(70% 40% at 60% 75%, #d99b55 0%, transparent 60%), linear-gradient(190deg,#1e150e,#4b3420)",
    ],
  },
  funny: {
    label: "Funny",
    slot: 0.85,
    scenes: [
      "radial-gradient(60% 50% at 30% 30%, #fff36b 0%, transparent 60%), linear-gradient(140deg,#ffd60a,#ff8a00)",
      "radial-gradient(60% 50% at 70% 35%, #a3f4ff 0%, transparent 60%), linear-gradient(200deg,#5ad1ff,#2a5bff)",
      "radial-gradient(60% 50% at 40% 60%, #ffc2e6 0%, transparent 60%), linear-gradient(160deg,#ff8fcf,#ffd60a)",
    ],
  },
  vlog: {
    label: "Vlog",
    slot: 1.5,
    scenes: [
      "radial-gradient(70% 45% at 55% 30%, #ffd8a0 0%, transparent 60%), linear-gradient(180deg,#ff9f68,#7a3f4f)",
      "radial-gradient(70% 50% at 40% 25%, #d8ecff 0%, transparent 60%), linear-gradient(180deg,#8ec5ff,#3f6f9e)",
      "radial-gradient(70% 50% at 60% 30%, #e9ffd9 0%, transparent 60%), linear-gradient(180deg,#9fd58f,#3f6e45)",
    ],
  },
  fitness: {
    label: "Fitness",
    slot: 0.5,
    scenes: [
      "radial-gradient(60% 45% at 50% 25%, #ff3b30 0%, transparent 55%), linear-gradient(180deg,#1a0303,#050505)",
      "radial-gradient(60% 50% at 30% 70%, #bece16 0%, transparent 55%), linear-gradient(160deg,#141414,#000)",
      "radial-gradient(70% 45% at 70% 35%, #c9c9c9 0%, transparent 55%), linear-gradient(180deg,#2a2a2a,#050505)",
    ],
  },
  talking: {
    label: "Talking head",
    slot: 1.2,
    scenes: [
      "radial-gradient(55% 45% at 72% 30%, #4b5a2a 0%, transparent 60%), radial-gradient(70% 60% at 20% 90%, #1d2414 0%, transparent 60%), linear-gradient(180deg,#14170f,#0a0b08)",
      "radial-gradient(55% 45% at 30% 30%, #3e4a5c 0%, transparent 60%), linear-gradient(180deg,#121519,#08090b)",
      "radial-gradient(60% 45% at 65% 25%, #5a4a2e 0%, transparent 60%), linear-gradient(180deg,#17140e,#090806)",
    ],
  },
};

function Scenes({ poster }: { poster: Poster }) {
  const n = poster.scenes.length;
  const total = poster.slot * n;
  return (
    <div className="cuts absolute inset-0">
      {poster.scenes.map((bg, i) => (
        <div
          key={i}
          className="drift"
          style={{
            backgroundImage: bg,
            animationName: "cut, drift",
            animationDuration: `${total}s, 12s`,
            animationDelay: `${i * poster.slot}s, 0s`,
            animationTimingFunction: "steps(1, end), ease-in-out",
            animationIterationCount: "infinite, infinite",
            animationDirection: "normal, alternate",
          }}
        />
      ))}
    </div>
  );
}

/** A portrait "edit preview" card for a style: faux footage cutting at the style's pace + its signature typography. */
export function StylePoster({ vibe, className, children, showLabel = true }: { vibe: Vibe; className?: string; children?: ReactNode; showLabel?: boolean }) {
  const p = POSTERS[vibe];
  return (
    <div className={cx("grain @container relative aspect-[9/16] overflow-hidden rounded-[20px] bg-night shadow-[0_24px_60px_-30px_rgb(0_0_0/0.6)]", className)}>
      <Scenes poster={p} />
      <div className="absolute inset-0 z-[2] bg-[radial-gradient(120%_80%_at_50%_40%,transparent_55%,rgb(0_0_0/0.45))]" />
      <div className="absolute inset-0 z-[3]">{children ?? <PosterArt vibe={vibe} />}</div>
      {showLabel && (
        <span className="absolute bottom-3 left-1/2 z-[4] -translate-x-1/2 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-ink backdrop-blur-sm">{p.label}</span>
      )}
    </div>
  );
}

function PosterArt({ vibe }: { vibe: Vibe }) {
  switch (vibe) {
    case "hype":
      return (
        <div className="absolute inset-x-0 top-[34%] -rotate-[5deg] text-center font-poster uppercase leading-[0.88] text-white" style={{ fontSize: "13cqw" }}>
          <div className="text-[2.1em] drop-shadow-[0_4px_0_rgb(0_0_0/0.6)]">LET&apos;S</div>
          <div className="inline-block bg-white px-2 text-[2.1em] text-[#0c0c0c]">GO</div>
        </div>
      );
    case "aesthetic":
      return <div className="absolute inset-x-0 bottom-[22%] text-center font-serif text-[11cqw] italic text-white/95 drop-shadow-[0_2px_12px_rgb(0_0_0/0.25)]">slow mornings</div>;
    case "cinematic":
      return (
        <>
          <div className="absolute inset-x-0 top-0 h-[12%] bg-black" />
          <div className="absolute inset-x-0 bottom-0 h-[12%] bg-black" />
          <div className="absolute inset-x-0 bottom-[20%] text-center font-serif text-[6.5cqw] uppercase tracking-[0.35em] text-[#f5e6cf]">where it began</div>
        </>
      );
    case "funny":
      return (
        <div className="absolute inset-x-2 bottom-[26%] flex flex-wrap justify-center gap-1 font-sans text-[8cqw] font-extrabold">
          <span className="rounded-md bg-white px-1.5 py-0.5 text-[#0c0c0c]">wait</span>
          <span className="rounded-md bg-[#ff2d55] px-1.5 py-0.5 text-white">for</span>
          <span className="rounded-md bg-white px-1.5 py-0.5 text-[#0c0c0c]">it</span>
        </div>
      );
    case "vlog":
      return (
        <>
          <Silhouette className="bottom-0 w-[78%]" tone="rgba(40,22,26,.78)" rim="rgba(255,210,150,.45)" />
          <div className="absolute inset-x-2 bottom-[30%] text-center font-sans text-[8.5cqw] font-extrabold text-white [paint-order:stroke_fill] [-webkit-text-stroke:3px_#000]">
            day in <span className="text-[#3dff8b]">my</span> life
          </div>
        </>
      );
    case "fitness":
      return (
        <div className="absolute inset-x-0 top-[24%] text-center font-poster uppercase leading-[0.86] text-white">
          <div className="text-[27cqw]">NO</div>
          <div className="text-[27cqw] text-transparent [-webkit-text-stroke:2px_#ff3b30]">DAYS</div>
          <div className="text-[27cqw]">OFF</div>
        </div>
      );
    case "talking":
      return (
        <>
          <Silhouette className="bottom-0 w-[86%]" tone="rgba(6,7,5,.85)" rim="rgba(190,206,22,.35)" />
          <div className="absolute inset-x-3 top-[16%] text-center font-serif text-[10.5cqw] leading-[1.05] text-white">
            the one thing <em className="text-[#FFE135]">nobody</em> tells you
          </div>
          <div className="absolute inset-x-2 bottom-[24%] text-center font-sans text-[7.5cqw] font-extrabold uppercase text-white [paint-order:stroke_fill] [-webkit-text-stroke:3px_#000]">
            stop <span className="text-[#FFD60A]">waiting</span>
          </div>
        </>
      );
  }
}

/* ---------------- captions ---------------- */

export function CaptionSample({ styleId, words, active = 1, size = 1, className }: { styleId: CaptionStyleId; words: string[]; active?: number; size?: number; className?: string }) {
  const s = CAPTION_STYLES[styleId];
  const family = s.family ? `"${s.family}", var(--font-sans)` : s.font === "serif" ? "var(--font-serif)" : "var(--font-sans)";
  const base: CSSProperties = {
    fontFamily: family,
    fontWeight: s.family ? 400 : s.bold ? 800 : 400,
    letterSpacing: s.spacing ? `${s.spacing / 60}em` : undefined,
    fontStyle: s.italic ? "italic" : "normal",
    fontSize: `${(s.size / 104) * 22 * size}px`,
    lineHeight: 1.1,
    color: s.color,
    textTransform: s.uppercase ? "uppercase" : "none",
    textShadow: s.glow ? `0 0 ${s.glow * 2}px ${s.highlight}` : s.shadow ? `0 ${s.shadow}px ${s.shadow * 1.5}px rgb(0 0 0 / .45)` : undefined,
    WebkitTextStroke: !s.boxed && s.outline ? `${Math.max(1, s.outline / 3) * size}px ${s.outlineColor}` : undefined,
    paintOrder: "stroke fill",
  };
  return (
    <span className={cx("inline-flex flex-wrap justify-center gap-x-[0.28em] text-center", className)} style={base}>
      {words.map((w, i) => (
        <span key={i} style={{ color: i === active ? s.highlight : s.color, ...(s.boxed ? { background: s.outlineColor, padding: "0.06em 0.28em", borderRadius: 6 } : {}) }}>
          {w}
        </span>
      ))}
    </span>
  );
}
