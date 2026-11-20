import Link from "next/link";
import type { CSSProperties } from "react";
import { liveStats, MINUTES_SAVED_PER_VIDEO } from "@/lib/stats";
import { publicReviews, type PublicReview } from "@/lib/reviews";
import { IconArrowRight } from "../icons";
import { glossy, H2 } from "./Landing";
import { CountUp } from "./LandingClient";
import { ReviewAvatar } from "./ReviewAvatar";
import { TrustedBy } from "./TrustedBy";

/**
 * Reviews, in clippfy.pro's card rows (two rows drifting in opposite directions). It shows ONLY real reviews: written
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

/** "3 days ago" for a real review's date (shown under the name, next to where it came from). */
function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return "";
  if (days < 1) return "today";
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 60) return `${Math.floor(days / 7)} week${days < 14 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** The reviewer's own photo when they chose to share it; their initials otherwise (or if the photo stops loading). */
function Avatar({ r }: { r: PublicReview }) {
  const ring = "size-11 shrink-0 rounded-full ring-[3px] ring-white shadow-[0_4px_12px_-4px_rgb(12_12_12/0.35)]";
  const letters = (
    <span aria-hidden className={`${ring} flex items-center justify-center bg-[linear-gradient(145deg,#f3f4f6,#e3e6ea)] text-[14px] font-semibold text-snow`}>
      {initials(r.displayName)}
    </span>
  );
  return r.avatarUrl ? (
    <ReviewAvatar src={r.avatarUrl} className={`${ring} object-cover`}>
      {letters}
    </ReviewAvatar>
  ) : (
    letters
  );
}

function Card({ r, demo, hidden }: { r: PublicReview; demo: boolean; hidden?: boolean }) {
  return (
    <figure aria-hidden={hidden} className="m-0 flex w-[300px] shrink-0 flex-col gap-3 rounded-[22px] border border-edge bg-white px-6 py-[22px] shadow-[0_12px_28px_-18px_rgb(12_12_12/0.28)] sm:w-[360px]">
      <div className="flex items-center justify-between">
        <span className="text-[21px] leading-none tracking-[2px] text-snow" role="img" aria-label={`${r.rating} out of 5 stars`}>
          {"★".repeat(r.rating)}
          <span className="text-edge-2">{"★".repeat(5 - r.rating)}</span>
        </span>
        <svg viewBox="0 0 56 40" aria-hidden className="h-6 w-8 shrink-0 text-night-5">
          <path fill="currentColor" d="M0 40V25.6C0 12 7.4 3.3 21.6 0l2.2 5.4C16.4 8 12.5 12.6 11.9 19.6H22V40Zm32 0V25.6C32 12 39.4 3.3 53.6 0l2.2 5.4C48.4 8 44.5 12.6 43.9 19.6H54V40Z" />
        </svg>
      </div>
      <blockquote className="m-0 flex-1 text-[15px] leading-[1.6] text-fog">“{r.body}”</blockquote>
      <figcaption className="flex items-center gap-3 pt-1">
        <Avatar r={r} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[15.5px] font-semibold text-snow">{r.displayName}</b>
          {demo ? (
            <span className="text-[13px] text-faint">Sample · not a real review</span>
          ) : (
            <span className="inline-flex max-w-full items-center gap-1.5 truncate text-[13.5px] text-faint">
              <svg viewBox="0 0 24 24" aria-hidden className="size-[17px] shrink-0 text-snow">
                <path fill="currentColor" d="m12 1.8 2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 22.2l-2.6-1.9-3.2.1-1-3-2.6-1.9 1-3-1-3L5.2 6.6l1-3 3.2.1Z" />
                <path d="m8 12.2 2.7 2.7L16.2 9.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {r.source === "app" ? (r.role ? `Verified creator · ${r.role}` : "Verified creator") : `via ${r.source}${r.role ? ` · ${r.role}` : ""}`}
            </span>
          )}
          {!demo && (
            <span className="mt-0.5 block text-[12px] text-faint">
              {ago(r.createdAt)}
              {r.sourceUrl && (
                <>
                  {" · "}
                  <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-edge-2 underline-offset-2 hover:text-snow">
                    View original
                  </a>
                </>
              )}
            </span>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

/** One drifting row. The set repeats until a half is wider than any screen, so the loop never shows a gap. */
function Row({ items, demo, reverse }: { items: PublicReview[]; demo: boolean; reverse?: boolean }) {
  const cardW = 376; // card + gap
  const setW = items.length * cardW;
  const copies = Math.max(1, Math.ceil(2600 / setW));
  const half = Array.from({ length: copies }, () => items).flat();
  const pxPerSec = reverse ? 30 : 34;
  return (
    <div className="overflow-hidden py-2">
      <div className="marquee flex w-max gap-4 pr-4" style={{ "--marquee-speed": `${Math.round((setW * copies) / pxPerSec)}s`, animationDirection: reverse ? "reverse" : undefined } as CSSProperties}>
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
          From people who made their videos with EditMax.
          {avg !== null && (
            <>
              {" "}
              <b className="font-semibold text-snow">★ {avg.toFixed(1)}</b> average from {real.length} reviews.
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
        <div data-reveal className="mt-12 space-y-2 [mask-image:linear-gradient(90deg,transparent,#000_7%,#000_93%,transparent)]">
          <Row items={top} demo={demo} />
          {bottom.length > 0 && <Row items={bottom} demo={demo} reverse />}
        </div>
      )}
      <div data-reveal className="mt-12 flex justify-center px-5">
        <Link href={`/login?next=${encodeURIComponent("/app")}`} className={`${glossy} btn-lg`}>
          Try it for free <IconArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
