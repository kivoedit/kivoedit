import Link from "next/link";
import type { Offer } from "@/lib/offer";
import { PLANS, TRIAL, trialTerms, type PlanId } from "@/lib/plans";
import { Kivo } from "../brand/Kivo";
import { TrialSteps } from "../brand/TrialSteps";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";
import { SectionHead } from "./SectionHead";

const PAID: PlanId[] = ["agent", "creator", "pro"];
const billing = (q: string) => `/login?next=${encodeURIComponent(`/app/billing?plan=${q}`)}`;

/** Checkout on: the $1 trial first, then the three monthly plans, every limit spelled out (lib/plans.ts). */
export function PricingPlans() {
  return (
    <>
      <div className="relative mx-auto mt-12 max-w-[900px] overflow-hidden rounded-[32px] bg-ink px-6 py-10 text-white sm:px-10">
        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <Kivo character="auto" mood="cheer" size={110} nap={false} />
          <div className="flex-1">
            <p className="tag tag-blue">${TRIAL.price} trial</p>
            <p className="mt-3 font-display text-[clamp(30px,4vw,44px)] font-extrabold leading-tight tracking-[-0.03em]">
              {PLANS[TRIAL.plan].name} for {TRIAL.days} days, just ${TRIAL.price}
            </p>
            <p className="mt-2 text-[15px] text-white/70">{trialTerms()}</p>
          </div>
          <Link href={billing("trial")} className="pill pill-white pill-lg shrink-0">
            Start my ${TRIAL.price} trial <IconArrowRight className="size-4" />
          </Link>
        </div>
        <TrialSteps tone="dark" className="mt-8" />
      </div>
      <ul className="mx-auto mt-6 grid max-w-[1080px] gap-4 md:grid-cols-3">
        {PAID.map((id) => {
          const p = PLANS[id];
          const lead = id === TRIAL.plan;
          return (
            <li key={id} className={cx("flex flex-col rounded-[28px] bg-white p-6 shadow-[inset_0_0_0_1px_var(--color-edge)]", lead && "shadow-[inset_0_0_0_2px_var(--color-volt)]")}>
              <div className="flex items-center justify-between">
                <p className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink">{p.name}</p>
                {p.appEditor && id === "creator" && <span className="tag tag-soft">Full editor</span>}
              </div>
              <p className="mt-1 text-[14px] text-faint">{p.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-[44px] font-black tracking-[-0.04em] text-ink">${p.usd.monthly}</span>
                <span className="text-[14px] text-faint">/ month</span>
              </p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[14.5px] leading-snug text-fog">
                    <IconCheck className="mt-0.5 size-4 shrink-0 text-ink" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link href={billing(id)} className={cx("pill pill-md mt-6 w-full", lead ? "pill-ink" : "pill-white")}>
                Choose {p.name}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-center text-[13.5px] text-faint">
        Or start with {PLANS.free.videos} free videos, no card needed. Failed edits never count. Cancel in one click.
      </p>
    </>
  );
}

/** Checkout off: what's true today, with nothing to buy. */
export function PricingBeta({ inviteOnly }: { inviteOnly: boolean }) {
  return (
    <div className="crew-band relative isolate mx-auto mt-12 max-w-[860px] overflow-hidden rounded-[32px] px-6 pb-0 pt-10 text-center text-white shadow-[0_40px_80px_-40px_rgb(16_21_58/0.7)] sm:px-12 sm:pt-12">
      <div aria-hidden className="stitched-stars -z-10 opacity-70" />
      <p className="tag tag-blue">{inviteOnly ? "Invite-only beta" : "Free beta"}</p>
      <p className="mx-auto mt-4 max-w-[16em] font-display text-[clamp(30px,4.4vw,48px)] font-extrabold leading-[1.05] tracking-[-0.035em]">
        {inviteOnly ? "KivoEdit is open to invited creators" : `${PLANS.free.videos} free videos when you sign up`}
      </p>
      <p className="mx-auto mt-4 max-w-[34rem] text-[16px] leading-relaxed text-white/70">
        {inviteOnly
          ? "We're testing with a small group first. There's nothing to pay during the beta, and paid plans come after it."
          : "No card needed. There's nothing to pay during the beta, and paid plans come after it."}
      </p>
      {!inviteOnly && (
        <ul className="mx-auto mt-6 flex max-w-[36rem] flex-wrap justify-center gap-2 text-[13.5px] font-semibold">
          {["🎨 Every style", "💬 AI chat changes", "✂️ Full timeline editor", "🌍 Captions in 8 languages"].map((t) => (
            <li key={t} className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">
              {t}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-7 flex justify-center gap-2.5">
        <Link href={inviteOnly ? "/login" : "/app"} className="if-out pill pill-white pill-lg">
          {inviteOnly ? "I have an invite" : "Try it free"} <IconArrowRight className="size-4" />
        </Link>
        <Link href="/app" className="if-in pill pill-white pill-lg">
          Open KivoEdit <IconArrowRight className="size-4" />
        </Link>
      </div>
      <div className="mt-8 flex items-end justify-center gap-1" aria-hidden>
        <Kivo character="cap" mood="cheer" size={78} nap={false} />
        <Kivo character="kivo" mood="wave" size={112} nap={false} />
        <Kivo character="beat" mood="listen" size={78} nap={false} />
      </div>
    </div>
  );
}

/** Pricing follows the server's settings (lib/offer.ts): plans only once someone can actually pay. */
export function SitePricing({ offer }: { offer: Offer }) {
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="rise-in scroll-mt-24 px-5 py-20 sm:py-28">
      <SectionHead
        id="pricing-h"
        eyebrow="⭐ Pricing"
        title={offer.checkout ? "Simple plans that count videos" : "Free while we're in beta"}
        sub={offer.checkout ? "Every plan counts finished videos. Failed edits never count, and you can cancel in one click." : undefined}
      />
      {offer.checkout ? <PricingPlans /> : <PricingBeta inviteOnly={offer.inviteOnly} />}
    </section>
  );
}
