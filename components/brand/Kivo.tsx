"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { BuddyId } from "./buddy-art";
import { CREW_EMOJI, crewImage, MOOD_EMOJI } from "./crew";
import type { KivoCharacter, KivoMood } from "./kivo-art";

const NAP_AFTER_MS = 30_000;
const WAKE_EVENTS = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"] as const;

/**
 * Kivo, one of the crew, or a style's friend: the founder's knitted character, each friend in its own yarn
 * (components/brand/crew.ts). It breathes, hops when tapped, naps after 30 s without input, and shows its `mood` (an
 * edit's status, an error...) with a little motion and an emoji beside it; with `prop`, an idle character shows its own
 * emoji instead (Bold's 📣, Doodle's ✏️), so a row of friends reads at a glance. Mascots off screen hold still.
 * Pass `label` when the mascot means something on its own, otherwise it is hidden from screen readers.
 */
export function Kivo({
  character = "kivo",
  mood = "idle",
  size,
  label,
  nap = true,
  tap = true,
  still = false,
  eager = false,
  prop = false,
  dance = false,
  className,
  style,
}: {
  character?: KivoCharacter | BuddyId;
  mood?: KivoMood;
  /** Width, as a CSS length or px (the height follows). */
  size?: number | string;
  label?: string;
  /** Fall asleep after 30 s without input (only while idle). */
  nap?: boolean;
  /** Hop when clicked or tapped. */
  tap?: boolean;
  /** Hold the body still (no breathing): for a grid of many, where only moods move. */
  still?: boolean;
  /** Load at once (above the fold); others load as they come near the screen. */
  eager?: boolean;
  /** While idle, show the character's own emoji in the bubble (components/brand/crew.ts). */
  prop?: boolean;
  /** Dance (an edit in progress): a groove with a twirl, a floor shadow and music notes; the mood stays in its bubble. */
  dance?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [asleep, setAsleep] = useState(false);

  useEffect(() => {
    if (!nap || mood !== "idle") {
      setAsleep(false);
      return;
    }
    let timer = window.setTimeout(() => setAsleep(true), NAP_AFTER_MS);
    const wake = () => {
      setAsleep(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAsleep(true), NAP_AFTER_MS);
    };
    for (const e of WAKE_EVENTS) window.addEventListener(e, wake, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const e of WAKE_EVENTS) window.removeEventListener(e, wake);
    };
  }, [nap, mood]);

  // Off screen, the animations pause (many mascots on one page cost nothing while out of view).
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle("off", !e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const shown: KivoMood = asleep ? "sleep" : mood;
  const emoji = MOOD_EMOJI[shown] ?? (prop ? (CREW_EMOJI[character as keyof typeof CREW_EMOJI] ?? null) : null);
  const px = typeof size === "number" ? size : null;
  const img = crewImage(character, px !== null && px <= 70);

  return (
    <span
      ref={ref}
      className={className ? `kivo ${className}` : "kivo"}
      data-character={character}
      data-mood={shown}
      data-still={still ? "" : undefined}
      data-dance={dance ? "" : undefined}
      data-tap={tap ? "" : undefined}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={size === undefined ? style : { ...style, width: px !== null ? `${px}px` : size }}
      onClick={
        tap
          ? (e) => {
              const el = e.currentTarget;
              el.classList.remove("hop");
              void el.offsetWidth; // restart the animation
              el.classList.add("hop");
              window.setTimeout(() => el.classList.remove("hop"), 650);
            }
          : undefined
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a still sprite with its own srcset, many per page */}
      <img src={img.src} srcSet={img.srcSet} sizes={px !== null ? `${px}px` : "160px"} alt="" width={360} height={403} draggable={false} decoding="async" loading={eager ? "eager" : "lazy"} />
      {emoji && <span className="kivo-mood">{emoji}</span>}
      {dance && (
        <>
          <span className="kivo-note">♪</span>
          <span className="kivo-note">♫</span>
        </>
      )}
    </span>
  );
}
