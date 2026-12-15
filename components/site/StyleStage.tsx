"use client";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Kivo } from "@/components/brand/Kivo";
import type { BuddyId } from "@/components/brand/buddy-art";
import { IconArrowRight } from "@/components/icons";
import { ShowcaseVideo } from "@/components/marketing/media";
import { cx } from "@/components/ui";

export interface StageLook {
  id: BuddyId;
  name: string;
  emoji: string;
  /** The style's name ("Headline"). */
  style: string;
  /** What the friend does ("puts one giant word behind you on every phrase"). */
  does: string;
  blurb: string;
  facts: Array<[string, string]>;
  clip: { src: string; poster: string } | null;
  href: string;
}

/**
 * Meet the styles: a roster of the knitted friends (a tab list: click, or arrow keys, Home and End) and a stage for
 * the one picked: its real KivoEdit edit playing in a phone, the friend hopping in beside it, what it does, and a
 * button that starts a video in that style. Only the picked style's clip loads.
 */
export function StyleStage({ looks }: { looks: StageLook[] }) {
  const [i, setI] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const look = looks[i]!;
  const next = looks[(i + 1) % looks.length]!;

  const pick = (n: number, focus = false) => {
    const k = (n + looks.length) % looks.length;
    setI(k);
    if (focus) tabs.current[k]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: looks.length - 1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    pick(keys[e.key]!, true);
  };

  return (
    <div className="look-card">
      <div role="tablist" aria-label="Styles and their friends" onKeyDown={onKey} className="sty-roster no-scrollbar">
        {looks.map((l, k) => (
          <button
            key={l.id}
            ref={(el) => {
              tabs.current[k] = el;
            }}
            type="button"
            role="tab"
            id={`style-tab-${l.id}`}
            aria-selected={k === i}
            aria-controls="style-panel"
            tabIndex={k === i ? 0 : -1}
            onClick={() => pick(k)}
            className="sty-tab"
          >
            <Kivo character={l.id} size={52} still tap={false} nap={false} />
            <span className="min-w-0 text-left">
              <span className="block truncate font-display text-[16px] font-bold leading-tight tracking-[-0.03em] text-snow">
                {l.name} <span aria-hidden>{l.emoji}</span>
              </span>
              <span className="block truncate text-[12.5px] text-faint">{l.style}</span>
            </span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="style-panel" aria-labelledby={`style-tab-${look.id}`} className="sty-panel knit">
        <div className="sty-phone-col">
          <div className="sty-phone">
            {look.clip ? <ShowcaseVideo key={look.id} clip={look.clip} /> : null}
            <span className="sty-phone-tag">
              <span aria-hidden className="sty-phone-dot" />
              Real KivoEdit export
            </span>
          </div>
          <div key={look.id} className="sty-friend kivo-enter">
            <Kivo character={look.id} size="clamp(92px, 11vw, 132px)" prop nap={false} label={`${look.name}, the ${look.style} friend`} />
          </div>
        </div>
        <div className="sty-info">
          <p className="site-chip w-fit">
            <span aria-hidden>{look.emoji}</span> The {look.style} look
          </p>
          <h3 key={`n-${look.id}`} className="anim-up-10 mt-4 font-display text-[clamp(40px,5vw,60px)] font-extrabold leading-none tracking-[-0.04em] text-snow">
            {look.name}
          </h3>
          <p className="mt-3 max-w-[30rem] text-[18px] leading-[1.5] text-snow">
            {look.name} {look.does}.
          </p>
          {look.blurb && <p className="mt-2 max-w-[30rem] text-[15.5px] leading-[1.6] text-fog">{look.blurb}.</p>}
          <dl className="sty-facts mt-6">
            {look.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-7 flex flex-col gap-3 xl:flex-row xl:items-center">
            <Link href={look.href} className="btn btn-primary btn-lg w-full xl:w-auto">
              Make a video in {look.style} <IconArrowRight className="size-4" />
            </Link>
            <button type="button" onClick={() => pick(i + 1)} className="btn btn-white btn-lg w-full xl:w-auto">
              Meet {next.name} <span aria-hidden>{next.emoji}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
