"use client";

import { useEffect, useId, useMemo, useRef, type CSSProperties } from "react";
import { buddySvg, isBuddy, type BuddyId } from "./buddy-art";
import { kivoSvg, type KivoCharacter, type KivoKind, type KivoMood } from "./kivo-art";
import { attachKivo, hop } from "./kivo-rig";

/** The concept drawn everywhere unless a page asks for another (the founder's pick from the three). */
export const KIVO_KIND: KivoKind = "gummy";

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * Kivo, one of the crew, or a style's knitted friend (buddy-art.ts). It blinks, follows a mouse pointer with its eyes,
 * hops when tapped and naps after 30 s without input (components/brand/kivo-rig.ts); `mood` shows what it is doing
 * (an edit's status, an error...). The knitted friends are always drawn in yarn, whatever `kind` says.
 * Pass `label` when the mascot means something on its own, otherwise it is hidden from screen readers.
 */
export function Kivo({
  character = "kivo",
  kind = KIVO_KIND,
  mood = "idle",
  size,
  label,
  nap = true,
  tap = true,
  still = false,
  className,
  style,
}: {
  character?: KivoCharacter | BuddyId;
  kind?: KivoKind;
  mood?: KivoMood;
  /** Width, as a CSS length or px (the height follows). */
  size?: number | string;
  label?: string;
  /** Fall asleep after 30 s without input (only while idle). */
  nap?: boolean;
  /** Hop when clicked or tapped. */
  tap?: boolean;
  /** Hold the body still (no breathing): for a grid of many, where only blinks, eyes and moods move. */
  still?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const id = `kv${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const html = useMemo(() => {
    const a11y = label ? `role="img" aria-label="${escapeAttr(label)}"` : `aria-hidden="true"`;
    const art = isBuddy(character) ? buddySvg(character, id) : kivoSvg(kind, character, id);
    return `<svg viewBox="0 0 200 220" ${a11y} focusable="false">${art}</svg>`;
  }, [kind, character, id, label]);

  // Re-attached when the drawing changes: the rig keeps references to the pupils.
  useEffect(() => (ref.current ? attachKivo(ref.current) : undefined), [html]);

  return (
    <span
      ref={ref}
      className={className ? `kivo ${className}` : "kivo"}
      data-kind={isBuddy(character) ? "knit" : kind}
      data-character={character}
      data-mood={mood}
      data-nap={nap ? undefined : "off"}
      data-still={still ? "" : undefined}
      style={size === undefined ? style : { ...style, width: typeof size === "number" ? `${size}px` : size }}
      onClick={tap ? (e) => hop(e.currentTarget) : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
