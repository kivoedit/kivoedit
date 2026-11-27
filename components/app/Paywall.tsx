"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, type Me } from "@/lib/client-api";
import { PLAN_ORDER, PLAN_RANK, PLANS, trialTerms, yearlySavingsPct, type PlanId } from "@/lib/plans";
import { IconCheck, IconX } from "../icons";
import { Spinner, cx } from "../ui";

/**
 * The upgrade dialog. Anything in the app can open it with openPaywall(); it shows the plans that would unlock what
 * the user just tried, and goes straight to Whop checkout. Plans only change after Whop's signed webhook confirms.
 */
export type PaywallReason = "quota" | "plan" | "limit" | "app_editor" | "watermark" | "upgrade";
const EVENT = "volt:paywall";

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

const HIGHLIGHTS: Record<Exclude<PlanId, "free">, string[]> = {
  agent: ["Edit from Claude, Codex, Cursor, ChatGPT", "1080p, no watermark", "No in-app editor"],
  creator: ["Full KivoEdit editor + your AI", "1080p, no watermark", "3 takes at once"],
  pro: ["Everything in Creator", "Up to 30 min footage", "Priority rendering"],
};

const focusables = (root: HTMLElement | null) => (root ? [...root.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input, [tabindex]:not([tabindex='-1'])")] : []);

/** Keeps Tab inside the dialog, closes on Escape, restores focus and scroll when it closes. */
function useDialog(open: boolean, ready: boolean, root: React.RefObject<HTMLDivElement | null>, close: () => void) {
  // Runs first (declaration order): remembers what had focus before the dialog takes it, so closing returns there.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const items = () => focusables(root.current);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const list = items();
      if (!list.length) return;
      const first = list[0]!;
      const last = list[list.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [open, root, close]);

  // Move focus in as soon as it opens, then to the primary action once the plans have loaded.
  useEffect(() => {
    if (!open) return;
    const list = focusables(root.current);
    const target = ready ? (list.find((el) => el.dataset.primary === "true") ?? list.find((el) => el.getAttribute("aria-label") !== "Close")) : null;
    (target ?? root.current)?.focus();
  }, [open, ready, root]);
}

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
  const inApp = state.reason === "app_editor" || state.reason === "watermark";
  const targets = PLAN_ORDER.filter((id): id is Exclude<PlanId, "free"> => id !== "free" && PLAN_RANK[id] > PLAN_RANK[current] && !(inApp && id === "agent"));
  const yearlyAvailable = me?.billing.yearly ?? false;
  const copy = COPY[state.reason];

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
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-white/60 p-0 backdrop-blur-md sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="paywall-title" aria-describedby="paywall-body" tabIndex={-1} className="relative isolate max-h-[92dvh] w-full max-w-3xl animate-[pop_.25s_ease-out_both] overflow-y-auto rounded-t-[24px] border border-edge-2 bg-night-2 p-6 shadow-[0_40px_120px_-40px_rgb(12_12_12/0.35)] outline-none sm:rounded-[24px] sm:p-8">
        <div aria-hidden className="beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 opacity-80" />
        <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-xl text-fog transition hover:bg-black/[0.04] hover:text-snow">
          <IconX className="size-4" />
        </button>
        <span className="inline-flex rounded-md bg-deep px-1.5 py-0.5 text-[10px] font-black uppercase italic tracking-wide text-white">Upgrade</span>
        <h2 id="paywall-title" className="mt-3 pr-10 text-2xl font-medium tracking-[-0.03em] text-snow sm:text-[28px]">
          {copy.title}
        </h2>
        <p id="paywall-body" className="mt-2 max-w-xl text-[15px] text-fog">
          {state.message && state.reason !== "app_editor" ? `${state.message} ` : ""}
          {copy.body}
        </p>

        {me?.billing.trial.available && current === "free" && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-edge bg-volt-soft p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[16px] font-semibold text-snow">Try everything for ${me.billing.trial.price}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-fog">{trialTerms()}</p>
            </div>
            <button
              type="button"
              onClick={() => void checkout("trial")}
              disabled={busy !== null}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-volt px-4 text-[14px] font-semibold text-white transition hover:bg-volt-bright disabled:opacity-60"
            >
              {busy === "trial" ? "Opening…" : `Start my $${me.billing.trial.price} trial`}
            </button>
          </div>
        )}

        {yearlyAvailable && (
          <div role="radiogroup" aria-label="Billing period" className="mt-5 flex w-fit rounded-xl border border-edge bg-night p-1">
            {[
              [false, "Monthly"],
              [true, `Yearly · save up to ${yearlySavingsPct()}%`],
            ].map(([v, l]) => (
              <button key={String(v)} type="button" role="radio" aria-checked={yearly === v} onClick={() => setYearly(v as boolean)} className={cx("rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition", yearly === v ? "bg-white text-snow shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)]" : "text-fog hover:text-snow")}>
                {l as string}
              </button>
            ))}
          </div>
        )}

        {!me ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading plans">
            {[0, 1].map((i) => (
              <div key={i} className="h-60 animate-pulse rounded-2xl border border-edge bg-night-3" />
            ))}
          </div>
        ) : targets.length ? (
          <div className={cx("mt-6 grid gap-3", targets.length > 2 ? "sm:grid-cols-3" : targets.length === 2 ? "sm:grid-cols-2" : "")}>
            {targets.map((id) => {
              const p = PLANS[id];
              const featured = id === "creator" || (targets.length === 1 && id === "pro");
              const usd = yearly && yearlyAvailable ? p.usd.yearlyPerMonth : p.usd.monthly;
              return (
                <div key={id} className={cx("flex flex-col rounded-2xl border p-5", featured ? "border-snow bg-white shadow-lift" : "border-edge bg-night-3")}>
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-extrabold tracking-[-0.02em] text-snow">{p.name}</p>
                    {featured && <span className="rounded-md bg-deep px-1.5 py-0.5 text-[10px] font-black uppercase italic text-white">Best value</span>}
                  </div>
                  <p className="mt-2 flex items-baseline gap-1">
                    <span className="text-[32px] font-semibold tracking-[-0.03em] text-snow tabular-nums">${Number.isInteger(usd) ? usd : usd.toFixed(2)}</span>
                    <span className="text-sm text-fog">/month</span>
                  </p>
                  <p className="text-xs text-faint">{p.videos} videos a month</p>
                  <ul className="mt-4 flex-1 space-y-2 text-[13px] text-snow/85">
                    {HIGHLIGHTS[id].map((h) => (
                      <li key={h} className={cx("flex items-start gap-2", h.startsWith("No ") && "text-faint")}>
                        {h.startsWith("No ") ? <IconX className="mt-0.5 size-3.5 shrink-0" /> : <IconCheck className="mt-0.5 size-4 shrink-0 text-snow" />}
                        {h}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    data-primary={featured ? "true" : undefined}
                    onClick={() => (me && !me.billing.enabled && me.devPlanSwitch ? devSwitch(id) : checkout(id))}
                    disabled={busy !== null}
                    className={cx(
                      "mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold transition disabled:opacity-50",
                      featured ? "bg-volt text-white btn-glow hover:bg-volt-bright" : "border border-edge-2 bg-night text-snow hover:border-fog/60",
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
          <p className="mt-6 rounded-2xl border border-edge bg-night-3 p-4 text-sm text-snow/85">You&apos;re on our biggest plan. Need more? Email support and we&apos;ll set you up.</p>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-danger/15 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-faint">
          <span>Secure checkout by Whop · cancel anytime in one click</span>
          <Link href="/app/billing" onClick={close} className="font-semibold text-snow/80 underline decoration-edge-2 underline-offset-4 hover:text-snow">
            Compare all plans
          </Link>
        </div>
      </div>
    </div>
  );
}
