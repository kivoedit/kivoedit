import Link from "next/link";
import { legal, type LegalShell } from "@/components/marketing/Legal";
import { PLANS, TRIAL } from "@/lib/plans";

/** A yearly plan bought in the last 14 days is refunded in full while it has made at most this many videos. */
const YEARLY_REFUND_VIDEOS = 2;

/** The Refund Policy, drawn by the shell it's given (LegalPage in components/marketing/Legal.tsx). */
export function RefundsDoc({ Shell }: { Shell: LegalShell }) {
  const l = legal();
  const trialPlan = PLANS[TRIAL.plan];
  return (
    <Shell title="Refund Policy" updated="15 December 2026" intro={<>We want you to pay only for KivoEdit when it&apos;s worth it to you. Here&apos;s exactly how cancelling and refunds work.</>}>
      <h2>Cancel anytime</h2>
      <p>
        Cancel in <strong>Plan &amp; billing</strong> with one click. You keep your plan until the end of the period you&apos;ve paid for, with no further charges. Your videos stay in your account to watch and download.
      </p>

      <h2>The ${TRIAL.price} trial</h2>
      <ul>
        <li>
          The ${TRIAL.price} trial gives you {TRIAL.days} days of {trialPlan.name} with {TRIAL.videos} video{TRIAL.videos === 1 ? "" : "s"} to make. Cancel before the {TRIAL.days} days end and you won&apos;t be charged the ${trialPlan.usd.monthly} monthly price.
        </li>
        <li>The ${TRIAL.price} itself isn&apos;t refundable.</li>
        <li>
          If you forgot to cancel and the first ${trialPlan.usd.monthly} charge went through, email us within 7 days of that charge. If you haven&apos;t made any videos since it, we&apos;ll refund it in full.
        </li>
      </ul>

      <h2>Monthly and yearly plans</h2>
      <ul>
        <li>
          <strong>Unwanted renewal:</strong> if a renewal went through by mistake and you haven&apos;t used KivoEdit since, ask within 7 days for a full refund.
        </li>
        <li>
          <strong>Yearly plans:</strong> within 14 days of buying a yearly plan, you can ask for a full refund if you&apos;ve made no more than {YEARLY_REFUND_VIDEOS} videos on it.
        </li>
        <li>Otherwise we don&apos;t refund partial periods — your plan simply runs until the end of the period.</li>
      </ul>

      <h2>If something went wrong</h2>
      <p>
        Edits that fail never count against your plan. If KivoEdit didn&apos;t work for you because of a problem on our side, tell us — we&apos;ll fix it, add videos back, or refund you, whichever is fair.
      </p>

      <h2>How to ask</h2>
      <p>
        Email <a href={`mailto:${l.email}`}>{l.email}</a> from your account&apos;s email address. Refunds go back to your original payment method through Whop and usually arrive within 5–10 business days, depending on your bank.
      </p>
      <p>
        This policy doesn&apos;t affect any rights you have under consumer law where you live. See also our <Link href="/terms">Terms of Service</Link>.
      </p>
    </Shell>
  );
}
