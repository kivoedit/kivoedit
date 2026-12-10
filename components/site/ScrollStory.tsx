import { Fragment } from "react";
import { Kivo } from "../brand/Kivo";
import type { KivoCharacter, KivoMood } from "../brand/kivo-art";
import { StoryProgress } from "./StoryProgress";

/** The sentence, word by word; a mascot pops in after the words that are its job. */
const STORY: Array<string | [KivoCharacter, KivoMood]> = [
  "Drop", "in", "your", "raw", "clip.", "Kivo", "cuts", "the", "dead", "air,", ["snip", "snip"],
  "writes", "the", "captions,", ["cap", "cheer"], "adds", "the", "sound", ["beat", "listen"],
  "and", "the", "look,", ["hue", "paint"], "and", "hands", "you", "a", "video", "worth", "posting.", ["kivo", "cheer"],
];

/**
 * A tall section whose sentence lights up word by word while it's pinned on screen. Browsers with scroll-driven
 * animations do it in CSS alone (app/globals.css, .story); others get StoryProgress, one style write per frame while
 * scrolling here; the lite tier shows the whole sentence in a normal-height section.
 */
export function ScrollStory() {
  const n = STORY.length;
  return (
    <section aria-label="What Kivo does" className="story relative h-[210vh] px-5 [html[data-tier=lite]_&]:h-auto [html[data-tier=lite]_&]:py-24">
      <div className="sticky top-0 flex h-dvh items-center justify-center [html[data-tier=lite]_&]:static [html[data-tier=lite]_&]:h-auto">
        <p className="mx-auto max-w-[17em] text-center font-display text-[clamp(34px,6.2vw,76px)] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink">
          {STORY.map((w, i) => {
            const k = { ["--k" as string]: (i / n).toFixed(3) };
            return typeof w === "string" ? (
              <span key={i} className="story-w" style={k}>
                {w}{" "}
              </span>
            ) : (
              <Fragment key={i}>
                <span className="story-m" style={k}>
                  <Kivo character={w[0]} mood={w[1]} nap={false} tap={false} />
                </span>{" "}
              </Fragment>
            );
          })}
        </p>
      </div>
      <StoryProgress />
    </section>
  );
}
