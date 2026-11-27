import type { CSSProperties } from "react";
import { publicReviews } from "@/lib/reviews";
import { ReviewAvatar } from "./ReviewAvatar";

const letters = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/**
 * clippfy.pro's "Trusted by" row (stacked faces, a line of stars), from real data only: the faces of real reviewers
 * who shared their photo (at least three) and the average rating once there are ten real reviews. Until then the live
 * site doesn't show it; development shows a clearly marked preview so the layout can be judged.
 */
export async function TrustedBy({ className, style }: { className?: string; style?: CSSProperties }) {
  const reviews = await publicReviews(40);
  const faces = reviews.filter((r) => r.avatarUrl).slice(0, 5);
  const avg = reviews.length >= 10 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  const preview = process.env.NODE_ENV !== "production" && faces.length < 3 && avg === null;
  if (!preview && faces.length < 3 && avg === null) return null;
  const people = preview ? ["Travel creator", "Fitness coach", "Podcast host", "Food creator", "Vlogger"] : faces.map((r) => r.displayName);
  return (
    <div className={`flex flex-col items-center gap-2.5 sm:flex-row sm:gap-3.5 ${className ?? ""}`} style={style}>
      <div className="flex items-center">
        {people.map((name, i) => {
          const face = preview ? null : faces[i]?.avatarUrl;
          const ring = "size-10 shrink-0 rounded-full ring-[3px] ring-white shadow-[0_4px_12px_-4px_rgb(12_12_12/0.35)]";
          const initials = (
            <span aria-hidden className={`${ring} flex items-center justify-center bg-[linear-gradient(145deg,#f3f4f6,#e3e6ea)] text-[13px] font-semibold text-snow`}>
              {letters(name)}
            </span>
          );
          return (
            <span key={`${name}-${i}`} className={i ? "-ml-3" : undefined} title={name} style={{ zIndex: people.length - i }}>
              {face ? (
                <ReviewAvatar src={face} className={`${ring} object-cover`}>
                  {initials}
                </ReviewAvatar>
              ) : (
                initials
              )}
            </span>
          );
        })}
      </div>
      <div className="text-center sm:text-left">
        <p className="text-[14.5px] font-semibold text-snow">{preview ? "Trusted by creators" : `Trusted by ${reviews.length} creators who reviewed KivoEdit`}</p>
        <p className="text-[13px] text-faint">
          {avg !== null ? (
            <>
              <span className="tracking-[1px] text-star">★★★★★</span> {avg.toFixed(1)}/5 from {reviews.length} verified reviews
            </>
          ) : preview ? (
            "Preview: real reviewer photos appear here once they share them"
          ) : (
            "Real reviews from people who made videos with KivoEdit"
          )}
        </p>
      </div>
    </div>
  );
}
