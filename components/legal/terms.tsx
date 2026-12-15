import Link from "next/link";
import { legal, type LegalShell } from "@/components/marketing/Legal";
import { PLANS, TRIAL } from "@/lib/plans";

/** The Terms of Service, drawn by the shell it's given (LegalPage in components/marketing/Legal.tsx). */
export function TermsDoc({ Shell }: { Shell: LegalShell }) {
  const l = legal();
  const trialPlan = PLANS[TRIAL.plan];
  return (
    <Shell
      title="Terms of Service"
      updated="15 December 2026"
      intro={
        <>
          These terms are the agreement between you and {l.entity} (&quot;KivoEdit&quot;, &quot;we&quot;) for using KivoEdit — the website, the editor, the API and the MCP connection. By creating an account or using KivoEdit you agree to
          them. If you don&apos;t agree, please don&apos;t use KivoEdit.
        </>
      }
    >
      <h2>1. Your account</h2>
      <ul>
        <li>You must be at least 16 years old, or the age of digital consent where you live if that&apos;s higher.</li>
        <li>You sign in with an email link or with Google. Keep access to that email or Google account secure — anything done in your KivoEdit account is your responsibility.</li>
        <li>One person per account. Don&apos;t share accounts or create several to get extra trials.</li>
      </ul>

      <h2>2. Plans, the ${TRIAL.price} trial and payments</h2>
      <ul>
        <li>
          <strong>There is no free plan.</strong> Making or changing videos needs the ${TRIAL.price} trial or a paid plan.
        </li>
        <li>
          <strong>Paid plans</strong> (Agent, Creator, Pro) are subscriptions billed monthly or yearly in US dollars. They <strong>renew automatically</strong> at the then-current price until you cancel.
        </li>
        <li>
          <strong>The ${TRIAL.price} trial:</strong> you pay ${TRIAL.price} today for {TRIAL.days} days of {trialPlan.name}, with {TRIAL.videos} video{TRIAL.videos === 1 ? "" : "s"} to make during the trial. Unless you cancel before the {TRIAL.days} days end, it automatically becomes a {trialPlan.name}{" "}
          subscription at ${trialPlan.usd.monthly}/month, charged at the end of the trial and then every month. One trial per person and per payment method.
        </li>
        <li>Payments are processed by Whop, our payment provider, under Whop&apos;s own terms. We never see or store your full card details.</li>
        <li>
          <strong>Cancel anytime</strong> in Plan &amp; billing. Your plan stays active until the end of the period you&apos;ve paid for. After that your account stays open and you can still watch and download your videos, but making or changing videos needs a plan again. Cancelling during the trial stops the first ${trialPlan.usd.monthly} charge.
        </li>
        <li>Each plan includes a number of videos per period. Edits that fail don&apos;t count. Unused videos don&apos;t roll over.</li>
        <li>We may change prices with at least 30 days&apos; notice by email; changes apply from your next renewal. Prices exclude taxes where taxes are added at checkout.</li>
        <li>
          Refunds are covered by our <Link href="/refunds">Refund Policy</Link>.
        </li>
      </ul>

      <h2>3. Your content</h2>
      <p>
        <strong>You own your content</strong> — the clips, audio and links you add, and the videos KivoEdit makes from them. You give us a limited, worldwide licence to store, process, copy and transform your content only to provide KivoEdit to
        you: to analyse your footage, transcribe speech, render your videos, keep versions and show them back to you. This licence ends when you delete the content, except for copies held in backups for a short time.
      </p>
      <p>
        To make your videos, parts of your content are processed by our service providers (for example AI providers that analyse footage and transcribe speech). See the <Link href="/privacy">Privacy Policy</Link> for who they are.
        We don&apos;t use your footage to train AI models, and we don&apos;t allow our providers to.
      </p>
      <p>You confirm that you have the rights to everything you upload or link — including the people, music and footage in it — and that using it with KivoEdit doesn&apos;t break anyone&apos;s rights or any law.</p>

      <h2>4. Acceptable use</h2>
      <p>Don&apos;t use KivoEdit to create, upload or share:</p>
      <ul>
        <li>anything illegal, or that infringes copyright, trademark, privacy or publicity rights;</li>
        <li>sexual content involving minors (reported to the authorities), or intimate content of anyone without their consent;</li>
        <li>content that harasses, threatens or promotes violence or hatred against people;</li>
        <li>deceptive media made to mislead people about real people or events;</li>
        <li>malware, spam, or attempts to break, overload, scrape or reverse-engineer KivoEdit, get around limits, or access other people&apos;s accounts.</li>
      </ul>
      <p>We may remove content and suspend or close accounts that break these rules. Where the law requires it, we&apos;ll report illegal content.</p>

      <h2>5. AI-generated edits</h2>
      <p>
        KivoEdit edits automatically. AI can make mistakes — a misheard caption, a cut in the wrong place, a title that doesn&apos;t fit. Review your video before you publish it; you&apos;re responsible for what you publish. Similar
        edits may be produced for other users, so edits aren&apos;t guaranteed to be unique.
      </p>

      <h2>6. API keys and connected AI (MCP)</h2>
      <p>
        You can connect an AI assistant (like Claude, ChatGPT, Cursor or Codex) with a personal API key. Keep keys secret: anything done with your key counts as done by you, and uses your plan. You can revoke a key anytime in
        Connections. Use of third-party assistants is governed by their own terms.
      </p>

      <h2>7. Copyright complaints</h2>
      <p>
        If you believe content on KivoEdit infringes your copyright, email <a href={`mailto:${l.email}`}>{l.email}</a> with: your contact details, the work you own, where the infringing content is, a statement that you believe in good
        faith the use isn&apos;t authorised, and a statement that your notice is accurate and that you&apos;re the owner or allowed to act for them. We&apos;ll act on valid notices promptly.
      </p>

      <h2>8. The service</h2>
      <p>
        We work hard to keep KivoEdit fast and reliable, but we can&apos;t promise it will always be available or error-free. We may change, add or remove features. Features marked as beta may change or stop. We&apos;ll give
        reasonable notice before removing something you pay for.
      </p>

      <h2>9. Ending your account</h2>
      <p>
        You can stop using KivoEdit and delete your account at any time (email us if you need help). We may suspend or end accounts that break these terms or the law, or that we must close for legal reasons. Paid access you&apos;ve
        already bought stays until the end of the period unless the account was closed for a serious breach.
      </p>

      <h2>10. Disclaimers and liability</h2>
      <p>
        KivoEdit is provided &quot;as is&quot; and &quot;as available&quot;. To the fullest extent the law allows, we disclaim implied warranties of merchantability, fitness for a particular purpose and non-infringement. We
        aren&apos;t liable for indirect, incidental, special or consequential losses, or for lost profits, revenue or data. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim (or
        US$50 if you haven&apos;t paid). Nothing in these terms limits liability that can&apos;t be limited by law, or your statutory consumer rights.
      </p>
      <p>You agree to indemnify us against claims arising from content you upload or from your breach of these terms.</p>

      <h2>11. Law and disputes</h2>
      <p>
        These terms are governed by the laws of {l.jurisdiction}. Before going to court, contact us and we&apos;ll try to resolve the issue informally within 30 days. If you&apos;re a consumer, you keep any rights the law of
        your country gives you, including going to your local courts.
      </p>

      <h2>12. Changes to these terms</h2>
      <p>If we make material changes we&apos;ll tell you by email or in the app at least 14 days before they apply. Continuing to use KivoEdit after that means you accept the new terms.</p>

      <h2>13. Contact</h2>
      <p>
        {l.entity}, {l.address}. Email: <a href={`mailto:${l.email}`}>{l.email}</a>.
      </p>
    </Shell>
  );
}
