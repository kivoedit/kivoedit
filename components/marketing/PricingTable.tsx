"use client";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { orderedPlans, yearlySavingsPct, type Plan, type PlanId } from "@/lib/plans";
import { Kivo } from "../brand/Kivo";
import type { KivoMood } from "../brand/kivo-art";
import { IconArrowRight, IconCheck } from "../icons";
import { cx } from "../ui";

const money = (v: number) => `$${Number.isInteger(v) ? v : v.toFixed(2)}`;

/** Everything a plan includes, as plain lines (limits included, so nothing hides in small print). */
function perks(p: Plan): string[] {
  if (p.id === "agent")
    return [
      "Starter plan",
      "Creator tools unlock on Creator and Pro",
      "Caption AI, AI Scriptwriter, Title Generator & Viral Check on Creator+",
      "No separate tool prices when you upgrade",
      "Cancel any time",
    ];
  if (p.id === "pro")
    return [
      "Caption AI included",
      "AI Scriptwriter included",
      "Title Generator included",
      "Viral Check included",
      "1,000 generations/month, shared across tools",
      "Tone matched to your topic",
      "Copy anything in one click",
      "Priority support",
      "Cancel any time",
    ];
  return [
    "Caption AI included",
    "AI Scriptwriter included",
    "Title Generator included",
    "Viral Check included",
    "300 generations/month, shared across tools",
    "Tone matched to your topic",
    "Copy anything in one click",
    "New tools added step by step",
    "Cancel any time",
  ];
}

/**
 * Who stands on each card: Kivo, doing what the plan is about. Agent: listening, because your own AI gives the
 * directions. Creator (recommended): Kivo at ease with his star, every tool included. Pro: the biggest generation pool.
 * Only Creator's Kivo breathes; the other two hold still, so the row has one focal point.
 */
const HOST: Partial<Record<PlanId, { mood: KivoMood; prop?: boolean; still?: boolean; tag: string }>> = {
  agent: { mood: "listen", still: true, tag: "For your AI" },
  creator: { mood: "idle", prop: true, tag: "Recommended" },
  pro: { mood: "render", still: true, tag: "Most generations" },
};

function Card({
  plan,
  featured,
  price,
  was,
  note,
  href,
  index,
}: {
  plan: Plan;
  featured: boolean;
  price: string;
  was: string | null;
  note: string;
  href: string;
  index: number;
}) {
  const host = HOST[plan.id];
  return (
    <div data-reveal className={cx("plan-card", featured && "plan-card-featured")} style={{ ["--d" as string]: `${index * 90}ms` }}>
      {host && (
        <span aria-hidden className="plan-host">
          <Kivo size={68} mood={host.mood} prop={host.prop} still={host.still} nap={false} tap={false} />
        </span>
      )}
      <div className="flex min-h-7 items-center gap-2 pr-16">
        <h3 className="font-display text-[24px] font-bold leading-none tracking-[-0.03em] text-snow">{plan.name}</h3>
        {host && <span className={cx("rounded-full px-2.5 py-1 text-[11.5px] font-bold tracking-[0.01em]", featured ? "bg-volt-deep text-white" : "bg-night-4 text-snow")}>{host.tag}</span>}
      </div>
      <p className="mt-2 min-h-10 pr-12 text-[14px] leading-snug text-fog">{plan.tagline}</p>
      <p className="mt-5 flex items-baseline gap-2">
        {/* Keyed by the price, so switching Monthly / Yearly slides the new number in. */}
        <span key={price} className="anim-up-10 font-display text-[54px] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-snow">
          {price}
        </span>
        <span className="flex flex-col text-[14px] font-medium leading-tight text-faint">
          {was && (
            <s key={was} className="anim-up-10 text-[13px] decoration-faint/70">
              <span className="sr-only">was </span>
              {was}
            </s>
          )}
          <span>/ month</span>
        </span>
      </p>
      <p className="mt-2 min-h-4 text-[12.5px] text-faint">{note}</p>
      <Link href={href} className={cx("btn btn-md mt-5 w-full", featured ? "btn-primary" : "btn-white")}>
        Get {plan.name} <IconArrowRight className="size-4" />
      </Link>
      <div className="plan-allowance mt-5">
        <p className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.01em] text-snow">
          <FilmIcon />
          {plan.id === "agent" ? "Tools unlock on Creator" : plan.id === "pro" ? "1,000 generations every month" : "300 generations every month"}
        </p>
        <p className="mt-1 text-[12.5px] leading-snug text-fog">{plan.id === "agent" ? "Starter plan — upgrade for every creator tool" : "Shared across Caption AI, Scriptwriter, Title Generator and Viral Check"}</p>
      </div>
      <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.06em] text-faint">What&apos;s included</p>
      <ul className="mt-3 flex-1 space-y-2.5">
        {perks(plan).map((x) => (
          <li key={x} className="flex items-start gap-2.5 text-[14px] leading-snug text-fog">
            <span aria-hidden className={cx("plan-tick", featured && "plan-tick-featured")}>
              <IconCheck className="size-3" />
            </span>
            {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilmIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-[18px] shrink-0 text-volt" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <path d="M8 4.5v15M16 4.5v15M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5" />
    </svg>
  );
}

/**
 * The billing switch: a quiet track, the chosen option in a white pill that slides across. A radio group, so the
 * arrow keys move between Monthly and Yearly and only the chosen option is in the tab order.
 */
function BillingSwitch({ yearly, onChange }: { yearly: boolean; onChange: (y: boolean) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const save = yearlySavingsPct();
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = !yearly;
    onChange(next);
    refs.current[next ? 1 : 0]?.focus();
  };
  const options: Array<[boolean, ReactNode]> = [
    [false, "Monthly"],
    [true, "Yearly"],
  ];
  return (
    <div className="flex flex-col items-center gap-3">
      <div role="radiogroup" aria-label="Billing period" onKeyDown={onKey} className="relative grid grid-cols-2 rounded-full bg-night-4 p-1 ring-1 ring-edge">
        <span aria-hidden className={cx("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]", yearly && "translate-x-full")} />
        {options.map(([v, l], i) => (
          <button
            key={String(v)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={yearly === v}
            tabIndex={yearly === v ? 0 : -1}
            onClick={() => onChange(v)}
            className={cx("relative z-10 inline-flex h-11 w-[8.5rem] items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold transition-colors", yearly === v ? "text-snow" : "text-faint hover:text-snow")}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="plan-save">Save up to {save}% with yearly billing</p>
    </div>
  );
}

const LockIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </svg>
);
const CardIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
    <path d="M3 10h18M7 15h4" />
  </svg>
);
const UndoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);
const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.5 19 6v5.5c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6l7-2.5Z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </svg>
);

/** The promises under the plans, each with its own small mark. */
export const TRUST: Array<[ReactNode, string]> = [
  [<LockIcon key="l" />, "Secure checkout by Whop"],
  [<CardIcon key="c" />, "Cards, Apple Pay & Google Pay"],
  [<UndoIcon key="u" />, "Cancel in one click"],
  [<ShieldIcon key="s" />, "No separate tool prices"],
];

export function TrustRow({ className }: { className?: string }) {
  return (
    <ul className={cx("mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 sm:gap-2.5", className)}>
      {TRUST.map(([icon, t]) => (
        <li key={t} className="plan-trust">
          <span className="text-volt">{icon}</span>
          {t}
        </li>
      ))}
    </ul>
  );
}

/** The monthly plans, one straight row. The $1 trial is its own card above them (TrialCard); there is no free plan. */
export function PricingTable({ compareLink = true }: { compareLink?: boolean }) {
  const [yearly, setYearly] = useState(false);
  const paid = orderedPlans().filter((p) => p.usd.monthly > 0);
  const checkout = (p: Plan) => `/login?next=${encodeURIComponent(`/app/billing?plan=${p.id}&interval=${yearly ? "year" : "month"}&currency=usd`)}`;
  return (
    <div id="plans">
      <BillingSwitch yearly={yearly} onChange={setYearly} />
      <div className="mx-auto mt-14 grid max-w-[1100px] items-stretch gap-x-4 gap-y-12 md:grid-cols-3">
        {paid.map((p, i) => {
          const perMonth = yearly ? p.usd.yearlyPerMonth : p.usd.monthly;
          const discounted = yearly && p.usd.yearlyPerMonth < p.usd.monthly;
          return (
            <Card
              key={p.id}
              plan={p}
              index={i}
              featured={p.id === "creator"}
              price={money(perMonth)}
              was={discounted ? money(p.usd.monthly) : null}
              note={yearly ? `${money(Math.round(p.usd.yearlyPerMonth * 12))} billed once a year` : "Billed monthly · cancel anytime"}
              href={checkout(p)}
            />
          );
        })}
      </div>
      <TrustRow className="mt-12" />
      {compareLink && (
        <p className="mt-6 text-center">
          <Link href="/pricing#compare" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-snow underline decoration-edge-2 underline-offset-4 transition hover:decoration-volt">
            Compare every feature <IconArrowRight className="size-4" />
          </Link>
        </p>
      )}
    </div>
  );
}
