"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Me } from "@/lib/client-api";
import { PLAN_ORDER, PLAN_RANK, PLANS, TRIAL, trialTerms, yearlySavingsPct, type PlanId } from "@/lib/plans";
import { Kivo } from "../brand/Kivo";
import { IconCheck, IconX } from "../icons";
import { Spinner, cx } from "../ui";
import { useDialog } from "./useDialog";

/**
 * The upgrade dialog. Anything in the app can open it with openPaywall(); it shows the plans that would unlock what
 * the user just tried, and goes straight to Whop checkout. Plans only change after Whop's signed webhook confirms.
 */
export type PaywallReason = "quota" | "plan" | "limit" | "app_editor" | "watermark" | "upgrade";
const EVENT = "kivo:paywall";

export function openPaywall(detail: { reason: PaywallReason; message?: string }) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

/** API error codes that mean "a better plan would allow this". */
export const isPaywallError = (e: unknown): e is ApiError => e instanceof ApiError && ["quota", "plan", "limit", "app_editor"].includes(e.code ?? "");

const COPY: Record<PaywallReason, { title: string; body: string }> = {
  quota: { title: "You're out of videos", body: "Pick a plan to keep editing. Your projects and versions stay right where they are." },
  plan: { title: "That needs a bigger plan", body: "Upgrade to unlock more takes, longer footage and more changes per video." },
  limit: { title: "That's over your plan's limit", body: "Paid plans take more clips and longer footage per video." },
  app_editor: { title: "Edit right here in KivoEdit", body: "Your Agent plan edits through your AI. Creator and Pro add the full KivoEdit editor: chat, timeline and quick fixes." },
  watermark: { title: "Export without the watermark", body: "Paid plans export in 1080p with no watermark — including videos you've already made, on their next change." },
  upgrade: { title: "Upgrade KivoEdit", body: "More videos, 1080p without a watermark, and more changes per video." },
};

/** For an account with no plan: there's no free plan, so making videos starts with the trial or a plan. */
const START = {
  title: `Start making videos for $${TRIAL.price}`,
  body: "Try everything with the trial, or pick a plan. Anything you've already made stays right where it is.",
};

const HIGHLIGHTS: Record<Exclude<PlanId, "free">, string[]> = {
  agent: ["Edit from Claude, Codex, Cursor, ChatGPT", "1080p, no watermark", "No in-app editor"],
  creator: ["Full KivoEdit editor + your AI", "1080p, no watermark", "3 takes at once"],
  pro: ["Everything in Creator", "Up to 30 min footage", "Priority rendering"],
};

export function PaywallHost() {
  const [state, setState] = useState<{ reason: PaywallReason; message?: string } | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [yearly, setYearly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setState(null), []);
  useDialog(Boolean(state), Boolean(me), dialog, close);

  useEffect(() => {
    const on = (e: Event) => {
      setState((e as CustomEvent<{ reason: PaywallReason; message?: string }>).detail);
      setError(null);
      setBusy(null);
      api<Me>("/api/me")
        .then(setMe)
        .catch(() => {});
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  if (!state) return null;
  const current = (me?.plan.id ?? "free") as PlanId;
  // No plan (there's no free one): whatever was tried, the dialog is about getting started.
  const noPlan = Boolean(me) && current === "free" && !me?.founder;
  const inApp = state.reason === "app_editor" || state.reason === "watermark";
  const targets = PLAN_ORDER.filter((id): id is Exclude<PlanId, "free"> => id !== "free" && PLAN_RANK[id] > PLAN_RANK[current] && !(inApp && id === "agent"));
  const yearlyAvailable = me?.billing.yearly ?? false;
  const copy = noPlan ? START : COPY[state.reason];

  const checkout = async (plan: Exclude<PlanId, "free"> | "trial") => {
    setError(null);
    setBusy(plan);
    try {
      const r = await api<{ url: string }>("/api/billing/checkout", { body: { plan, interval: yearly && yearlyAvailable ? "year" : "month", currency: "usd" } });
      window.location.href = r.url;
    } catch (e) {
      setBusy(null);
      setError(e instanceof ApiError && e.code === "billing_disabled" ? "Payments are being set up — try again soon, or see Plan & billing." : e instanceof Error ? e.message : "Couldn't open checkout.");
    }
  };

  const devSwitch = async (plan: PlanId) => {
    setBusy(plan);
    try {
      await api("/api/billing/dev-plan", { body: { plan } });
      window.location.reload();
    } catch {
      setBusy(null);
    }
  };

  return (
    <div className="ke-fade fixed inset-0 z-[90] flex items-end justify-center bg-[rgb(21_26_58/0.32)] p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="paywall-title"
        aria-describedby="paywall-body"
        tabIndex={-1}
        className="sheet-up relative isolate max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_40px_120px_-40px_rgb(21_26_58/0.5)] outline-none sm:rounded-[28px] sm:p-8 sm:[animation-name:ke-pop]"
      >
        <button type="button" onClick={close} aria-label="Close" className="ke-icon-btn ke-hit absolute right-4 top-4 size-10 rounded-full">
          <IconX className="size-4" />
        </button>
        <div className="flex items-start gap-4 pr-10">
          <Kivo mood={noPlan ? "wave" : "cheer"} size={64} nap={false} className="hidden shrink-0 sm:inline-block" />
          <div className="min-w-0">
            <span className="ke-pill ke-pill-blue h-6 px-2.5 text-[11.5px]">{noPlan ? "Get started" : "Upgrade"}</span>
            <h2 id="paywall-title" className="ke-title mt-2.5 text-[26px] sm:text-[30px]">
              {copy.title}
            </h2>
            <p id="paywall-body" className="mt-2 max-w-xl text-[15px] leading-relaxed text-fog">
              {state.message && state.reason !== "app_editor" && !noPlan ? `${state.message} ` : ""}
              {copy.body}
            </p>
          </div>
        </div>

        {me?.billing.trial.available && current === "free" && (
          <div className="knit mt-6 flex flex-col gap-4 rounded-[22px] border border-[var(--ke-line)] bg-[var(--ke-wash)] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-[19px] font-bold tracking-[-0.03em] text-snow">Try everything for ${me.billing.trial.price}</p>
              <p className="mt-1 text-[13.5px] leading-snug text-fog">{trialTerms()}</p>
              <p className="mt-2 text-[12.5px] font-semibold text-snow">
                Today ${TRIAL.price} · {TRIAL.videos} video in {TRIAL.days} days · then ${PLANS[TRIAL.plan].usd.monthly}/month
              </p>
            </div>
            <button
              type="button"
              data-primary="true"
              onClick={() => void checkout("trial")}
              disabled={busy !== null}
              className="btn-glow inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-[14px] bg-volt px-5 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              {busy === "trial" ? (
                <>
                  <Spinner className="size-4" /> Opening…
                </>
              ) : (
                `Start my $${me.billing.trial.price} trial`
              )}
            </button>
          </div>
        )}

        {yearlyAvailable && (
          <div role="radiogroup" aria-label="Billing period" className="mt-6 flex w-fit rounded-full border border-edge bg-surface p-1">
            {[
              [false, "Monthly"],
              [true, `Yearly · save up to ${yearlySavingsPct()}%`],
            ].map(([v, l]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={yearly === v}
                onClick={() => setYearly(v as boolean)}
                className={cx("h-9 rounded-full px-4 text-[13px] font-semibold transition", yearly === v ? "bg-white text-snow shadow-[0_1px_3px_rgb(21_26_58/0.14),0_0_0_1px_rgb(21_26_58/0.06)]" : "text-faint hover:text-snow")}
              >
                {l as string}
              </button>
            ))}
          </div>
        )}

        {!me ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading plans">
            {[0, 1].map((i) => (
              <div key={i} className="ke-skel h-64 rounded-[22px]" />
            ))}
          </div>
        ) : targets.length ? (
          <div className={cx("mt-6 grid gap-3", targets.length > 2 ? "sm:grid-cols-3" : targets.length === 2 ? "sm:grid-cols-2" : "")}>
            {targets.map((id) => {
              const p = PLANS[id];
              const featured = id === "creator" || (targets.length === 1 && id === "pro");
              const usd = yearly && yearlyAvailable ? p.usd.yearlyPerMonth : p.usd.monthly;
              return (
                <div
                  key={id}
                  className={cx(
                    "flex flex-col rounded-[22px] border bg-white p-5",
                    featured ? "border-volt shadow-[0_0_0_3px_rgb(52_97_209/0.12),0_24px_48px_-30px_rgb(21_26_58/0.4)]" : "border-edge",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-[19px] font-bold tracking-[-0.03em] text-snow">{p.name}</p>
                    {featured && <span className="ke-pill ke-pill-ink h-6 px-2.5 text-[11px]">Best value</span>}
                  </div>
                  <p className="mt-3 flex items-baseline gap-1">
                    <span className="font-display text-[36px] font-bold leading-none tracking-[-0.03em] text-snow tabular-nums">${Number.isInteger(usd) ? usd : usd.toFixed(2)}</span>
                    <span className="text-sm text-fog">/month</span>
                  </p>
                  <p className="mt-1 text-[12.5px] text-faint">{p.videos} videos a month</p>
                  <ul className="mt-4 flex-1 space-y-2.5 border-t border-edge pt-4 text-[13.5px] text-snow/85">
                    {HIGHLIGHTS[id].map((h) => (
                      <li key={h} className={cx("flex items-start gap-2.5", h.startsWith("No ") && "text-faint")}>
                        {h.startsWith("No ") ? (
                          <span aria-hidden className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-surface">
                            <IconX className="size-3" />
                          </span>
                        ) : (
                          <span aria-hidden className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--ke-wash-2)] text-volt">
                            <IconCheck className="size-3" strokeWidth={2.6} />
                          </span>
                        )}
                        {h}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    data-primary={featured && !(me?.billing.trial.available && current === "free") ? "true" : undefined}
                    onClick={() => (me && !me.billing.enabled && me.devPlanSwitch ? devSwitch(id) : checkout(id))}
                    disabled={busy !== null}
                    className={cx(
                      "mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-[14px] text-[14.5px] font-semibold transition active:scale-[0.98] disabled:opacity-50",
                      featured ? "btn-glow bg-volt text-white" : "border border-edge-2 bg-white text-snow hover:bg-surface",
                    )}
                  >
                    {busy === id && <Spinner className="size-4" />}
                    {me && !me.billing.enabled && me.devPlanSwitch ? `Switch to ${p.name} (dev)` : `Get ${p.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-6 rounded-[18px] border border-edge bg-surface p-4 text-[14px] text-snow/85">You&apos;re on our biggest plan. Need more? Email support and we&apos;ll set you up.</p>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-[14px] bg-danger/10 px-3.5 py-2.5 text-[14px] text-[#b91c1c]">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-edge pt-4 text-[12.5px] text-faint">
          <span>Secure checkout by Whop · cancel anytime in one click</span>
          <Link href="/app/billing" onClick={close} className="inline-flex min-h-10 items-center font-semibold text-volt underline decoration-[var(--ke-line)] underline-offset-4 hover:decoration-volt">
            Compare all plans
          </Link>
        </div>
      </div>
    </div>
  );
}
