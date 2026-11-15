"use client";
import { useState } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_STYLE_IDS, type CaptionStyleId } from "@/engine/types";
import { CaptionSample } from "../art";
import { IconArrowRight, IconCheck } from "../icons";
import { ButtonLink, cx } from "../ui";
import { PhoneMock } from "./mock";

const WORDS = ["the", "best", "advice", "I", "ever", "got", "was", "just", "start"];

/**
 * Pick a caption font and watch it on the preview. Tiles and preview use the exact font files and numbers the
 * renderer burns into the export (public/fonts + engine/captionStyles.ts), so what you pick is what you get.
 */
export function CaptionStudio() {
  const [id, setId] = useState<CaptionStyleId>("bold");
  const s = CAPTION_STYLES[id];
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px] lg:gap-14">
      <div className="order-first mx-auto w-full max-w-[240px] sm:max-w-[280px] lg:sticky lg:top-28 lg:order-last lg:max-w-none">
        <PhoneMock key={id} scene="podcast" grade="vlog" caption={id} words={WORDS} />
        <div className="mt-5 text-center">
          <p className="font-display text-lg font-bold text-snow">{s.label}</p>
          <p className="text-sm text-fog">
            {s.family ?? "Serif"} · {s.blurb}
          </p>
          <ButtonLink href={`/login?next=${encodeURIComponent(`/app?caption=${id}`)}`} size="lg" className="mt-4 w-full">
            Use {s.label} <IconArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </div>

      <div role="radiogroup" aria-label="Caption style" className="no-scrollbar -mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
        {CAPTION_STYLE_IDS.map((sid) => {
          const st = CAPTION_STYLES[sid];
          const on = sid === id;
          return (
            <button
              key={sid}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setId(sid)}
              className={cx(
                "group w-[148px] shrink-0 snap-start rounded-2xl border p-1.5 text-left transition duration-150 sm:w-auto",
                on ? "border-volt bg-volt/[0.08]" : "border-edge bg-night-2 hover:-translate-y-0.5 hover:border-edge-2",
              )}
            >
              <div className="flex h-[84px] items-center justify-center rounded-xl bg-[radial-gradient(90%_90%_at_30%_15%,#323b29,#10130d)] px-2">
                <CaptionSample styleId={sid} words={["your", "clip"]} active={1} size={0.92} />
              </div>
              <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-2">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-semibold text-snow">{st.label}</p>
                  <p className="truncate text-[11.5px] text-faint">{st.family ?? "Serif"}</p>
                </div>
                <span className={cx("flex size-5 shrink-0 items-center justify-center rounded-full border transition", on ? "border-volt bg-volt text-ink" : "border-edge-2 text-transparent")}>
                  <IconCheck className="size-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
