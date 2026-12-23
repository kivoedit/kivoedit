"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Me } from "@/lib/client-api";
import { PLAN_RANK, PLANS, orderedPlans, trialTerms, yearlySavingsPct, type Plan, type PlanId } from "@/lib/plans";
import { Kivo } from "../brand/Kivo";
import { TrialSteps } from "../brand/TrialSteps";
import { IconCheck } from "../icons";
import { Button, PageHeader, Progress, Spinner, cx } from "../ui";
import { Seg } from "../ui-client";
import { DeleteAccount } from "./DeleteAccount";

type Interval = "month" | "year";
type Currency = "usd" | "inr";

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : null);

function price(p: Plan, interval: Interval, currency: Currency) {
  const v = interval === "year" ? p[currency].yearlyPerMonth : p[currency].monthly;
  if (!v) return currency === "usd" ? "$0" : "₹0";
  return currency === "usd" ? `$${Number.isInteger(v) ? v : v.toFixed(2)}` : `₹${Math.round(v).toLocaleString("en-IN")}`;
}

/** Whop membership statuses. */
const STATUS: Record<string, { label: string; cls: string }> = {
  active: { label: "Active", cls: "ke-pill-blue" },
  trialing: { label: "Trial", cls: "ke-pill-blue" },
  canceling: { label: "Ends soon", cls: "ke-pill-quiet" },
  past_due: { label: "Payment retrying", cls: "ke-pill-danger" },
  unresolved: { label: "Payment failed", cls: "ke-pill-danger" },
  canceled: { label: "Cancelled", cls: "ke-pill-quiet" },
  completed: { label: "Ended", cls: "ke-pill-quiet" },
  expired: { label: "Expired", cls: "ke-pill-quiet" },
  drafted: { label: "Pending", cls: "ke-pill-quiet" },
};
const LIVE = ["active", "trialing", "past_due", "canceling"];
const RANK: Record<string, number> = PLAN_RANK;
const planName = (id: string) => PLANS[id as PlanId]?.name ?? id;

export function Billing({ initial }: { initial: { checkout?: string; plan?: string; interval?: string; currency?: string } }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [interval, setInterval_] = useState<Interval>(initial.interval === "year" ? "year" : "month");
  // Prices are shown and charged in US dollars only.
  const currency: Currency = "usd";
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: "ok" | "info" | "wait"; text: string } | null>(
    initial.checkout === "success" ? { kind: "wait", text: "Payment received — activating your plan…" } : initial.checkout === "cancelled" ? { kind: "info", text: "Checkout cancelled. You weren't charged." } : null,
  );
  const autoStarted = useRef(false);

  const load = useCallback(async () => {
    const m = await api<Me>("/api/me");
    setMe(m);
    return m;
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // After checkout, wait for the webhook to upgrade the plan (usually a few seconds).
  useEffect(() => {
    if (initial.checkout !== "success") return;
    let tries = 0;
    const t = setInterval(async () => {
      tries++;
      const m = await load().catch(() => null);
      if (m && m.plan.id !== "free") {
        setBanner({ kind: "ok", text: `You're on ${m.plan.name} — thanks! ${m.plan.videos} videos are ready to use.` });
        router.refresh();
        clearInterval(t);
      } else if (tries > 20) {
        setBanner({ kind: "info", text: "Your payment is processing. Your plan will update automatically — refresh in a minute." });
        clearInterval(t);
      }
    }, 2000);
    return () => clearInterval(t);
  }, [initial.checkout, load, router]);

  const checkout = useCallback(
    async (plan: Exclude<PlanId, "free"> | "trial") => {
      setError(null);
      setBusy(plan);
      try {
        const r = await api<{ url: string }>("/api/billing/checkout", { body: { plan, interval, currency } });
        window.location.href = r.url;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't start checkout.");
        setBusy(null);
      }
    },
    [interval, currency],
  );

  // Coming from the pricing page or the $1 offer: go straight to checkout once.
  useEffect(() => {
    if (!me || autoStarted.current || !initial.plan || initial.checkout) return;
    if (initial.plan === "trial") {
      autoStarted.current = true;
      if (me.billing.trial.available) void checkout("trial");
      else if (!me.billing.enabled) setBanner({ kind: "info", text: "Payments are being set up — the $1 trial will be available here soon." });
      else if (me.plan.id !== "free" || me.subscription) setBanner({ kind: "info", text: "The $1 trial is for new members — you can pick any plan below." });
      else setBanner({ kind: "info", text: "The $1 trial isn't available right now — you can pick any plan below." });
      return;
    }
    if ((initial.plan === "agent" || initial.plan === "creator" || initial.plan === "pro") && me.billing.enabled && me.plan.id !== initial.plan) {
      autoStarted.current = true;
      void checkout(initial.plan);
    }
  }, [me, initial.plan, initial.checkout, checkout]);

  const portal = async () => {
    setError(null);
    setBusy("portal");
    try {
      const r = await api<{ url: string }>("/api/billing/portal", { method: "POST", body: {} });
      window.location.href = r.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open billing.");
      setBusy(null);
    }
  };

  const setCancel = async (cancel: boolean) => {
    if (cancel && !window.confirm("Cancel your plan? You keep it until the end of the period you've paid for. After that your videos stay here to watch and download, and making new ones needs a plan again.")) return;
    setError(null);
    setBusy(cancel ? "cancel" : "resume");
    try {
      await api("/api/billing/cancel", { body: { resume: !cancel } });
      await load();
      setBanner({ kind: "ok", text: cancel ? "Your plan won't renew. You keep everything until the period ends." : "Welcome back — your plan will keep renewing." });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update your plan.");
    } finally {
      setBusy(null);
    }
  };

  const devSwitch = async (plan: PlanId) => {
    setBusy(plan);
    try {
      await api("/api/billing/dev-plan", { body: { plan } });
      await load();
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  if (!me) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8" aria-busy="true" aria-label="Loading your plan">
        <div className="ke-skel h-10 w-64 rounded-2xl" />
        <div className="ke-skel mt-8 h-52 rounded-[24px]" />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ke-skel h-80 rounded-[24px]" />
          ))}
        </div>
      </div>
    );
  }

  const sub = me.subscription;
  const st = sub ? (STATUS[sub.status] ?? STATUS.drafted!) : null;
  const live = Boolean(sub && LIVE.includes(sub.status));
  const resets = me.usage.period === "month" ? fmtDate(sub?.interval === "month" ? me.usage.renewsAt : null) ?? "the 1st of next month" : null;
  /** On the $1 trial: held to its own videos until the plan's first paid month (lib/usage.ts). */
  const trial = me.usage.trial;
  /** No plan (there's no free one): nothing to make until the trial or a plan starts (lib/plans.ts). */
  const noPlan = me.plan.id === "free" && !me.founder;
  const planTitle = me.founder ? `Founder access (${me.plan.name})` : me.beta ? `Beta access (${me.plan.name})` : trial ? `${me.plan.name} trial` : me.plan.name;
  const meters = [
    { label: "Videos", used: me.usage.used, limit: me.usage.limit, note: trial ? "in your trial" : me.usage.period === "month" ? `resets ${resets}` : "in total" },
    { label: "Made by the AI director", used: me.usage.directed.used, limit: me.usage.directed.limit, note: me.usage.directed.remaining ? `${me.usage.directed.remaining} left` : "all used" },
    { label: "AI chat changes", used: me.usage.chat.used, limit: me.usage.chat.limit, note: me.usage.chat.remaining ? `${me.usage.chat.remaining} left` : "all used" },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader
        title="Plan & billing"
        sub={noPlan ? `There's no free plan: start with the $${me.billing.trial.price} trial, or pick a plan.` : "Your plan, what's left this period, and your payments."}
        actions={me.billing.enabled && me.billing.testMode && <span className="ke-pill ke-pill-quiet h-8 px-3">Test mode — no real charges</span>}
      />

      {banner && (
        <div role="status" className={cx("ke-rise mt-6 flex items-center gap-3 rounded-[18px] border px-4 py-3 text-[14px]", banner.kind === "info" ? "border-edge bg-surface text-snow/85" : "border-[var(--ke-line)] bg-[var(--ke-wash)] text-snow")}>
          {banner.kind === "wait" ? (
            <Spinner className="size-4 text-volt" />
          ) : banner.kind === "ok" ? (
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-volt text-white">
              <IconCheck className="size-3.5" strokeWidth={2.6} />
            </span>
          ) : null}
          {banner.text}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-[18px] bg-danger/10 px-4 py-3 text-[14px] text-[#b91c1c]">
          {error}
        </p>
      )}

      <section aria-label="Current plan" className="ke-card mt-6 grid gap-6 p-5 sm:p-7 md:grid-cols-[1fr_1.15fr] md:items-start">
        <div>
          <p className="ke-label">Current plan</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <p className="ke-title text-[30px] sm:text-[34px]">{noPlan ? "No plan yet" : planTitle}</p>
            {st && <span className={cx("ke-pill", st.cls)}>{st.label}</span>}
            {(me.founder || me.beta) && <span className="ke-pill ke-pill-blue">No charge</span>}
          </div>
          {me.founder && <p className="mt-2 text-[14px] leading-relaxed text-fog">{me.plan.name}&apos;s limits at no charge while checkout is off.</p>}
          {me.beta && <p className="mt-2 text-[14px] leading-relaxed text-fog">You&apos;re invited to the private test: {me.plan.name}&apos;s limits at no charge until checkout opens.</p>}
          {!noPlan && (
            <ul aria-label="What your plan includes" className="mt-4 flex flex-wrap gap-1.5 text-[12.5px] font-medium text-snow">
              <li className="rounded-full bg-surface px-3 py-1.5 ring-1 ring-edge">
                {me.usage.limit} videos {trial ? "in your trial" : me.usage.period === "month" ? "a month" : "in total"}
              </li>
              <li className="rounded-full bg-surface px-3 py-1.5 ring-1 ring-edge">Up to {me.plan.maxFootageMinutes} min of footage a video</li>
              <li className="rounded-full bg-surface px-3 py-1.5 ring-1 ring-edge">{me.plan.maxClips} clips a video</li>
            </ul>
          )}
          {noPlan && (
            <p className="mt-2 text-[14px] leading-relaxed text-fog">
              Start the ${me.billing.trial.price} trial or pick a plan below to make videos. Any videos you&apos;ve already made stay here to watch and download.
            </p>
          )}
          {sub && live && (
            <p className="mt-2 text-[14px] leading-relaxed text-fog">
              {sub.status === "canceling"
                ? `Ends on ${fmtDate(sub.currentPeriodEnd) ?? "the end of this period"} — you keep ${me.plan.name} until then${sub.next ? `, then ${planName(sub.next.plan)} takes over` : ". Your videos stay here after that"}.`
                : trial
                  ? `Your trial ends ${sub.currentPeriodEnd ? `on ${fmtDate(sub.currentPeriodEnd)}` : "soon"}. ${me.plan.name} starts then at $${me.plan.usd.monthly}/month with ${me.plan.videos} videos a month. Cancel before then and you pay nothing more.`
                  : sub.currentPeriodEnd
                    ? `Renews ${sub.interval === "year" ? "yearly" : "monthly"} on ${fmtDate(sub.currentPeriodEnd)}.`
                    : "Active."}
            </p>
          )}
          {sub?.status === "past_due" && <p className="mt-2 text-[14px] text-[#b91c1c]">Your last payment didn&apos;t go through. Update your card in Manage billing to keep your plan.</p>}
          {sub?.status === "unresolved" && <p className="mt-2 text-[14px] text-[#b91c1c]">Your payment failed. Update your card in Manage billing to restore your plan.</p>}
          {sub && (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="outline-dark" size="sm" onClick={portal} disabled={busy !== null}>
                {busy === "portal" && <Spinner className="size-3.5" />} Manage billing
              </Button>
              {live && sub.status !== "canceling" && !sub.next && (
                <Button variant="ghost-dark" size="sm" onClick={() => setCancel(true)} disabled={busy !== null}>
                  {busy === "cancel" && <Spinner className="size-3.5" />} Cancel plan
                </Button>
              )}
              {sub.status === "canceling" && !sub.next && (
                <Button variant="volt" size="sm" onClick={() => setCancel(false)} disabled={busy !== null}>
                  {busy === "resume" && <Spinner className="size-3.5" />} Keep my plan
                </Button>
              )}
            </div>
          )}
        </div>
        {noPlan ? (
          <div className="flex items-center gap-4 rounded-[20px] bg-surface p-5">
            <Kivo mood="wave" size={72} nap={false} className="shrink-0" />
            <div className="text-[14px] leading-relaxed text-fog">
              <p className="text-[15px] font-semibold text-snow">Kivo and the crew are ready</p>
              <p className="mt-1">{trialTerms()}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-5 rounded-[20px] bg-surface p-5">
            {meters.map((m) => (
              <div key={m.label}>
                <div className="mb-2 flex items-baseline justify-between gap-3 text-[14px]">
                  <span className="text-snow">
                    {m.label} <span className="tabular-nums text-fog">· {m.used} of {m.limit} used</span>
                  </span>
                  <span className="shrink-0 text-[12.5px] text-faint">{m.note}</span>
                </div>
                <Progress value={m.limit ? m.used / m.limit : 0} label={m.label} />
              </div>
            ))}
            <p className="border-t border-edge pt-4 text-[12.5px] leading-relaxed text-fog">
              On videos of someone talking, the AI director edits in your style and checks the result. Once they&apos;re used, videos get the standard AI edit. A chat
              request that changes your video uses one AI chat change; once they&apos;re used, chat requests wait until they&apos;re back. Quick fixes, the Style tab
              and timeline edits never use one.
            </p>
          </div>
        )}
      </section>

      {me.billing.trial.available && me.plan.id === "free" && (
        <section aria-labelledby="trial-h" className="ke-card knit relative mt-6 overflow-hidden">
          <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-center gap-4">
              <Kivo mood="cheer" size={76} nap={false} className="hidden shrink-0 sm:inline-block" />
              <div>
                <p id="trial-h" className="ke-title text-[28px]">
                  Try everything for <span className="text-volt">${me.billing.trial.price}</span>
                </p>
                <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-fog">{trialTerms()}</p>
              </div>
            </div>
            <Button size="lg" onClick={() => void checkout("trial")} disabled={busy !== null} className="shrink-0" data-primary="true">
              {busy === "trial" && <Spinner className="size-4" />} Start my ${me.billing.trial.price} trial
            </Button>
          </div>
          <TrialSteps className="px-5 pb-5 sm:px-7 sm:pb-7" />
        </section>
      )}

      <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="ke-h2 text-[24px] sm:text-[28px]">{live ? "Change plan" : "Choose a plan"}</h2>
          <p className="mt-1 text-[14px] text-fog">Prices in US dollars. Cancel anytime.</p>
        </div>
        {(me.billing.yearly || !me.billing.enabled) && (
          <Seg value={interval} onChange={setInterval_} options={[{ value: "month", label: "Monthly" }, { value: "year", label: `Yearly · save up to ${yearlySavingsPct()}%` }]} />
        )}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {orderedPlans().map((p) => {
          const current = p.id === me.plan.id;
          const upgrade = (RANK[p.id] ?? 0) > (RANK[me.plan.id] ?? 0);
          const popular = p.id === "creator";
          return (
            <div
              key={p.id}
              className={cx(
                "relative flex flex-col rounded-[24px] border bg-white p-6 transition",
                current ? "border-volt shadow-[0_0_0_3px_rgb(52_97_209/0.14),0_24px_48px_-30px_rgb(21_26_58/0.4)]" : popular ? "border-edge-2 shadow-lift" : "border-edge shadow-[0_1px_2px_rgb(21_26_58/0.04)]",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-[20px] font-bold tracking-[-0.03em] text-snow">{p.name}</p>
                {current ? <span className="ke-pill bg-volt text-white">Current</span> : popular ? <span className="ke-pill ke-pill-ink">Most popular</span> : null}
              </div>
              <p className="mt-4 flex items-baseline gap-1">
                <span className="font-display text-[44px] font-bold leading-none tracking-[-0.04em] text-snow tabular-nums">{price(p, interval, currency)}</span>
                {p.usd.monthly > 0 && <span className="text-[14px] text-fog">/ mo</span>}
              </p>
              <p className="mt-1.5 h-4 text-[12.5px] text-faint">
                {interval === "year" ? `Billed yearly · ${currency === "usd" ? `$${Math.round(p.usd.yearlyPerMonth * 12)}` : `₹${Math.round(p.inr.yearlyPerMonth * 12).toLocaleString("en-IN")}`}` : "Billed monthly"}
              </p>
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-edge pt-5 text-[14px] text-snow/85">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <span aria-hidden className="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--ke-wash-2)] text-volt">
                      <IconCheck className="size-3" strokeWidth={2.6} />
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              {current ? (
                <Button variant="outline-dark" className="mt-6" disabled>
                  Your plan
                </Button>
              ) : me.billing.enabled ? (
                <Button variant={popular || upgrade ? "volt" : "outline-dark"} className="mt-6" onClick={() => checkout(p.id as Exclude<PlanId, "free">)} disabled={busy !== null}>
                  {busy === p.id && <Spinner />}
                  {live ? `Switch to ${p.name}` : noPlan ? `Get ${p.name}` : `Upgrade to ${p.name}`}
                </Button>
              ) : me.devPlanSwitch && !me.founder ? (
                <Button variant={popular ? "volt" : "outline-dark"} className="mt-6" onClick={() => devSwitch(p.id)} disabled={busy !== null}>
                  {busy === p.id && <Spinner />} Switch to {p.name} (dev)
                </Button>
              ) : (
                <Button variant="outline-dark" className="mt-6" disabled>
                  Coming soon
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {!me.billing.enabled && me.devPlanSwitch && !me.founder && (
        <p className="mt-6 flex items-start gap-3 rounded-[18px] border border-dashed border-edge-2 bg-surface px-4 py-3.5 text-[14px] leading-relaxed text-fog">
          <span className="ke-pill ke-pill-ink h-5 shrink-0 px-2 text-[10.5px] uppercase tracking-[0.04em]">Dev</span>
          <span>
            Payments aren&apos;t connected yet, so plans switch instantly here (development only). Add your Whop API key, webhook secret and plan ids to <code className="font-mono text-[13px]">.env</code> to turn on real checkout.
          </span>
        </p>
      )}
      {me.devPlanSwitch && !me.founder && me.plan.id !== "free" && !sub && (
        <button type="button" onClick={() => devSwitch("free")} className="mt-3 inline-flex min-h-10 items-center text-[13px] text-fog underline underline-offset-2 hover:text-snow">
          Dev: reset to no plan
        </button>
      )}
      {live && (
        <p className="mt-6 text-[14px] leading-relaxed text-fog">
          Switching plans opens checkout for the new plan. Your current plan stops renewing and stays active until the end of the period you already paid for — you&apos;re never billed for two plans going forward.
        </p>
      )}
      <p className="mt-8 text-[12.5px] leading-relaxed text-faint">
        Payments are processed securely by Whop — cards, Apple Pay, Google Pay and more, depending on your country. Cancel anytime in one click; your plan stays active until the end of the period you paid for. Receipts and payment methods live
        in Manage billing.
      </p>
      <DeleteAccount email={me.user.email} paid={live} />
    </div>
  );
}
