import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/art";
import { ReviewForm } from "@/components/app/ReviewForm";
import { requireSession } from "@/lib/page-auth";
import { hasFinishedVideo, myReview } from "@/lib/reviews";

export const metadata: Metadata = { title: "Leave a review", robots: { index: false } };

/** Shareable review link (editmax.video/review) for people who have made a video. */
export default async function ReviewPage() {
  const session = await requireSession("/review");
  const [can, mine] = await Promise.all([hasFinishedVideo(session.user.id), myReview(session.user.id)]);
  const first = (session.user.name || "").trim().split(/\s+/)[0] ?? "";
  return (
    <div className="rails relative isolate flex min-h-dvh flex-col overflow-hidden text-snow">
      <div aria-hidden className="beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px]" />
      <div className="px-6 py-6">
        <Logo dark />
      </div>
      <div className="flex flex-1 items-center justify-center px-5 pb-16">
        <div className="w-full max-w-[520px] rounded-[28px] border border-edge bg-white p-7 shadow-lift sm:p-9">
          <h1 className="text-center text-[34px] font-medium leading-tight tracking-[-0.035em]">How did EditMax <span className="accent">do?</span></h1>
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
      </div>
    </div>
  );
}
