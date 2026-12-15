import Link from "next/link";
import type { CSSProperties } from "react";
import { liveStats, MINUTES_SAVED_PER_VIDEO } from "@/lib/stats";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { publicReviews, type PublicReview } from "@/lib/reviews";
import { IconArrowRight } from "../icons";
import { glossy, H2 } from "./Landing";
import { CountUp } from "./LandingClient";
import { ReviewAvatar } from "./ReviewAvatar";
import { TrustedBy } from "./TrustedBy";

/**
 * Reviews, built from the founder's review-wall source (two rows of cards drifting in opposite directions, never
 * pausing, edge-faded; the same card, check badge, quote mark and gold stars). The source's invented reviewers, stock
 * portraits and earnings are not used. It shows ONLY real reviews: written
 * in the app by people who made a video (and agreed to share it, with their own Google photo if they chose), or real
 * reviews an admin received elsewhere and vouched for (photo only with the person's permission). Development shows
 * clearly marked sample cards so the layout can be judged; production shows nothing until real reviews exist.
 * No invented people, photos, earnings or numbers.
 */
const SAMPLES: Array<[string, number, string]> = [
  ["Travel creator", 5, "Dropped fourteen clips from a trip and had a captioned reel with music in about two minutes. Changing the hook by typing it is the best part."],
  ["Fitness coach", 5, "Cuts land right on the beat and the captions hit every word. I only nudge the first shot on the timeline, then post."],
  ["Podcast host", 4, "Talking clips used to take me an hour of cutting pauses. Now the ums are gone before my coffee is ready."],
  ["Food creator", 5, "The boxed captions look exactly like the preview. Numbers count up when I say them, which my viewers love."],
  ["Agency editor", 5, "We connected it to Claude and now we just ask for the edit in chat. It picks the style and sends the link back."],
  ["Vlogger", 5, "I asked for a shorter version with a bigger hook and had version two in under a minute."],
  ["Student creator", 4, "The one-dollar trial sold me. Made five videos on the first day and kept the Creator plan."],
  ["Coach", 5, "My clients send raw clips, I send back finished reels the same hour. Feels like having an editor on call."],
];
const DEMO: PublicReview[] = SAMPLES.map(([role, rating, body], i) => ({ id: `s${i}`, rating, body, displayName: role, role: null, source: "Sample", sourceUrl: null, avatarUrl: null, createdAt: "" }));

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** The source card's 44px photo with its 2px white edge. */
const RING = "pointer-events-none size-11 shrink-0 select-none rounded-full border-2 border-white shadow-[0_4px_12px_-4px_rgb(15_23_42/0.16)]";

/** The reviewer's own photo when they chose to share it; their initials otherwise (or if the photo stops loading). */
function Avatar({ r }: { r: PublicReview }) {
  const letters = (
    <span aria-hidden className={`${RING} flex items-center justify-center bg-[linear-gradient(145deg,#f3f4f6,#e3e6ea)] text-[14px] font-semibold text-snow`}>
      {initials(r.displayName)}
    </span>
  );
  return r.avatarUrl ? (
    <ReviewAvatar src={r.avatarUrl} className={`${RING} object-cover`}>
      {letters}
    </ReviewAvatar>
  ) : (
    letters
  );
}

/**
 * The line under the name, with the source's round check. Reviews written in the app say "Verified creator" (only
 * people who exported a video can write one); reviews an admin imported name where they came from, linked to the
 * original post when there is one.
 */
function Badge({ r }: { r: PublicReview }) {
  const role = r.role ? ` · ${r.role}` : "";
  return (
    <small className="inline-flex max-w-full items-center gap-[5px] text-[14px] text-faint">
      <svg viewBox="0 0 24 24" aria-hidden className="size-[17px] shrink-0 text-snow">
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="truncate">
        {r.source === "app" ? (
          `Verified creator${role}`
        ) : r.sourceUrl ? (
          <>
            <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-edge-2 underline-offset-2 hover:text-snow">
              via {r.source}
            </a>
            {role}
          </>
        ) : (
          `via ${r.source}${role}`
        )}
      </span>
    </small>
  );
}

/** The source's review card: stars and a quote mark, the words, then photo, name and badge. Copies are inert. */
function Card({ r, demo, hidden }: { r: PublicReview; demo: boolean; hidden?: boolean }) {
  return (
    <figure
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      className="m-0 flex w-[360px] shrink-0 flex-col gap-2.5 rounded-[22px] border border-[rgb(15_23_42/0.08)] bg-white px-6 py-[22px] shadow-[0_12px_28px_-18px_rgb(15_23_42/0.18)]"
    >
      <div className="flex items-center justify-between">
        <span className="text-[24px] leading-[1.55] tracking-[2px] text-star" role="img" aria-label={`${r.rating} out of 5 stars`}>
          {"★".repeat(r.rating)}
          <span className="text-edge-2">{"★".repeat(5 - r.rating)}</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden className="size-[30px] shrink-0 text-[rgb(15_23_42/0.1)]">
          <path fill="currentColor" d="M4 18v-4.6C4 9 6.6 6 10.6 5l.8 1.6C9.1 7.6 7.9 9.3 7.7 11H10.4v7zm10 0v-4.6C14 9 16.6 6 20.6 5l.8 1.6c-2.3 1-3.5 2.7-3.7 4.4h2.7v7z" />
        </svg>
      </div>
      <blockquote className="m-0 flex-1 text-[15px] leading-[1.5] text-fog">“{r.body}”</blockquote>
      <figcaption className="flex items-center gap-2.5">
        <Avatar r={r} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[15.5px] font-semibold text-snow">{r.displayName}</b>
          {demo ? <small className="text-[14px] text-faint">Sample · not a real review</small> : <Badge r={r} />}
        </div>
      </figcaption>
    </figure>
  );
}

/**
 * One drifting row, worked out like the source: the set repeats until half the track covers the widest screen (4K
 * here) plus one set, the track slides by half, and the duration comes from the width so the speed stays 38 px/s
 * (34 px/s for the reversed row). Rows keep moving under the pointer, and each fades in and out at its edges.
 */
function Row({ items, demo, reverse, className }: { items: PublicReview[]; demo: boolean; reverse?: boolean; className?: string }) {
  const setW = items.length * 376; // 360px card + 16px gap
  const copies = Math.max(1, Math.min(30, Math.ceil((3840 + setW) / setW)));
  const half = Array.from({ length: copies }, () => items).flat();
  const pxPerSec = reverse ? 34 : 38;
  return (
    <div className={`flex overflow-hidden py-2.5 [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)] ${className ?? ""}`}>
      <div className="review-roll flex w-max items-stretch gap-4 pr-4" style={{ "--roll-speed": `${Math.round((setW * copies) / pxPerSec)}s`, animationDirection: reverse ? "reverse" : undefined } as CSSProperties}>
        {[...half, ...half].map((r, k) => (
          <Card key={k} r={r} demo={demo} hidden={k >= items.length} />
        ))}
      </div>
    </div>
  );
}

/** Live numbers from the database, only when there's real volume (development always shows them). */
async function Numbers() {
  const s = await liveStats();
  if (!s || (!s.show && process.env.NODE_ENV === "production")) return null;
  const items: Array<[number, string]> = [
    [s.videos, s.videos === 1 ? "video made" : "videos made"],
    [s.hoursSaved, s.hoursSaved === 1 ? "hour of editing saved" : "hours of editing saved"],
    [s.creators, s.creators === 1 ? "creator" : "creators"],
  ];
  return (
    <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2" title={`Live from our database · hours saved = videos × ${MINUTES_SAVED_PER_VIDEO} min of hand editing`}>
      {items.map(([v, l]) => (
        <li key={l} className="flex items-baseline gap-1.5 text-[15px] text-fog">
          <b className="text-[20px] font-semibold tracking-[-0.02em] text-snow">
            <CountUp value={v} />
          </b>
          {l}
        </li>
      ))}
    </ul>
  );
}

export async function ReviewWall() {
  const real = await publicReviews(40);
  const demo = real.length === 0 && process.env.NODE_ENV !== "production";
  if (!real.length && !demo) return null;
  const list = real.length ? real : DEMO;
  // An average only means something with enough reviews behind it.
  const avg = real.length >= 10 ? real.reduce((s, r) => s + r.rating, 0) / real.length : null;
  const top = list.length >= 6 ? list.slice(0, Math.ceil(list.length / 2)) : list;
  const bottom = list.length >= 6 ? list.slice(Math.ceil(list.length / 2)) : [];

  return (
    <section id="reviews" aria-labelledby="reviews-h" className="scroll-mt-28 py-24 sm:py-28">
      <div data-reveal className="mx-auto max-w-2xl px-5 text-center">
        <H2 id="reviews-h">
          What creators <span className="accent">say</span>
        </H2>
        <p className="mx-auto mt-4 max-w-lg text-[17px] leading-[1.55] text-fog">
          From people who made their videos with KivoEdit.
          {avg !== null && (
            <>
              {" "}
              <b className="font-semibold text-snow">
                <span className="text-star">★</span> {avg.toFixed(1)}
              </b>{" "}
              average from {real.length} reviews.
            </>
          )}
        </p>
        <TrustedBy className="mt-6 justify-center" />
        <Numbers />
      </div>
      {list.length < 4 ? (
        // A few reviews sit still: looping one or two cards would just repeat the same words.
        <div data-reveal className="mt-12 flex flex-wrap justify-center gap-4 px-5">
          {list.map((r) => (
            <Card key={r.id} r={r} demo={demo} />
          ))}
        </div>
      ) : (
        <div data-reveal className="mt-12">
          <Row items={top} demo={demo} />
          {bottom.length > 0 && <Row items={bottom} demo={demo} reverse className="mt-1.5" />}
        </div>
      )}
      <div data-reveal className="mt-12 flex justify-center px-5">
        <Link href={TRIAL_HREF} className={`if-out ${glossy} btn-lg`}>
          {TRIAL_CTA} <IconArrowRight className="size-4" />
        </Link>
        <Link href="/app" className={`if-in ${glossy} btn-lg`}>
          Open KivoEdit <IconArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
