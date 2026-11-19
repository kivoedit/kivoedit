import Link from "next/link";
import { PLANS, TRIAL } from "@/lib/plans";

/**
 * dropmax.io's pink promo bar (40px, diagonal stripes, italic caps, black tags), drifting sideways. Every line is a
 * standing fact about the offer: no countdown, no fake discount, no "ends soon".
 */
export function PromoBar() {
  const items: Array<[string, string]> = [
    [`$${TRIAL.price} trial`, `Get full-access EditMax for $${TRIAL.price}`],
    [`${PLANS.free.videos} free videos`, "When you sign up, no card needed"],
    ["Cancel anytime", "One click, no questions asked"],
  ];
  const row = (hidden?: boolean) => (
    <div aria-hidden={hidden} className="flex shrink-0 items-center gap-10 pr-10">
      {items.map(([tag, text]) => (
        <span key={tag} className="inline-flex items-center gap-2.5 whitespace-nowrap text-[12.5px] font-bold uppercase italic tracking-[0.02em] text-white">
          <span className="rounded-[5px] bg-deep px-2 py-0.5 text-white">{tag}</span>
          {text}
        </span>
      ))}
    </div>
  );
  return (
    <Link
      href={`/login?next=${encodeURIComponent("/app/billing?plan=trial")}`}
      className="ribbon relative z-[51] flex h-[var(--promo-h)] items-center overflow-hidden outline-offset-[-3px]"
      aria-label={`Try EditMax for $${TRIAL.price}: every ${PLANS[TRIAL.plan].name} feature for ${TRIAL.days} days`}
    >
      <div className="marquee flex w-max" style={{ ["--marquee-speed" as string]: "34s" }}>
        {row()}
        {row(true)}
        {row(true)}
        {row(true)}
      </div>
    </Link>
  );
}
