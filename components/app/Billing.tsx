"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Me } from "@/lib/client-api";
import { PLAN_RANK, PLANS, orderedPlans, trialTerms, yearlySavingsPct, type Plan, type PlanId } from "@/lib/plans";
import { TrialSteps } from "../brand/TrialSteps";
import { IconCheck } from "../icons";
import { Button, Progress, Spinner, cx } from "../ui";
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
  active: { label: "Active", cls: "bg-night-4 text-snow" },
  trialing: { label: "Trial", cls: "bg-night-4 text-snow" },
  canceling: { label: "Ends soon", cls: "bg-night-4 text-fog" },
  past_due: { label: "Payment retrying", cls: "bg-danger/10 text-danger" },
  unresolved: { label: "Payment failed", cls: "bg-danger/15 text-danger" },
  canceled: { label: "Cancelled", cls: "bg-black/[0.04] text-snow/70" },
  completed: { label: "Ended", cls: "bg-black/[0.04] text-snow/70" },
  expired: { label: "Expired", cls: "bg-black/[0.04] text-snow/70" },
  drafted: { label: "Pending", cls: "bg-black/[0.04] text-snow/70" },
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
    if ((initial.plan === "creator" || initial.plan === "pro") && me.billing.enabled && me.plan.id !== initial.plan) {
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
      <div className="flex justify-center py-32">
        <Spinner />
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-0.035em] text-snow sm:text-[40px]">
          Plan &amp; <span className="accent">billing</span>
        </h1>
        {me.billing.enabled && me.billing.testMode && <span className="rounded-full border border-edge-2 px-3 py-1 text-xs text-fog">Test mode — no real charges</span>}
      </div>

      {banner && (
        <div className={cx("mt-6 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm", banner.kind === "ok" ? "border border-edge bg-surface text-snow" : banner.kind === "wait" ? "border border-edge bg-surface text-snow" : "bg-black/[0.04] text-snow/80")}>
          {banner.kind === "wait" ? <Spinner className="size-3.5 text-snow" /> : banner.kind === "ok" ? <IconCheck className="size-4" /> : null}
          {banner.text}
        </div>
      )}
      {error && <p className="mt-4 rounded-2xl bg-danger/15 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="mt-6 grid gap-6 rounded-[24px] border border-edge bg-night-2 p-6 md:grid-cols-[1fr_1.3fr] md:items-center">
        <div>
          <p className="text-sm text-fog">Current plan</p>
          <div className="mt-1 flex items-center gap-3">
            <p className="text-4xl font-semibold tracking-tight">{me.founder ? `Founder access (${me.plan.name})` : trial ? `${me.plan.name} trial` : me.plan.name}</p>
            {st && <span className={cx("rounded-full px-2.5 py-0.5 text-xs", st.cls)}>{st.label}</span>}
          </div>
          {me.founder && <p className="mt-2 text-sm text-fog">{me.plan.name}&apos;s limits at no charge while checkout is off.</p>}
          {sub && live && (
            <p className="mt-2 text-sm text-fog">
              {sub.status === "canceling"
                ? `Ends on ${fmtDate(sub.currentPeriodEnd) ?? "the end of this period"} — you keep ${me.plan.name} until then${sub.next ? `, then ${planName(sub.next.plan)} takes over` : ". Your videos stay here after that"}.`
                : trial
                  ? `Your trial ends ${sub.currentPeriodEnd ? `on ${fmtDate(sub.currentPeriodEnd)}` : "soon"}. ${me.plan.name} starts then at $${me.plan.usd.monthly}/month with ${me.plan.videos} videos a month. Cancel before then and you pay nothing more.`
                  : sub.currentPeriodEnd
                    ? `Renews ${sub.interval === "year" ? "yearly" : "monthly"} on ${fmtDate(sub.currentPeriodEnd)}.`
                    : "Active."}
            </p>
          )}
          {sub?.status === "past_due" && <p className="mt-2 text-sm text-danger">Your last payment didn&apos;t go through. Update your card in Manage billing to keep your plan.</p>}
          {sub?.status === "unresolved" && <p className="mt-2 text-sm text-danger">Your payment failed. Update your card in Manage billing to restore your plan.</p>}
          {sub && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline-dark" size="sm" onClick={portal} disabled={busy !== null}>
                {busy === "portal" && <Spinner className="size-3.5" />} Manage billing
              </Button>
              {live && sub.status !== "canceling" && !sub.next && (
                <Button variant="outline-dark" size="sm" onClick={() => setCancel(true)} disabled={busy !== null}>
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
          <div className="rounded-2xl bg-surface p-5 text-sm leading-relaxed text-fog">
            <p className="text-[15px] font-semibold text-snow">No plan yet</p>
            <p className="mt-1">
              Start the ${me.billing.trial.price} trial or pick a plan below to make videos. Any videos you&apos;ve already made stay here to watch and download.
            </p>
          </div>
        ) : (
        <div>
          <div className="mb-2 flex justify-between text-sm">
            <span>
              {me.usage.used} of {me.usage.limit} videos used
            </span>
            <span className="text-fog">{trial ? "in your trial" : me.usage.period === "month" ? `resets ${resets}` : "in total"}</span>
          </div>
          <Progress value={me.usage.limit ? me.usage.used / me.usage.limit : 0} />
          <div className="mb-2 mt-5 flex justify-between text-sm">
            <span>
              {me.usage.directed.used} of {me.usage.directed.limit} made by the AI director
            </span>
            <span className="text-fog">{me.usage.directed.remaining ? `${me.usage.directed.remaining} left` : "all used"}</span>
          </div>
          <Progress value={me.usage.directed.limit ? me.usage.directed.used / me.usage.directed.limit : 0} />
          <div className="mb-2 mt-5 flex justify-between text-sm">
            <span>
              {me.usage.chat.used} of {me.usage.chat.limit} AI chat changes used
            </span>
            <span className="text-fog">{me.usage.chat.remaining ? `${me.usage.chat.remaining} left` : "all used"}</span>
          </div>
          <Progress value={me.usage.chat.limit ? me.usage.chat.used / me.usage.chat.limit : 0} />
          <p className="mt-3 text-xs leading-relaxed text-fog">
            On videos of someone talking, the AI director edits in your style and checks the result. Once they&apos;re used, videos get the standard AI edit. A
            chat request that changes your video uses one AI chat change; once they&apos;re used, chat requests wait until they&apos;re back. Quick fixes, the
            Style tab and timeline edits never use one.
          </p>
        </div>
        )}
      </div>

      {me.billing.trial.available && me.plan.id === "free" && (
        <div className="relative mt-6 overflow-hidden rounded-[24px] border border-edge bg-night-2">
          <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[28px] font-extrabold leading-tight tracking-[-0.035em]">
                Try everything for ${me.billing.trial.price}
              </p>
              <p className="mt-1 max-w-xl text-sm text-fog">{trialTerms()}</p>
            </div>
            <Button size="lg" onClick={() => void checkout("trial")} disabled={busy !== null} className="shrink-0">
              {busy === "trial" && <Spinner className="size-4" />} Start my ${me.billing.trial.price} trial
            </Button>
          </div>
          <TrialSteps className="px-6 pb-6" />
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{live ? "Change plan" : "Choose a plan"}</h2>
        <div className="flex flex-wrap gap-2">
          {(me.billing.yearly || !me.billing.enabled) && (
            <Seg value={interval} onChange={setInterval_} options={[{ value: "month", label: "Monthly" }, { value: "year", label: `Yearly · save up to ${yearlySavingsPct()}%` }]} />
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {orderedPlans().map((p) => {
          const current = p.id === me.plan.id;
          const upgrade = (RANK[p.id] ?? 0) > (RANK[me.plan.id] ?? 0);
          return (
            <div key={p.id} className={cx("flex flex-col rounded-[24px] border p-6", current ? "border-snow bg-white shadow-lift" : p.id === "creator" ? "border-edge-2 bg-night-2" : "border-edge bg-night-2")}>
              <div className="flex items-center justify-between">
                <p className="text-lg font-medium">{p.name}</p>
                {current ? <span className="rounded-full bg-deep px-2 py-0.5 text-xs font-semibold text-white">Current</span> : p.id === "creator" ? <span className="rounded-full bg-night-4 px-2 py-0.5 text-xs font-semibold text-snow">Most popular</span> : null}
              </div>
              <p className="mt-3 text-5xl font-semibold leading-none tracking-tight">
                {price(p, interval, currency)}
                {p.usd.monthly > 0 && <span className="font-sans text-sm text-fog"> / mo</span>}
              </p>
              <p className="mt-1 h-4 text-xs text-fog">
                {interval === "year" ? `Billed yearly · ${currency === "usd" ? `$${Math.round(p.usd.yearlyPerMonth * 12)}` : `₹${Math.round(p.inr.yearlyPerMonth * 12).toLocaleString("en-IN")}`}` : "Billed monthly"}
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm text-snow/80">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <IconCheck className="mt-0.5 size-4 shrink-0 text-snow" />
                    {f}
                  </li>
                ))}
              </ul>
              {current ? (
                <Button variant="outline-dark" className="mt-6" disabled>
                  Your plan
                </Button>
              ) : me.billing.enabled ? (
                <Button variant={p.id === "creator" || upgrade ? "volt" : "outline-dark"} className="mt-6" onClick={() => checkout(p.id as Exclude<PlanId, "free">)} disabled={busy !== null}>
                  {busy === p.id && <Spinner />}
                  {live ? `Switch to ${p.name}` : noPlan ? `Get ${p.name}` : `Upgrade to ${p.name}`}
                </Button>
              ) : me.devPlanSwitch && !me.founder ? (
                <Button variant={p.id === "creator" ? "volt" : "outline-dark"} className="mt-6" onClick={() => devSwitch(p.id)} disabled={busy !== null}>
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
        <p className="mt-6 rounded-2xl border border-dashed border-edge-2 bg-surface px-4 py-3 text-sm text-fog">
          Payments aren&apos;t connected yet, so plans switch instantly here (development only). Add your Whop API key, webhook secret and plan ids to <code className="font-mono">.env</code> to turn on real checkout.
        </p>
      )}
      {me.devPlanSwitch && !me.founder && me.plan.id !== "free" && !sub && (
        <button type="button" onClick={() => devSwitch("free")} className="mt-3 text-xs text-fog underline hover:text-snow">
          Dev: reset to no plan
        </button>
      )}
      {live && (
        <p className="mt-6 text-sm text-fog">
          Switching plans opens checkout for the new plan. Your current plan stops renewing and stays active until the end of the period you already paid for — you&apos;re never billed for two plans going forward.
        </p>
      )}
      <p className="mt-8 text-xs leading-relaxed text-fog">
        Payments are processed securely by Whop — cards, Apple Pay, Google Pay and more, depending on your country. Cancel anytime in one click; your plan stays active until the end of the period you paid for. Receipts and payment methods live
        in Manage billing.
      </p>
      <DeleteAccount email={me.user.email} paid={live} />
    </div>
  );
}
