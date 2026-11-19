"use client";
import Link from "next/link";
import { useState } from "react";
import { orderedPlans, PLANS, TRIAL, type Plan } from "@/lib/plans";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";

const money = (v: number) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;

/** Everything a plan includes, as plain lines (limits included, so nothing hides in small print). */
function perks(p: Plan): string[] {
  return [
    p.appEditor ? "Edit in EditMax: AI chat + timeline" : "Edit through your own AI (no in-app editor)",
    "Works with ChatGPT, Claude, Cursor & more",
    `Up to ${p.maxFootageMinutes} min of footage per video`,
    `${p.revisionsPerVideo} free changes per video`,
    p.watermark ? `${p.resolution} export with watermark` : `${p.resolution} export, no watermark`,
    "All 12 caption styles, music & motion graphics",
    ...(p.maxVariations > 1 ? [`${p.maxVariations} versions of a video at once`] : []),
    ...(p.priority >= 3 ? ["Priority rendering"] : []),
  ];
}

type Tone = "trial" | "featured" | "pro" | "plain";
/**
 * dropmax.io's pricing cards: white, rounded, the call to action at the top, then a tinted box with the headline
 * allowance, then the checklist. The trial is the one promo moment (pink, only here); the recommended plan is blue and
 * lifted; the rest stay quiet.
 */
const TONES: Record<Tone, { card: string; tag: string; box: string; check: string; cta: string }> = {
  trial: { card: "border-edge", tag: "bg-deep text-white", box: "bg-surface text-snow ring-edge", check: "text-snow", cta: "btn-white" },
  featured: { card: "border-snow shadow-lift xl:-translate-y-3", tag: "bg-deep text-white", box: "bg-surface text-snow ring-edge", check: "text-snow", cta: "btn-primary" },
  pro: { card: "border-edge", tag: "bg-night-4 text-snow", box: "bg-surface text-snow ring-edge", check: "text-snow", cta: "btn-white" },
  plain: { card: "border-edge", tag: "bg-night-4 text-snow", box: "bg-surface text-snow ring-edge", check: "text-snow", cta: "btn-white" },
};

function Card({
  tone,
  name,
  tag,
  tagline,
  price,
  per,
  note,
  cta,
  href,
  headline,
  sub,
  lines,
}: {
  tone: Tone;
  name: string;
  tag?: string;
  tagline: string;
  price: string;
  per: string;
  note: string;
  cta: string;
  href: string;
  headline: React.ReactNode;
  sub: string;
  lines: string[];
}) {
  const t = TONES[tone];
  return (
    <div data-reveal className={cx("relative flex flex-col rounded-[24px] border bg-white p-6 transition duration-300 hover:shadow-lift", t.card)}>
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-snow">{name}</h3>
        {tag && <span className={cx("rounded-full px-2.5 py-1 text-[11.5px] font-bold tracking-[0.02em]", t.tag)}>{tag}</span>}
      </div>
      <p className="mt-1.5 min-h-10 text-[14px] leading-snug text-fog">{tagline}</p>
      <p className="mt-4 flex items-baseline gap-1.5">
        <span className="text-[50px] font-semibold leading-none tracking-[-0.05em] tabular-nums text-snow">{price}</span>
        <span className="text-[15px] font-medium text-faint">{per}</span>
      </p>
      <p className="mt-2 min-h-4 text-[12.5px] text-faint">{note}</p>
      <Link href={href} className={cx("btn btn-md mt-5 w-full", t.cta)}>
        {cta} <IconArrowRight className="size-4" />
      </Link>
      <div className={cx("mt-5 rounded-[14px] px-4 py-3 ring-1", t.box)}>
        <p className="text-[15px] font-semibold tracking-[-0.01em]">{headline}</p>
        <p className="mt-0.5 text-[12.5px] text-fog">{sub}</p>
      </div>
      <ul className="mt-5 flex-1 space-y-2.5">
        {lines.map((x) => (
          <li key={x} className="flex items-start gap-2.5 text-[14px] leading-snug text-fog">
            <IconCheck className={cx("mt-px size-4 shrink-0", t.check)} />
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ref 02's segmented toggle: a quiet track, the active option in a white pill that slides across. */
function BillingSwitch({ yearly, onChange }: { yearly: boolean; onChange: (y: boolean) => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
      <div role="radiogroup" aria-label="Billing period" className="relative grid grid-cols-2 rounded-full bg-night-4 p-1">
        <span aria-hidden className={cx("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", yearly && "translate-x-full")} />
        {[
          [false, "Monthly"],
          [true, "Yearly"],
        ].map(([v, l]) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={yearly === v}
            onClick={() => onChange(v as boolean)}
            className={cx("relative z-10 h-10 w-28 rounded-full text-[14.5px] font-semibold transition-colors", yearly === v ? "text-snow" : "text-faint hover:text-snow")}
          >
            {l as string}
          </button>
        ))}
      </div>
      <span className="rounded-full bg-night-4 px-3 py-1.5 text-[13px] font-semibold text-snow">2 months free yearly</span>
    </div>
  );
}

/** $1 trial + the paid plans, one straight row. (The free starter videos come with every new account.) */
export function PricingTable({ compareLink = true }: { compareLink?: boolean }) {
  const [yearly, setYearly] = useState(false);
  const creator = PLANS[TRIAL.plan];
  const paid = orderedPlans().filter((p) => p.usd.monthly > 0);
  const checkout = (p: Plan) => `/login?next=${encodeURIComponent(`/app/billing?plan=${p.id}&interval=${yearly ? "year" : "month"}&currency=usd`)}`;
  return (
    <div>
      <BillingSwitch yearly={yearly} onChange={setYearly} />
      <div className="mt-14 grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          tone="trial"
          name="Trial"
          tag="Try everything"
          tagline={`Every ${creator.name} feature for ${TRIAL.days} days. One per person.`}
          price={`$${TRIAL.price}`}
          per={`/ ${TRIAL.days} days`}
          note={`Then $${creator.usd.monthly}/month · cancel before day ${TRIAL.days}`}
          cta={`Start my $${TRIAL.price} trial`}
          href={`/login?next=${encodeURIComponent("/app/billing?plan=trial")}`}
          headline={`${creator.videos} videos to make`}
          sub={`Everything in ${creator.name}, for ${TRIAL.days} days`}
          lines={perks(creator).slice(0, 5)}
        />
        {paid.map((p) => {
          const tone: Tone = p.id === "creator" ? "featured" : p.id === "pro" ? "pro" : "plain";
          const perMonth = yearly ? p.usd.yearlyPerMonth : p.usd.monthly;
          return (
            <Card
              key={p.id}
              tone={tone}
              name={p.name}
              tag={p.id === "creator" ? "Recommended" : p.id === "pro" ? "Most videos" : "For your AI"}
              tagline={p.tagline}
              price={money(perMonth)}
              per="/ month"
              note={yearly ? `${money(Math.round(p.usd.yearlyPerMonth * 12))} billed once a year` : "Billed monthly · cancel anytime"}
              cta={`Get ${p.name}`}
              href={checkout(p)}
              headline={`${p.videos} videos every month`}
              sub={p.appEditor ? "Edit in the app or through your AI" : "Your AI does the editing over MCP"}
              lines={perks(p)}
            />
          );
        })}
      </div>
      <ul className="mx-auto mt-12 flex max-w-4xl flex-wrap items-center justify-center gap-x-7 gap-y-3 text-[14px] font-medium text-fog">
        {["Secure checkout by Whop", "Cards, Apple Pay & Google Pay", "Cancel in one click", "Failed edits never count"].map((t) => (
          <li key={t} className="inline-flex items-center gap-2">
            <IconCheck className="size-4 text-snow" /> {t}
          </li>
        ))}
      </ul>
      {compareLink && (
        <p className="mt-5 text-center">
          <Link href="/pricing" className="text-[15px] font-medium text-snow underline decoration-edge-2 underline-offset-4 transition hover:decoration-snow">
            Compare every feature →
          </Link>
        </p>
      )}
    </div>
  );
}
