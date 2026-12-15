import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/art";
import { Kivo } from "@/components/brand/Kivo";
import { Stitched } from "@/components/brand/Stitch";
import { ReviewForm } from "@/components/app/ReviewForm";
import { requireSession } from "@/lib/page-auth";
import { hasFinishedVideo, myReview } from "@/lib/reviews";

export const metadata: Metadata = { title: "Leave a review", robots: { index: false } };

/** Shareable review link (kivoedit.com/review) for people who have made a video. */
export default async function ReviewPage() {
  const session = await requireSession("/review");
  const [can, mine] = await Promise.all([hasFinishedVideo(session.user.id), myReview(session.user.id)]);
  const first = (session.user.name || "").trim().split(/\s+/)[0] ?? "";
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-surface text-snow knit">
      <div className="px-6 py-6">
        <Logo dark />
      </div>
      <main className="flex flex-1 items-center justify-center px-5 pb-16 pt-16">
        <div className="relative w-full max-w-[520px] rounded-[28px] border border-edge bg-white p-7 pt-16 shadow-lift sm:p-9 sm:pt-16">
          <span aria-hidden className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-[62%]">
            <Kivo size={104} mood="cheer" eager nap={false} />
          </span>
          <h1 className="text-center font-display text-[clamp(30px,4vw,38px)] font-extrabold leading-tight tracking-[-0.04em]">
            How did KivoEdit <Stitched delay={500}>do?</Stitched>
          </h1>
          <p className="mt-2 text-center text-[15px] text-fog">{mine ? "You can update your review any time." : "Two minutes of your time helps other creators decide."}</p>
          <div className="mt-7">
            {can ? (
              <ReviewForm
                initialName={first}
                photo={session.user.image?.startsWith("https://") ? session.user.image : null}
                initial={mine ? { rating: mine.rating, body: mine.body, displayName: mine.displayName, role: mine.role, consent: mine.consent, avatarUrl: mine.avatarUrl } : null}
              />
            ) : (
              <div className="text-center">
                <p className="text-[15px] text-fog">Make your first video, then come back to tell us how it went.</p>
                <Link href="/app" className="btn btn-primary btn-md mt-6">
                  Make a video
                </Link>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
