import type { CSSProperties } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import type { CaptionStyleId } from "@/engine/types";

/** Canvas pixels → container width units (the phone is the 1080-px-wide export canvas). */
const u = (px: number) => `${((px / 1080) * 100).toFixed(3)}cqw`;

/**
 * One caption chunk drawn with the same numbers the renderer uses (engine/captionStyles.ts): font file, size,
 * outline, shadow, box and highlight color, all scaled to the phone width. Place inside a `.phone` container.
 */
export function CaptionLine({ styleId, words, active = -1, className }: { styleId: CaptionStyleId; words: string[]; active?: number; className?: string }) {
  const s = CAPTION_STYLES[styleId];
  const base: CSSProperties = {
    fontFamily: s.family ? `"${s.family}", var(--font-display)` : s.font === "serif" ? "var(--font-serif)" : "var(--font-display)",
    fontWeight: s.family ? 400 : s.bold ? 800 : 400,
    fontStyle: s.italic ? "italic" : "normal",
    fontSize: u(s.size),
    lineHeight: 1.12,
    letterSpacing: s.spacing ? u(s.spacing) : undefined,
    textTransform: s.uppercase ? "uppercase" : "none",
    color: s.color,
    WebkitTextStroke: !s.boxed && s.outline ? `${u(s.outline * 2)} ${s.outlineColor}` : undefined,
    paintOrder: "stroke fill",
    textShadow: s.glow ? `0 0 ${u(s.glow * 3)} ${s.highlight}, 0 0 ${u(s.glow * 6)} ${s.highlight}` : s.shadow ? `0 ${u(s.shadow)} ${u(s.shadow * 1.8)} rgb(0 0 0 / .55)` : undefined,
  };
  return (
    <span className={className} style={{ ...base, display: "inline-flex", flexWrap: "wrap", justifyContent: "center", columnGap: "0.26em", rowGap: "0.06em" }}>
      {words.map((w, i) => (
        <span
          key={`${i}-${w}`}
          style={{
            color: i === active ? s.highlight : s.color,
            ...(s.boxed ? { background: s.outlineColor, padding: "0.04em 0.24em", borderRadius: u(14), WebkitTextStroke: "0" } : {}),
            ...(s.pop && i === active ? { transform: "scale(1.08)", display: "inline-block" } : {}),
          }}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

/** Where the caption block sits, from the style's bottom margin on the 1920-px-tall canvas. */
export const captionBottom = (styleId: CaptionStyleId) => `${((CAPTION_STYLES[styleId].marginV / 1920) * 100).toFixed(2)}%`;
