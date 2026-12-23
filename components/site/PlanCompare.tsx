import Link from "next/link";
import { IconCheck } from "@/components/icons";
import { cx } from "@/components/ui";
import { orderedPlans, type Plan, type PlanId } from "@/lib/plans";

type Row = { label: string; get: (p: Plan) => string };

const INCLUDED = "Included";
const NONE = "—";

/** Every limit of a plan, grouped, in the words the pricing pages use. Values come from lib/plans.ts only. */
export const PLAN_GROUPS: Array<{ title: string; rows: Row[] }> = [
  {
    title: "Creator tools",
    rows: [
      { label: "Caption AI", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "AI Scriptwriter", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "Title Generator", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "Viral Check", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "Generations", get: (p) => (p.id === "pro" ? "1,000 / month" : p.id === "creator" ? "300 / month" : NONE) },
    ],
  },
  {
    title: "Included",
    rows: [
      { label: "Tone matched to your topic", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "Copy anything in one click", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "New tools added step by step", get: (p) => (p.id === "agent" ? NONE : INCLUDED) },
      { label: "Priority support", get: (p) => (p.id === "pro" ? INCLUDED : NONE) },
    ],
  },
  {
    title: "Billing",
    rows: [
      { label: "No separate tool prices", get: () => INCLUDED },
      { label: "Cancel in one click", get: () => INCLUDED },
      { label: "Secure checkout by Whop", get: () => INCLUDED },
    ],
  },
];

/** Every row, ungrouped (old call sites). */
export const PLAN_ROWS: Row[] = PLAN_GROUPS.flatMap((g) => g.rows);

/** A cell's value: a tick for "Included", a quiet dash for "not on this plan", otherwise the number in words. */
function Value({ v }: { v: string }) {
  if (v === INCLUDED)
    return (
      <span className="cmp-yes">
        <IconCheck className="size-3.5" />
        <span className="sr-only">Included</span>
      </span>
    );
  if (v === NONE)
    return (
      <span className="text-faint">
        <span aria-hidden>—</span>
        <span className="sr-only">Not included</span>
      </span>
    );
  return <>{v}</>;
}

const checkout = (p: Plan) => `/login?next=${encodeURIComponent(`/app/billing?plan=${p.id}&interval=month&currency=usd`)}`;

/**
 * The full comparison: the paid plans side by side, every limit spelled out, grouped. The recommended plan's column is
 * outlined in knit blue. On desktop the plan row sticks under the header while you read down; on phones the table
 * scrolls sideways with the labels pinned on the left.
 */
export function CompareTable({ pick = "creator" }: { pick?: PlanId }) {
  const plans = orderedPlans().filter((p) => p.usd.monthly > 0);
  return (
    <div className="cmp-wrap">
      <table className="cmp">
        <caption className="sr-only">Every plan&apos;s limits side by side</caption>
        <thead>
          <tr>
            <th scope="col" className="cmp-corner">
              <span className="text-[13px] font-semibold text-faint">Monthly prices</span>
            </th>
            {plans.map((p) => (
              <th key={p.id} scope="col" className={cx("cmp-head", p.id === pick && "cmp-pick cmp-pick-top")}>
                {p.id === pick && <span className="cmp-flag">Recommended</span>}
                <span className="block font-display text-[20px] font-bold leading-tight tracking-[-0.03em] text-snow">{p.name}</span>
                <span className="mt-0.5 block text-[13px] font-medium text-faint">
                  ${p.usd.monthly}/mo{p.usd.yearlyPerMonth < p.usd.monthly ? ` · $${p.usd.yearlyPerMonth}/mo yearly` : ""}
                </span>
                <Link href={checkout(p)} className={cx("btn btn-sm mt-3 w-full max-lg:hidden", p.id === pick ? "btn-primary" : "btn-white")}>
                  Get {p.name}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        {PLAN_GROUPS.map((g) => (
          <tbody key={g.title}>
            <tr className="cmp-group">
              <th scope="rowgroup">{g.title}</th>
              {plans.map((p) => (
                <td key={p.id} className={cx(p.id === pick && "cmp-pick")} />
              ))}
            </tr>
            {g.rows.map((r) => (
              <tr key={r.label} className="cmp-row">
                <th scope="row">{r.label}</th>
                {plans.map((p) => (
                  <td key={p.id} className={cx(p.id === pick && "cmp-pick")}>
                    <Value v={r.get(p)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
        <tbody>
          <tr className="cmp-foot">
            <td />
            {plans.map((p) => (
              <td key={p.id} className={cx(p.id === pick && "cmp-pick cmp-pick-bottom")}>
                <Link href={checkout(p)} className={cx("btn btn-sm w-full", p.id === pick ? "btn-primary" : "btn-white")}>
                  Get {p.name}
                </Link>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Checkout on: the paid plans side by side, every limit spelled out. Scrolls sideways on phones. */
export function PlanCompare() {
  return (
    <section aria-labelledby="compare-h" className="px-4 pt-16 sm:px-5 sm:pt-24">
      <div className="mx-auto max-w-[1080px]">
        <h2 id="compare-h" className="text-center font-display text-[clamp(28px,3.6vw,40px)] font-bold tracking-[-0.03em] text-ink">
          Compare the plans
        </h2>
        <div className="mt-8">
          <CompareTable />
        </div>
      </div>
    </section>
  );
}
