import type { CSSProperties, ReactNode } from "react";
import { cx } from "./ui";

/**
 * Illustrated, out-of-focus "video frames" drawn in CSS. Used wherever the site needs footage behind captions:
 * they read as a shot (light, subject, setting) without pretending to be real video, weigh nothing, and keep the
 * caption — the thing we're showing — in focus.
 */
export const SCENE_IDS = ["gym", "beach", "podcast", "city", "kitchen", "street", "sunset", "studio"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

/** Color grades the styles apply to footage. */
export const GRADES = {
  none: "",
  raw: "saturate(.45) contrast(.86) brightness(1.06)",
  hype: "saturate(1.35) contrast(1.16)",
  cinematic: "saturate(.85) contrast(1.12) sepia(.18) hue-rotate(-8deg)",
  aesthetic: "saturate(.78) brightness(1.08) contrast(.9)",
  vlog: "saturate(1.1) brightness(1.04)",
} as const;
export type Grade = keyof typeof GRADES;

type Blob = { x: number; y: number; w: number; h: number; c: string; o: number; b: number };
interface SceneDef {
  bg: string;
  blobs: Blob[];
  subject: string;
  /** Subject size/position: head center x/y and scale (1 = medium shot). */
  pos?: { x: number; y: number; s: number };
  props?: ReactNode;
}

const b = (x: number, y: number, w: number, h: number, c: string, o = 0.6, blur = 24): Blob => ({ x, y, w, h, c, o, b: blur });

const SCENES: Record<SceneId, SceneDef> = {
  gym: {
    bg: "linear-gradient(170deg,#1b1e1a 0%,#2a2f27 42%,#0d0f0c 100%)",
    blobs: [b(8, 4, 30, 10, "#f2f7d0", 0.55, 14), b(58, 2, 34, 9, "#e9f0c8", 0.5, 14), b(-6, 40, 30, 30, "#bece16", 0.18, 30), b(70, 46, 34, 26, "#7f8c6a", 0.3, 26)],
    subject: "#a9a08f",
    pos: { x: 50, y: 34, s: 1.12 },
    props: (
      <>
        <div className="absolute left-[4%] right-[4%] top-[52%] h-[1.6%] rounded-full bg-[#c9ccc2]/70 blur-[1.5px]" />
        <div className="absolute left-[2%] top-[46%] h-[14%] w-[9%] rounded-[30%] bg-[#111]/85 blur-[1.5px]" />
        <div className="absolute right-[2%] top-[46%] h-[14%] w-[9%] rounded-[30%] bg-[#111]/85 blur-[1.5px]" />
      </>
    ),
  },
  beach: {
    bg: "linear-gradient(180deg,#8ec5ea 0%,#cfe6f3 38%,#f2d8b8 39.5%,#4f86a6 41%,#3d7392 58%,#e6cfa6 59%,#d9bf93 100%)",
    blobs: [b(62, 10, 26, 14, "#fff6d6", 0.85, 18), b(-10, 20, 40, 10, "#ffffff", 0.45, 20)],
    subject: "#2c3a44",
    pos: { x: 42, y: 50, s: 0.55 },
    props: <div className="absolute left-[56%] top-[44%] h-[22%] w-[2.2%] -rotate-[14deg] rounded-full bg-[#f6efe2] blur-[1px]" />,
  },
  podcast: {
    bg: "linear-gradient(165deg,#2a1d14 0%,#4a3324 40%,#17110c 100%)",
    blobs: [b(-12, 6, 46, 26, "#ffb46b", 0.45, 30), b(70, 28, 30, 18, "#ffd08a", 0.28, 24), b(20, 70, 60, 30, "#2b1c12", 0.6, 30)],
    subject: "#d9a27a",
    pos: { x: 54, y: 33, s: 1.05 },
    props: (
      <>
        <div className="absolute bottom-[26%] left-[14%] h-[17%] w-[9%] rounded-[45%] bg-[#0d0d0d] blur-[1.2px]" />
        <div className="absolute bottom-[8%] left-[18%] h-[19%] w-[1.6%] bg-[#0d0d0d] blur-[1px]" />
      </>
    ),
  },
  city: {
    bg: "linear-gradient(170deg,#120f2b 0%,#22164d 48%,#08081a 100%)",
    blobs: [b(6, 10, 12, 7, "#ff6fb5", 0.8, 8), b(70, 8, 14, 8, "#7cd3ff", 0.75, 8), b(40, 18, 10, 6, "#ffd36b", 0.8, 8), b(80, 30, 12, 7, "#ff8a5c", 0.7, 8), b(-4, 34, 14, 8, "#9c8cff", 0.7, 8), b(30, 60, 50, 30, "#3a2a8a", 0.35, 30)],
    subject: "#8e86c9",
    pos: { x: 50, y: 36, s: 1 },
  },
  kitchen: {
    bg: "linear-gradient(175deg,#f1dcc0 0%,#e3bf93 45%,#7a4f2e 46%,#5e3b22 100%)",
    blobs: [b(-8, 8, 40, 20, "#fff4de", 0.7, 22), b(66, 14, 30, 18, "#ffe3b8", 0.5, 22), b(38, 30, 26, 14, "#ffffff", 0.35, 16)],
    subject: "#8a5a3b",
    pos: { x: 50, y: 30, s: 0.95 },
    props: (
      <>
        <div className="absolute left-[30%] top-[52%] h-[9%] w-[40%] rounded-[50%] bg-[#1d1d1d]/85 blur-[1.5px]" />
        <div className="absolute left-[66%] top-[55%] h-[1.6%] w-[22%] rounded-full bg-[#1d1d1d]/85 blur-[1px]" />
      </>
    ),
  },
  street: {
    bg: "linear-gradient(175deg,#9fb0bd 0%,#7f909c 50%,#55606a 51%,#3e474f 100%)",
    blobs: [b(-10, 6, 50, 18, "#e8f0f6", 0.55, 22), b(64, 20, 30, 20, "#c6d2db", 0.35, 22)],
    subject: "#26313a",
    pos: { x: 48, y: 38, s: 0.85 },
    props: <div className="absolute left-[28%] top-[66%] h-[2.6%] w-[34%] -rotate-6 rounded-full bg-[#1c1c1c]/80 blur-[1px]" />,
  },
  sunset: {
    bg: "linear-gradient(180deg,#ff9d6c 0%,#ff7a8a 34%,#f7b48a 54%,#5a3b4f 55%,#2c2235 100%)",
    blobs: [b(36, 32, 30, 18, "#fff1b8", 0.9, 14), b(-10, 10, 44, 18, "#ffd0a8", 0.45, 24)],
    subject: "#2a1f2c",
    pos: { x: 50, y: 49, s: 0.6 },
  },
  studio: {
    bg: "linear-gradient(165deg,#163028 0%,#24493b 48%,#0c1a15 100%)",
    blobs: [b(64, 6, 30, 30, "#9fe0b8", 0.3, 26), b(-8, 30, 26, 40, "#2e6a4c", 0.6, 20), b(78, 50, 20, 36, "#2e6a4c", 0.55, 18)],
    subject: "#d7b49a",
    pos: { x: 50, y: 33, s: 1.08 },
  },
};

export function Scene({ id, grade = "none", drift = true, className, style }: { id: SceneId; grade?: Grade; drift?: boolean; className?: string; style?: CSSProperties }) {
  const s = SCENES[id];
  const p = s.pos ?? { x: 50, y: 34, s: 1 };
  const head = 25 * p.s;
  return (
    <div className={cx("absolute inset-0 overflow-hidden", className)} style={style} aria-hidden>
      <div className={cx("absolute inset-0", drift && "scene-drift")} style={{ background: s.bg, filter: GRADES[grade] || undefined }}>
        {s.blobs.map((x, i) => (
          <div key={i} className="absolute rounded-full" style={{ left: `${x.x}%`, top: `${x.y}%`, width: `${x.w}%`, height: `${x.h}%`, background: x.c, opacity: x.o, filter: `blur(${x.b}px)` }} />
        ))}
        {s.props}
        {/* subject: head + shoulders, out of focus — atmosphere, not a cut-out */}
        <div
          className="absolute rounded-full"
          style={{ left: `${p.x - head / 2}%`, top: `${p.y - head * 0.3}%`, width: `${head}%`, height: `${head * 0.6}%`, background: `radial-gradient(60% 60% at 40% 35%, color-mix(in srgb, ${s.subject} 70%, white), ${s.subject})`, opacity: 0.82, filter: "blur(6px)" }}
        />
        <div
          className="absolute rounded-t-[48%]"
          style={{ left: `${p.x - head * 1.2}%`, top: `${p.y + head * 0.32}%`, width: `${head * 2.4}%`, height: `${100 - p.y}%`, background: `linear-gradient(180deg, ${s.subject}, color-mix(in srgb, ${s.subject} 55%, black))`, opacity: 0.78, filter: "blur(9px)" }}
        />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/0.18),transparent_28%,transparent_62%,rgb(0_0_0/0.42))]" />
    </div>
  );
}
