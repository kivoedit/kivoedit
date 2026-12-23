import type { Metadata } from "next";
import Link from "next/link";
import { Kivo } from "@/components/brand/Kivo";
import { CaptionAiTool } from "@/components/caption-ai/CaptionAiTool";
import { IconArrowRight, IconCaptions, IconCheck } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { getSession } from "@/lib/api";
import { captionAiAccess } from "@/lib/caption-ai";
import { PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * /caption-ai — Caption AI, a standalone KivoEdit tool (not part of the AI video editor).
 * Type a topic; get captions, title/topic ideas and hashtags whose tone is matched to that topic.
 * Included with Creator and Pro (Whop entitlement, lib/caption-ai.ts) and for admin/testing access;
 * everyone else sees the paywall below. This page reads the session, so it is dynamic — it must NOT move
 * under app/(marketing), whose layout is ISR-cached and may not read the request.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Caption AI",
  description: "Type a topic and KivoEdit writes ready-to-post captions, title ideas and hashtags — tone matched to your topic. Included with Creator and Pro.",
};

const INCLUDED = [
  "8 ready-to-post captions per topic, each a different angle",
  "6 title & topic ideas for this post and the next ones",
  "12 hashtags picked for the topic, not generic spam tags",
  "Tone matched to your topic automatically — no style to pick",
];

export default async function CaptionAiPage() {
  const session = await getSession();
  const access = session ? await captionAiAccess(session.user.id, session.user.email) : null;

  return (
    <div className="relative text-snow">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <section className="relative overflow-hidden px-4 pb-20 pt-10 sm:pt-16">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(720px_360px_at_50%_-80px,rgb(52_97_209/0.14),transparent_70%)]" />
          <div className="mx-auto max-w-[1180px] text-center">
            <div className="flex justify-center">
              <Kivo character="cap" size={84} eager label="Cap, KivoEdit's captions character" />
            </div>
            <p className="eyebrow mt-4 inline-flex items-center gap-2 rounded-full border border-edge bg-white px-3.5 py-2 text-volt-deep shadow-[0_1px_2px_rgb(21_26_58/0.05)]">
              <IconCaptions className="size-4" /> Caption AI · a separate KivoEdit tool
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(38px,6vw,64px)] font-bold leading-[1.02] tracking-[-0.035em]">
              Type a topic.
              <br />
              Get captions that <span className="text-volt">fit it.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-fog">
              Caption AI reads your topic first — funny, serious, emotional, educational — and writes in that tone. Eight captions, title ideas and
              hashtags, ready to copy and post. Included with Creator and Pro.
            </p>
          </div>

          <div className="mt-10">
            {access?.allowed ? (
              <CaptionAiTool admin={access.admin} remaining={access.remaining} />
            ) : (
              <div className="card mx-auto w-full max-w-[880px] px-6 py-8 sm:px-10">
                <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
                  <div>
                    <h2 className="font-display text-[28px] font-bold tracking-[-0.02em]">
                      {session ? "Caption AI is included with Creator and Pro" : "Sign in, then Caption AI is included with Creator and Pro"}
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-fog">
                      No separate Caption AI price — it is included with Creator and Pro. Creator ${PLANS.creator.usd.monthly}
                      /month, Pro ${PLANS.pro.usd.monthly}/month, or start with the ${TRIAL.price} trial ({TRIAL.days} days of {PLANS[TRIAL.plan].name}).
                    </p>
                    <ul className="mt-5 space-y-2.5">
                      {INCLUDED.map((line) => (
                        <li key={line} className="flex gap-2.5 text-[14.5px] text-fog">
                          <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" /> {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="panel px-6 py-6 text-center">
                    {session ? (
                      <>
                        <Link href="/app/billing" className="btn btn-primary btn-lg w-full">
                          See plans &amp; billing <IconArrowRight className="size-4" />
                        </Link>
                        <Link href="/pricing" className="btn btn-white btn-md mt-3 w-full">
                          Compare plans
                        </Link>
                        <p className="mt-4 text-[13px] leading-relaxed text-faint">
                          Already paid and still seeing this? Your plan may still be syncing — give it a minute, then refresh.
                        </p>
                      </>
                    ) : (
                      <>
                        <Link href={TRIAL_HREF} className="btn btn-primary btn-lg w-full">
                          {TRIAL_CTA} <IconArrowRight className="size-4" />
                        </Link>
                        <Link href="/login?next=%2Fcaption-ai" className="btn btn-white btn-md mt-3 w-full">
                          Sign in
                        </Link>
                        <p className="mt-4 text-[13px] leading-relaxed text-faint">
                          ${TRIAL.price} for {TRIAL.days} days, then ${PLANS[TRIAL.plan].usd.monthly}/month unless you cancel. Checkout by Whop.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
