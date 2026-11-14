"use client";
import { useState } from "react";
import { PLANS, type Plan } from "@/lib/plans";
import { IconCheck } from "../icons";
import { ButtonLink, cx } from "../ui";
import { Seg } from "../ui-client";

const price = (plan: Plan, currency: "usd" | "inr", yearly: boolean) => {
  const v = yearly ? plan[currency].yearlyPerMonth : plan[currency].monthly;
  if (v === 0) return currency === "usd" ? "$0" : "₹0";
  return currency === "usd" ? `$${Number.isInteger(v) ? v : v.toFixed(2)}` : `₹${Math.round(v).toLocaleString("en-IN")}`;
};

export function PricingTable() {
  const [yearly, setYearly] = useState(false);
  const [currency, setCurrency] = useState<"usd" | "inr">("usd");
  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Seg value={yearly ? "y" : "m"} onChange={(v) => setYearly(v === "y")} options={[{ value: "m", label: "Monthly" }, { value: "y", label: "Yearly · 2 months free" }]} />
        <Seg value={currency} onChange={setCurrency} options={[{ value: "usd", label: "USD" }, { value: "inr", label: "INR ₹" }]} />
      </div>
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {Object.values(PLANS).map((p) => {
          const featured = p.id === "creator";
          return (
            <div key={p.id} className={cx("relative rounded-[30px]", featured && "glow-border lg:-translate-y-3")}>
              <div className={cx("flex h-full flex-col rounded-[30px] p-8", featured ? "bg-[#0f110b] shadow-[0_40px_100px_-40px_rgb(190_206_22/0.35)]" : "border border-white/[0.08] bg-white/[0.02]")}>
                {featured && <span className="absolute -top-3 left-8 rounded-full bg-volt px-3 py-1 text-xs font-semibold text-ink">Most popular</span>}
                <p className="text-lg font-semibold text-snow">{p.name}</p>
                <p className="mt-1 text-sm text-fog">{p.tagline}</p>
                <p className="mt-8 flex items-baseline gap-1.5">
                  <span className="text-6xl font-semibold tracking-tight text-snow">{price(p, currency, yearly)}</span>
                  {p.usd.monthly > 0 && <span className="text-fog">/ month</span>}
                </p>
                <p className="mt-2 h-5 text-xs text-fog">
                  {p.usd.monthly === 0
                    ? "No card needed"
                    : yearly
                      ? `Billed yearly · ${currency === "usd" ? `$${Math.round(p.usd.yearlyPerMonth * 12)}` : `₹${Math.round(p.inr.yearlyPerMonth * 12).toLocaleString("en-IN")}`}`
                      : "Billed monthly · cancel anytime"}
                </p>
                <ul className="mt-8 flex-1 space-y-3 text-[15px] text-snow/85">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-3">
                      <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" />
                      {f}
                    </li>
                  ))}
                </ul>
                <ButtonLink
                  href={p.id === "free" ? "/login?next=/app" : `/login?next=${encodeURIComponent(`/app/billing?plan=${p.id}&interval=${yearly ? "year" : "month"}&currency=${currency}`)}`}
                  variant={featured ? "volt" : "outline-dark"}
                  size="lg"
                  className="mt-10 w-full"
                >
                  {p.id === "free" ? "Start free" : `Get ${p.name}`}
                </ButtonLink>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-8 text-center text-xs text-fog">Secure checkout by Whop · cards, Apple Pay and Google Pay · cancel anytime in one click</p>
    </div>
  );
}
