"use client";
import { useState } from "react";
import { orderedPlans, type Plan, type PlanId } from "@/lib/plans";
import { IconCheck, IconX } from "../icons";
import { ButtonLink, cx } from "../ui";

type Currency = "usd" | "inr";

const price = (plan: Plan, currency: Currency, yearly: boolean) => {
  const v = yearly ? plan[currency].yearlyPerMonth : plan[currency].monthly;
  if (v === 0) return currency === "usd" ? "$0" : "₹0";
  return currency === "usd" ? `$${Number.isInteger(v) ? v : v.toFixed(2)}` : `₹${Math.round(v).toLocaleString("en-IN")}`;
};

/** What each plan includes — one row per capability, so missing ones show up crossed out. */
const ROWS: Array<[string, (p: Plan) => boolean]> = [
  ["Edit inside Volt: chat, timeline, fixes", (p) => p.appEditor],
  ["Edit from Claude, Codex, Cursor, ChatGPT", () => true],
  ["1080p export, no watermark", (p) => !p.watermark],
  ["All 12 caption fonts", () => true],
  ["Motion graphics & sound effects", () => true],
  ["Priority rendering", (p) => p.priority >= 3],
];

const TONE: Partial<Record<PlanId, { badge: string; card: string; badgeCls: string; check: string; box: string }>> = {
  creator: { badge: "Recommended", card: "border-volt/60 bg-[linear-gradient(180deg,rgb(190_206_22/0.09),var(--color-night-2)_42%)]", badgeCls: "bg-volt text-ink", check: "text-volt", box: "border-volt/30 bg-volt/[0.07]" },
  pro: { badge: "Most videos", card: "border-hot/45 bg-[linear-gradient(180deg,rgb(255_45_122/0.09),var(--color-night-2)_42%)]", badgeCls: "bg-hot text-white", check: "text-hot", box: "border-hot/25 bg-hot/[0.06]" },
};

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit rounded-xl border border-edge bg-night-2 p-1">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cx("rounded-lg px-4 py-1.5 text-[13px] font-semibold transition", value === v ? "bg-volt text-ink" : "text-fog hover:text-snow")}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function PricingTable() {
  const [yearly, setYearly] = useState(false);
  const [currency, setCurrency] = useState<Currency>("usd");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Toggle label="Billing period" value={yearly ? "y" : "m"} onChange={(v) => setYearly(v === "y")} options={[["m", "Monthly"], ["y", "Yearly · 2 months free"]]} />
        <Toggle label="Currency" value={currency} onChange={setCurrency} options={[["usd", "USD"], ["inr", "₹ INR"]]} />
      </div>
      <div className="mt-8 grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {orderedPlans().map((p) => {
          const tone = TONE[p.id];
          const paid = p.usd.monthly > 0;
          const href = paid ? `/login?next=${encodeURIComponent(`/app/billing?plan=${p.id}&interval=${yearly ? "year" : "month"}&currency=${currency}`)}` : "/login?next=/app";
          return (
            <div key={p.id} className={cx("relative flex flex-col rounded-[22px] border p-6", tone?.card ?? "border-edge bg-night-2")}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-snow">{p.name}</h3>
                {tone && <span className={cx("rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase italic", tone.badgeCls)}>{tone.badge}</span>}
                {p.id === "agent" && <span className="rounded-md border border-edge-2 px-1.5 py-0.5 text-[10px] font-bold uppercase text-fog">Your AI</span>}
              </div>
              <p className="mt-1 min-h-10 text-[13px] text-fog">{p.tagline}</p>
              <p className="mt-3 flex items-baseline gap-1">
                <span className="font-display text-4xl font-extrabold tracking-tight text-snow tabular-nums">{price(p, currency, yearly)}</span>
                {paid && <span className="text-sm text-fog">/month</span>}
              </p>
              <p className="h-4 text-xs text-faint">
                {!paid ? "No card needed" : yearly ? `Billed yearly · ${currency === "usd" ? `$${Math.round(p.usd.yearlyPerMonth * 12)}` : `₹${Math.round(p.inr.yearlyPerMonth * 12).toLocaleString("en-IN")}`}` : "Billed monthly · cancel anytime"}
              </p>
              <ButtonLink href={href} variant={p.id === "creator" ? "volt" : "outline-dark"} className="mt-5 w-full">
                {paid ? `Get ${p.name}` : "Start free"}
              </ButtonLink>
              <div className={cx("mt-5 rounded-xl border p-3.5", tone?.box ?? "border-edge bg-night-3")}>
                <p className="text-sm font-bold text-snow">
                  {p.videos} videos <span className="font-normal text-fog">{p.period === "lifetime" ? "to try" : "/ month"}</span>
                </p>
                <p className="mt-1 text-xs text-fog">
                  Up to <b className="text-snow/85">{p.maxFootageMinutes} min</b> of footage · <b className="text-snow/85">{p.maxVariations}</b> {p.maxVariations > 1 ? "takes" : "take"} at once
                </p>
                <p className="text-xs text-fog">
                  <b className="text-snow/85">{p.revisionsPerVideo}</b> free changes per video
                </p>
              </div>
              <ul className="mt-5 flex-1 space-y-2.5 text-[13px]">
                {ROWS.map(([label, ok]) =>
                  ok(p) ? (
                    <li key={label} className="flex items-start gap-2.5 text-snow/85">
                      <IconCheck className={cx("mt-0.5 size-4 shrink-0", tone?.check ?? "text-volt")} />
                      {label}
                    </li>
                  ) : (
                    <li key={label} className="flex items-start gap-2.5 text-faint line-through decoration-faint/50">
                      <IconX className="mt-0.5 size-3.5 shrink-0" />
                      {label}
                    </li>
                  ),
                )}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-xs leading-relaxed text-faint">
        Secure checkout by Whop — cards, Apple Pay and Google Pay. 1 video = 1 finished edit; failed edits never count. Cancel in one click and keep your plan until the period ends.
      </p>
    </div>
  );
}
