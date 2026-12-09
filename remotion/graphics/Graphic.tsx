import { fitText, measureText } from "@remotion/layout-utils";
import type { CSSProperties, ReactNode } from "react";
import { useMemo } from "react";
import { formatNumber } from "../../engine/graphics";
import { FONT, useFonts } from "../fonts";
import { EXIT, SIZE, WORD_STEP, type GraphicSpec } from "./spec";

/**
 * Our motion graphics, drawn at any moment `t` (seconds since the graphic starts) from a spec (spec.ts). The same
 * component draws the export (through the Remotion renderer) and the editor's live preview (through the Player).
 *
 * Every movement runs over a fixed stretch and lands exactly on its resting value, so a held graphic is pixel-still
 * and the renderer captures it once (spec.motion lists the stretches).
 */

const INK = "#111111";
const WHITE = "#FFFFFF";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0..1 across [a, b] seconds. */
const prog = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-6, b - a));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeIn = (x: number) => Math.pow(clamp01(x), 3);
const easeInOut = (x: number) => {
  const v = clamp01(x);
  return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
};
/** A spring from 0 to 1 that overshoots about 7% once and lands exactly on 1 at x = 1. */
const spring01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(2.5 * Math.PI * x) * Math.sqrt(1 - x));
/** Scale up past 1 by `peak` over [0, t1], back to 1 by t2 (the libass graphics' two-step pop). */
const pop = (t: number, from: number, peak: number, t1: number, t2: number) => (t <= 0 ? from : t < t1 ? mix(from, peak, easeOut(t / t1)) : t < t2 ? mix(peak, 1, easeInOut((t - t1) / (t2 - t1))) : 1);

interface Ink {
  size: number;
  family: string;
  color: string;
  weight?: number;
  stroke?: number;
  strokeColor?: string;
  shadow?: number;
  shadowColor?: string;
  spacing?: number;
  lineHeight?: number;
}

/** Text with an outer outline (the stroke sits behind the fill) and a hard drop shadow, like libass draws. */
function ink(o: Ink): CSSProperties {
  return {
    fontFamily: o.family,
    fontWeight: o.weight ?? 400,
    fontSize: o.size,
    lineHeight: o.lineHeight ? `${o.lineHeight}px` : 1.4,
    color: o.color,
    whiteSpace: "pre",
    fontKerning: "normal",
    ...(o.spacing ? { letterSpacing: `${o.spacing}px` } : {}),
    ...(o.stroke ? { WebkitTextStroke: `${o.stroke * 2}px ${o.strokeColor ?? "#000"}`, paintOrder: "stroke fill" } : {}),
    ...(o.shadow ? { textShadow: `${o.shadow}px ${o.shadow}px 0 ${o.shadowColor ?? "#000"}` } : {}),
  };
}

/** The largest size up to `size` at which every line fits in `maxW`. */
function useFit(lines: string[], size: number, maxW: number, family: string, weight: string, spacing = 0): number {
  return useMemo(() => {
    let best = size;
    for (const text of lines) {
      if (!text.trim()) continue;
      const { fontSize } = fitText({ text, withinWidth: Math.max(10, maxW), fontFamily: family, fontWeight: weight, ...(spacing ? { letterSpacing: `${spacing}px` } : {}) });
      if (Number.isFinite(fontSize) && fontSize > 0) best = Math.min(best, fontSize);
    }
    return best;
  }, [lines, size, maxW, family, weight, spacing]);
}

function useWidth(text: string, size: number, family: string, weight: string, spacing = 0): number {
  return useMemo(() => (text.trim() ? measureText({ text, fontFamily: family, fontSize: size, fontWeight: weight, ...(spacing ? { letterSpacing: `${spacing}px` } : {}) }).width : 0), [text, size, family, weight, spacing]);
}

/** Opacity and shrink while a graphic leaves. */
function leaving(spec: GraphicSpec, t: number) {
  const dur = spec.end - spec.start;
  const q = easeIn(prog(t, dur - EXIT[spec.kind], dur));
  return { o: 1 - q, k: mix(1, 0.92, q) };
}

const abs = (style: CSSProperties): CSSProperties => ({ position: "absolute", ...style });

/** A full-width row whose transforms pivot on (spec.x, its top). */
function Row({ top, children, transform, origin = "50% 0%", opacity = 1, style }: { top: number; children: ReactNode; transform?: string; origin?: string; opacity?: number; style?: CSSProperties }) {
  return <div style={abs({ left: 0, right: 0, top, display: "flex", flexDirection: "column", alignItems: "center", transform, transformOrigin: origin, opacity, ...style })}>{children}</div>;
}

/** Words that pop in one after another (box and comic hooks); `from` is the first word's index. */
function Words({ text, t, from, rise }: { text: string; t: number; from: number; rise: number }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => {
        const a = (from + i) * WORD_STEP;
        const p = prog(t, a, a + 0.22);
        return (
          <span key={i} style={{ display: "inline-block", opacity: easeOut(prog(t, a, a + 0.07)), transform: `translateY(${mix(rise, 0, easeOut(p))}px) scale(${mix(0.6, 1, spring01(p))})`, transformOrigin: "50% 70%" }}>
            {w}
            {i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </>
  );
}

function BoxHook({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines, accent } = spec;
  const size = useFit(lines, SIZE.hook * s, spec.W * 0.9 - 56 * s, FONT.poppins, "900");
  const out = leaving(spec, t);
  const scale = pop(t, 0.72, 1.04, 0.17, 0.26) * out.k;
  let first = 0;
  return (
    <Row top={spec.y - 10 * s} transform={`rotate(-2deg) scale(${scale})`} opacity={out.o}>
      {lines.map((line, i) => {
        const from = first;
        first += line.split(" ").length;
        const a = from * WORD_STEP;
        const p = prog(t, a - 0.02, a + 0.2);
        return (
          <div
            key={i}
            style={{
              ...ink({ size, family: FONT.poppins, weight: 900, color: INK }),
              background: accent,
              borderRadius: 16 * s,
              padding: `0 ${26 * s}px`,
              marginTop: i ? -6 * s : 0,
              boxShadow: `0 ${10 * s}px ${26 * s}px rgba(0,0,0,.28)`,
              opacity: easeOut(prog(t, a - 0.02, a + 0.05)),
              transform: `scale(${mix(0.82, 1, spring01(p))})`,
            }}
          >
            <Words text={line} t={t} from={from} rise={16 * s} />
          </div>
        );
      })}
    </Row>
  );
}

function PosterHook({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines, accent } = spec;
  const size = useFit(lines, spec.size ?? 120 * s, spec.W * 0.92, FONT.anton, "400");
  const out = leaving(spec, t);
  const kickerH = spec.kicker ? 92 * s : 0;
  const lead = spec.kicker ? 0.12 : 0;
  const lineH = spec.lineH ?? size * 1.4;
  const kp = prog(t, 0, 0.16);
  return (
    <div style={abs({ inset: 0, opacity: out.o, transform: `scale(${out.k})`, transformOrigin: `${spec.x}px ${spec.y}px` })}>
      {spec.kicker ? (
        <Row top={spec.y} transform={`translateY(${mix(14 * s, 0, easeOut(kp))}px) rotate(-3deg)`} opacity={kp}>
          <div style={ink({ size: SIZE.kicker * s, family: FONT.poppins, weight: 800, color: WHITE, stroke: 4 * s, shadow: 4 * s })}>{spec.kicker}</div>
        </Row>
      ) : null}
      {lines.map((line, i) => {
        const at = lead + i * 0.14;
        if (t < at) return null;
        return (
          <Row key={i} top={spec.y + kickerH + i * lineH} transform={`scale(${pop(t - at, 0.72, 1.06, 0.15, 0.24)})`} origin="50% 50%" opacity={prog(t, at, at + 0.05)}>
            <div style={ink({ size, family: FONT.anton, color: accent, stroke: 7 * s, shadow: 7 * s, lineHeight: size * 1.50537109375 })}>{line}</div>
          </Row>
        );
      })}
    </div>
  );
}

function CinemaHook({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines } = spec;
  const dur = spec.end - spec.start;
  const size = useFit(lines, SIZE.cinema * s, spec.W * 0.88, FONT.bebas, "400", 9 * s);
  const fadeIn = easeOut(prog(t, 0, 0.32));
  const fadeOut = 1 - prog(t, dur - EXIT.cinema, dur);
  const scale = mix(0.96, 1.03, prog(t, 0, dur));
  return (
    <Row top={spec.y} transform={`scale(${scale})`} opacity={fadeIn * fadeOut} style={{ filter: fadeIn < 1 ? `blur(${(1 - fadeIn) * 8 * s}px)` : undefined }}>
      <div style={{ ...ink({ size, family: FONT.bebas, color: WHITE, shadow: 3 * s, shadowColor: "rgba(0,0,0,.85)", spacing: mix(14 * s, 9 * s, fadeIn), lineHeight: size * 1.2 }), textAlign: "center" }}>{lines.join("\n")}</div>
    </Row>
  );
}

function MarkerHook({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines, accent } = spec;
  const size = useFit(lines, SIZE.marker * s, spec.W * 0.9, FONT.marker, "400");
  const widest = Math.max(...lines.map((l) => measureText({ text: l, fontFamily: FONT.marker, fontSize: size, fontWeight: "400" }).width), 0);
  const out = leaving(spec, t);
  const lineH = size * 1.4267578125;
  const w = Math.min(widest * 0.92, spec.W * 0.82);
  const len = w * 1.04;
  const draw = easeInOut(prog(t, 0.24, 0.58));
  return (
    <Row top={spec.y} transform={`rotate(-4deg) scale(${pop(t, 0.7, 1.06, 0.18, 0.28) * out.k})`} opacity={out.o}>
      <div style={{ ...ink({ size, family: FONT.marker, color: WHITE, stroke: 4 * s, shadow: 5 * s, lineHeight: lineH }), textAlign: "center" }}>{lines.join("\n")}</div>
      <svg width={w + 20 * s} height={34 * s} viewBox={`${-10 * s} 0 ${w + 20 * s} ${34 * s}`} style={{ marginTop: -14 * s, overflow: "visible" }}>
        <path d={`M 0 ${20 * s} C ${w * 0.3} ${8 * s}, ${w * 0.62} ${30 * s}, ${w} ${12 * s}`} fill="none" stroke={accent} strokeWidth={11 * s} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
      </svg>
    </Row>
  );
}

/** A comic-book burst: `n` spikes around an ellipse w x h. */
function burstPath(w: number, h: number, n: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 0.78 : 1;
    // A little irregular, like it was cut by hand (fixed per spike, so every frame is the same shape).
    const j = i % 2 ? 1 : 1 + 0.07 * Math.sin(i * 2.7);
    pts.push(`${((Math.cos(a) * r * j * w) / 2).toFixed(1)},${((Math.sin(a) * r * j * h) / 2).toFixed(1)}`);
  }
  return `M ${pts.join(" L ")} Z`;
}

function ComicHook({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines, accent } = spec;
  const size = useFit(lines, SIZE.comic * s, spec.W * 0.84, FONT.bangers, "400", 2 * s);
  const widest = Math.max(...lines.map((l) => measureText({ text: l, fontFamily: FONT.bangers, fontSize: size, fontWeight: "400", letterSpacing: `${2 * s}px` }).width), 0);
  const out = leaving(spec, t);
  const lineH = size * 1.064;
  const textH = lines.length * lineH;
  const bw = Math.min(spec.W * 0.98, widest * 1.32 + 80 * s);
  const bh = textH * 1.55 + 60 * s;
  const bp = prog(t, 0, 0.22);
  let first = 0;
  return (
    <div style={abs({ inset: 0, opacity: out.o, transform: `scale(${out.k})`, transformOrigin: `${spec.x}px ${spec.y + textH / 2}px` })}>
      <svg width={bw} height={bh} viewBox={`${-bw / 2} ${-bh / 2} ${bw} ${bh}`} style={abs({ left: spec.x - bw / 2, top: spec.y + textH / 2 - bh / 2, overflow: "visible", transform: `rotate(${mix(-14, -3, easeOut(bp))}deg) scale(${spring01(bp)})` })}>
        <path d={burstPath(bw - 12 * s, bh - 12 * s, 14)} fill={WHITE} stroke="#000" strokeWidth={6 * s} strokeLinejoin="round" />
      </svg>
      <Row top={spec.y} transform={`rotate(-3deg) scale(${pop(t, 0.4, 1.15, 0.14, 0.24)})`} origin="50% 50%">
        {lines.map((line, i) => {
          const from = first;
          first += line.split(" ").length;
          return (
            <div key={i} style={ink({ size, family: FONT.bangers, color: accent, stroke: 8 * s, shadow: 7 * s, spacing: 2 * s, lineHeight: lineH })}>
              <Words text={line} t={t} from={from} rise={0} />
            </div>
          );
        })}
      </Row>
    </div>
  );
}

function IntroTitle({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, lines } = spec;
  const size = useFit(lines, spec.size ?? 200 * s, spec.W * 0.9, FONT.anton, "400", 2 * s);
  const b = spec.block ?? { kickerH: 0, barGap: 30 * s, barH: 12 * s, barW: spec.W * 0.34 };
  const lineH = spec.lineH ?? size * 0.94;
  const out = leaving(spec, t);
  const veil = "rgba(0,0,0,.69)";
  return (
    <div style={abs({ inset: 0, opacity: out.o })}>
      {spec.kicker ? (
        <Row top={spec.y + b.kickerH / 2} transform="translateY(-50%)" opacity={prog(t, 0.15, 0.28)}>
          <div style={ink({ size: SIZE.introKicker * s, family: FONT.poppins, weight: 800, color: WHITE, spacing: 8 * s, stroke: 3 * s, strokeColor: veil, shadow: 4 * s, shadowColor: veil })}>{spec.kicker}</div>
        </Row>
      ) : null}
      {lines.map((line, i) => {
        const a = t - i * 0.07;
        if (a < 0) return null;
        const scale = a < 0.09 ? mix(2.5, 0.94, easeOut(a / 0.09)) : a < 0.17 ? mix(0.94, 1, easeOut((a - 0.09) / 0.08)) : 1;
        const rot = a < 0.17 ? 0 : a < 0.215 ? mix(0, 2, (a - 0.17) / 0.045) : a < 0.26 ? mix(2, -1.5, (a - 0.215) / 0.045) : a < 0.3 ? mix(-1.5, 0, (a - 0.26) / 0.04) : 0;
        return (
          <Row key={i} top={spec.y + b.kickerH + i * lineH + lineH / 2} transform={`translateY(-50%) scale(${scale}) rotate(${rot}deg) skewX(-4.57deg)`} origin="50% 50%" opacity={prog(a, 0, 0.09)}>
            <div style={ink({ size, family: FONT.anton, color: WHITE, spacing: 2 * s, stroke: 4 * s, strokeColor: veil, shadow: 8 * s, shadowColor: "rgba(0,0,0,.75)", lineHeight: size * 1.2 })}>{line}</div>
          </Row>
        );
      })}
      <div
        style={abs({
          left: spec.x - b.barW / 2,
          top: spec.y + b.kickerH + lines.length * lineH + b.barGap,
          width: b.barW,
          height: b.barH,
          borderRadius: b.barH / 2,
          background: spec.bar,
          boxShadow: `0 0 ${16 * s}px ${spec.bar}`,
          transform: `scaleX(${easeOut(prog(t, 0.15, 0.33))})`,
        })}
      />
    </div>
  );
}

function Callout({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, accent } = spec;
  const text = spec.lines[0] ?? "";
  const size = useFit([text], SIZE.callout * s, spec.W - spec.x - 90 * s, FONT.poppins, "900");
  const dur = spec.end - spec.start;
  const grow = easeOut(prog(t, 0, 0.14)) * (1 - easeIn(prog(t, dur - 0.08, dur)));
  const wipe = easeOut(prog(t, 0.08, 0.4)) * (1 - easeIn(prog(t, dur - EXIT.callout, dur - 0.04)));
  const boxTop = spec.y - 18 * s;
  const boxH = size * 1.4 + 36 * s;
  return (
    <>
      <div style={abs({ left: spec.x - 36 * s, top: boxTop, width: 16 * s, height: boxH, borderRadius: 5 * s, background: accent, transform: `scaleY(${grow})`, transformOrigin: "50% 0%" })} />
      <div style={abs({ left: spec.x - 18 * s, top: boxTop, clipPath: `inset(-20% ${(1 - wipe) * 100}% -20% 0)`, transform: `translateX(${mix(-48 * s, 0, wipe)}px)` })}>
        <div style={{ ...ink({ size, family: FONT.poppins, weight: 900, color: INK }), background: WHITE, padding: `${18 * s}px ${22 * s}px`, borderRadius: 10 * s, boxShadow: `0 ${8 * s}px ${22 * s}px rgba(0,0,0,.22)` }}>{text}</div>
      </div>
    </>
  );
}

function NumberCount({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, accent } = spec;
  const num = spec.num!;
  const fmt = (n: number) => formatNumber(n, { prefix: num.prefix, n: num.n, suffix: num.suffix, decimals: num.decimals, commas: num.commas });
  const finalText = fmt(num.n);
  const size = useFit([finalText], SIZE.number * s, spec.W * 0.9, FONT.poppins, "900");
  const labelSize = useFit([spec.label ?? ""], SIZE.label * s, spec.W * 0.86, FONT.poppins, "900");
  const out = leaving(spec, t);
  const counted = t >= num.count ? num.n : num.n * easeOut(t / Math.max(0.01, num.count));
  const a = t - num.count;
  const land = a < 0 ? 1 : a < 0.11 ? mix(1, 1.14, easeOut(a / 0.11)) : a < 0.24 ? mix(1.14, 1, easeInOut((a - 0.11) / 0.13)) : 1;
  const enter = mix(0.8, 1, easeOut(prog(t, 0, 0.2)));
  const la = num.count * 0.6;
  const lp = easeOut(prog(t, la, la + 0.22));
  return (
    <div style={abs({ inset: 0, opacity: out.o, transform: `scale(${out.k})`, transformOrigin: `${spec.x}px ${spec.y}px` })}>
      <Row top={spec.y} transform={`translateY(-50%) scale(${enter * land})`} origin="50% 50%" opacity={prog(t, 0, 0.08)}>
        <div style={{ ...ink({ size, family: FONT.poppins, weight: 900, color: accent, stroke: 9 * s, shadow: 6 * s, shadowColor: "rgba(0,0,0,.62)" }), fontVariantNumeric: "tabular-nums" }}>{fmt(counted)}</div>
      </Row>
      {spec.label && t >= la ? (
        <Row top={spec.y + 170 * s} transform={`translateY(calc(-50% + ${mix(30 * s, 0, lp)}px))`} opacity={prog(t, la, la + 0.16)}>
          <div style={{ ...ink({ size: labelSize, family: FONT.poppins, weight: 900, color: WHITE }), background: "rgba(0,0,0,.81)", padding: `${12 * s}px ${22 * s}px`, borderRadius: 12 * s }}>{spec.label}</div>
        </Row>
      ) : null}
    </div>
  );
}

function List({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, accent } = spec;
  const items = spec.items ?? [];
  const size = SIZE.list * s;
  const textX = spec.x + 92 * s;
  const itemSize = useFit(items, size, spec.W - textX - 60 * s, FONT.poppins, "900");
  const titleSize = useFit([spec.title ?? ""], SIZE.title * s, spec.W - spec.x - 60 * s, FONT.poppins, "900");
  const out = leaving(spec, t);
  const first = spec.y + (spec.title ? 110 * s : 0);
  const gap = spec.gap ?? 0.4;
  const tp = easeOut(prog(t, 0, 0.18));
  const box = (bg: string): CSSProperties => ({ background: bg, padding: `${10 * s}px ${15 * s}px`, borderRadius: 10 * s, boxShadow: `0 ${6 * s}px ${16 * s}px rgba(0,0,0,.2)` });
  return (
    <div style={abs({ inset: 0, opacity: out.o })}>
      {spec.title ? (
        <div style={abs({ left: spec.x, top: spec.y, opacity: tp, transform: `translateX(${mix(-24 * s, 0, tp)}px)` })}>
          <div style={ink({ size: titleSize, family: FONT.poppins, weight: 900, color: WHITE, stroke: 7 * s, shadow: 3 * s })}>{spec.title}</div>
        </div>
      ) : null}
      {items.map((item, i) => {
        const at = 0.3 + i * gap;
        if (t < at) return null;
        const bp = prog(t, at, at + 0.22);
        const wipe = easeOut(prog(t, at + 0.06, at + 0.34));
        const top = first + i * 104 * s;
        return (
          <div key={i}>
            <div style={abs({ left: spec.x - 15 * s, top: top - 10 * s, opacity: easeOut(prog(t, at, at + 0.06)), transform: `scale(${mix(0.5, 1, spring01(bp))})`, transformOrigin: "50% 50%" })}>
              <div style={{ ...ink({ size, family: FONT.poppins, weight: 900, color: INK }), ...box(accent), minWidth: size * 0.9, textAlign: "center" }}>{i + 1}</div>
            </div>
            <div style={abs({ left: textX - 15 * s, top: top - 10 * s, clipPath: `inset(-30% ${(1 - wipe) * 100}% -30% 0)`, transform: `translateX(${mix(-60 * s, 0, wipe)}px)` })}>
              <div style={{ ...ink({ size: itemSize, family: FONT.poppins, weight: 900, color: INK, lineHeight: size * 1.4 }), ...box(WHITE) }}>{item}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Emphasis({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, accent } = spec;
  const text = spec.lines[0] ?? "";
  const size = useFit([text], SIZE.emphasis * s, spec.W * 0.9, FONT.poppins, "900");
  const out = leaving(spec, t);
  const scale = t < 0.11 ? mix(0.4, 1.18, easeOut(t / 0.11)) : t < 0.22 ? mix(1.18, 1, easeInOut((t - 0.11) / 0.11)) : 1;
  const rot = t < 0.22 ? 0 : t < 0.28 ? mix(0, 6, (t - 0.22) / 0.06) : t < 0.34 ? mix(6, -5, (t - 0.28) / 0.06) : t < 0.4 ? mix(-5, 0, (t - 0.34) / 0.06) : 0;
  const ring = prog(t, 0.04, 0.36);
  const r = size * mix(0.55, 1.15, easeOut(ring));
  return (
    <div style={abs({ inset: 0, opacity: out.o, transform: `scale(${out.k})`, transformOrigin: `${spec.x}px ${spec.y}px` })}>
      {ring > 0 && ring < 1 ? <div style={abs({ left: spec.x - r, top: spec.y - r * 0.62, width: r * 2, height: r * 1.24, borderRadius: "50%", border: `${Math.max(2, 10 * s * (1 - ring))}px solid ${accent}`, opacity: 0.85 * (1 - ring) })} /> : null}
      <Row top={spec.y} transform={`translateY(-50%) scale(${scale}) rotate(${rot}deg)`} origin="50% 50%">
        <div style={ink({ size, family: FONT.poppins, weight: 900, color: WHITE, stroke: 12 * s, strokeColor: accent, shadow: 8 * s, shadowColor: "rgba(0,0,0,.69)" })}>{text}</div>
      </Row>
    </div>
  );
}

function Cta({ spec, t }: { spec: GraphicSpec; t: number }) {
  const { s, accent } = spec;
  const text = spec.lines[0] ?? "";
  const size = useFit([text], SIZE.cta * s, spec.W * 0.86 - 68 * s, FONT.poppins, "900");
  const out = leaving(spec, t);
  const pulse = 1 + 0.05 * Math.sin(Math.PI * prog(t, 1.1, 1.5));
  return (
    <div style={abs({ left: 0, right: 0, bottom: spec.H - spec.y, display: "flex", justifyContent: "center", opacity: prog(t, 0, 0.08) * out.o, transform: `scale(${pop(t, 0.6, 1.06, 0.18, 0.28) * pulse * out.k})`, transformOrigin: "50% 100%" })}>
      <div style={{ ...ink({ size, family: FONT.poppins, weight: 900, color: INK }), background: accent, padding: `${16 * s}px ${34 * s}px`, borderRadius: 999, boxShadow: `inset 0 ${3 * s}px 0 rgba(255,255,255,.35), 0 ${10 * s}px ${26 * s}px rgba(0,0,0,.3)` }}>{text}</div>
    </div>
  );
}

const KINDS: Record<GraphicSpec["kind"], (p: { spec: GraphicSpec; t: number }) => ReactNode> = {
  box: BoxHook,
  poster: PosterHook,
  cinema: CinemaHook,
  marker: MarkerHook,
  comic: ComicHook,
  intro: IntroTitle,
  callout: Callout,
  number: NumberCount,
  list: List,
  emphasis: Emphasis,
  cta: Cta,
};

/** One graphic at `t` seconds since it starts, drawn at the edit's full size on a transparent background. */
export function Graphic({ spec, t }: { spec: GraphicSpec; t: number }) {
  const ready = useFonts();
  if (!ready || t < 0 || t > spec.end - spec.start + 1e-3) return null;
  const Kind = KINDS[spec.kind];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: spec.W, height: spec.H, pointerEvents: "none" }}>
      <Kind spec={spec} t={t} />
    </div>
  );
}
