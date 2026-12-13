import Link from "next/link";
import { PLANS, TRIAL } from "@/lib/plans";
import type { Offer } from "@/lib/offer";

/**
 * The thin bar above the nav: the offer that's really on, from the server's settings (lib/offer.ts). Still, so it
 * costs nothing to draw: no marquee, no shine.
 */
export function SitePromo({ offer }: { offer: Offer }) {
  const [tag, text, href, label] = offer.checkout
    ? ([
        `$${TRIAL.price} trial`,
        `${PLANS[TRIAL.plan].name} for ${TRIAL.days} days with ${TRIAL.videos} video${TRIAL.videos === 1 ? "" : "s"}, or ${PLANS.free.videos} free videos with no card`,
        `/login?next=${encodeURIComponent("/app/billing?plan=trial")}`,
        "Start",
      ] as const)
    : offer.inviteOnly
      ? (["Invite-only beta", "KivoEdit is open to invited creators while we test it", "/login", "Sign in"] as const)
      : (["Free beta", `${PLANS.free.videos} free videos when you sign up, no card needed`, "/login?next=%2Fapp", "Start"] as const);
  return (
    <Link href={href} className="candy-edge group relative z-[51] flex min-h-10 items-center justify-center gap-2.5 bg-ink px-4 pb-3 pt-2 text-center text-[13px] font-medium text-white/85 outline-offset-[-3px] transition-colors hover:text-white">
      <span className="tag tag-blue shrink-0">🎉 {tag}</span>
      <span className="truncate max-sm:hidden">{text}</span>
      <span className="font-semibold text-white">
        {label}
        <span aria-hidden className="ml-1 inline-block transition-transform duration-300 group-hover:translate-x-0.5">
          →
        </span>
      </span>
    </Link>
  );
}
