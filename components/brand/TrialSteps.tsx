import { trialSteps } from "@/lib/plans";
import { cx } from "../ui";

/**
 * The $1 trial in three steps (lib/plans.ts trialSteps): what you pay today, what the trial days hold, and the day the
 * plan starts. The same on every card that offers the trial, so the renewal is never a surprise.
 */
export function TrialSteps({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  return (
    <ol aria-label="How the trial works" className={cx("grid gap-2 sm:grid-cols-3", className)}>
      {trialSteps().map((s, i) => (
        <li key={s.when} className={cx("rounded-[16px] p-3.5 text-left", dark ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-white ring-1 ring-edge")}>
          <p className={cx("flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.05em]", dark ? "text-white/60" : "text-faint")}>
            <span aria-hidden className={cx("grid size-5 place-items-center rounded-full text-[11px]", i === 0 ? "bg-volt text-white" : dark ? "bg-white/15 text-white" : "bg-night-4 text-snow")}>
              {i + 1}
            </span>
            {s.when}
          </p>
          <p className={cx("mt-1.5 text-[19px] font-extrabold tracking-[-0.02em]", dark ? "text-white" : "text-snow")}>{s.what}</p>
          <p className={cx("mt-0.5 text-[13px] leading-snug", dark ? "text-white/70" : "text-fog")}>{s.detail}</p>
        </li>
      ))}
    </ol>
  );
}
