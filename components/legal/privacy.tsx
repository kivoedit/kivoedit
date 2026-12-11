import Link from "next/link";
import { legal, type LegalShell } from "@/components/marketing/Legal";

/** The Privacy Policy, drawn by the shell it's given: the old site's or the new one's (components/site/SiteLegal.tsx). */
export function PrivacyDoc({ Shell }: { Shell: LegalShell }) {
  const l = legal();
  const providers: Array<[string, string, string]> = [
    ["Anthropic (Claude)", "Views small still frames of your clips to find the best moments, and plans edits and chat changes from text", "Commercial API terms: inputs aren't used for training"],
    ["Groq", "Transcribes speech for captions, and views frames and plans edits when Claude can't", "API terms: inputs aren't used for training"],
    ["Supabase (Storage)", "Stores uploads, finished videos and thumbnails", "Encrypted at rest"],
    ["Cloudflare (R2)", "Keeps an off-site copy of our database backups", "Encrypted on our server before upload"],
    ["Whop", "Checkout, subscriptions and payouts", "Handles your card details — we never see them"],
    ["Resend", "Sends sign-in links and service emails", "Your email address only"],
    ["Cloudflare (Turnstile)", "Checks that sign-ins come from a person, not a bot", "Only on the sign-in page"],
    ["Sentry", "Error reports from our servers, so we can find and fix failures", "Email addresses, IP addresses and links are removed before sending"],
    ["Google (Sign-in)", "Lets you sign in with your Google account, if you choose", "Your name, email and profile photo"],
    ["Our hosting provider", "Runs KivoEdit's servers and database", "Data stays in our account"],
  ];
  return (
    <Shell
      title="Privacy Policy"
      updated="11 December 2026"
      intro={
        <>
          This policy explains what {l.entity} (&quot;KivoEdit&quot;, &quot;we&quot;) collects when you use KivoEdit, why, who processes it for us, and the choices you have. The short version: your videos are used to make your videos,
          nothing else. We don&apos;t sell your data and we don&apos;t train AI models on your footage.
        </>
      }
    >
      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email, your name and, if you use Google sign-in, your Google profile photo.
        </li>
        <li>
          <strong>Your content:</strong> clips and links you add, the videos we make, transcripts, edit history, prompts and chat messages in the editor.
        </li>
        <li>
          <strong>Billing:</strong> from Whop we receive your plan, its status, renewal dates and a customer ID — never your card number.
        </li>
        <li>
          <strong>Usage and device:</strong> IP address, browser type, pages and features used, and error logs, to keep KivoEdit secure and working.
        </li>
        <li>
          <strong>API keys:</strong> if you create one, we store only a hash of it (we can&apos;t read your key).
        </li>
        <li>
          <strong>Messages to us:</strong> what you send to support.
        </li>
      </ul>

      <h2>2. How we use it</h2>
      <ul>
        <li>To provide KivoEdit: analyse your footage, transcribe speech, render and store your videos, and apply your changes.</li>
        <li>To run your account and plan: sign-in, usage limits, billing and receipts.</li>
        <li>To keep KivoEdit safe: rate limits, abuse and fraud prevention, and fixing errors.</li>
        <li>To talk to you: sign-in links, service and billing emails. We&apos;ll only send marketing emails if you opt in, and you can unsubscribe anytime.</li>
        <li>To improve KivoEdit using aggregated, non-identifying statistics. We don&apos;t use your footage to train AI models.</li>
      </ul>
      <p>
        Legal bases (for the EU/UK): performing our contract with you, our legitimate interests in running a secure service, your consent where we ask for it, and legal obligations (for example tax records).
      </p>

      <h2>3. Who processes your data for us</h2>
      <p>We use these service providers, each under a contract that limits them to processing your data for us:</p>
      <table>
        <thead>
          <tr>
            <th>Provider</th>
            <th>What for</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {providers.map(([p, w, n]) => (
            <tr key={p}>
              <td className="font-medium text-snow">{p}</td>
              <td>{w}</td>
              <td>{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>If you connect your own AI assistant (Claude, ChatGPT, Cursor, Codex…), what you share with it is governed by that assistant&apos;s privacy policy.</p>

      <h2>4. How long we keep it</h2>
      <ul>
        <li>Raw clips: deleted automatically 7 days after your last edit on that video.</li>
        <li>Finished videos and edit history: until you delete the project or your account.</li>
        <li>Account data: while your account is open, then deleted within 30 days of closing it.</li>
        <li>Logs: up to 30 days. Billing records: as long as tax law requires.</li>
      </ul>

      <h2>5. Sharing</h2>
      <p>
        We share data only with the providers above, when the law requires it, to protect people&apos;s safety or our rights, or as part of a merger or sale of the business (you&apos;d be told first). We never sell your
        personal data.
      </p>

      <h2>6. International transfers and security</h2>
      <p>
        Our providers may process data outside your country. Where required, transfers are protected by standard contractual clauses or equivalent safeguards. We use encryption in transit (HTTPS), signed links for uploads and
        downloads, hashed API keys, and access controls that keep every project private to its owner.
      </p>

      <h2>7. Your rights</h2>
      <p>
        Depending on where you live (for example under the GDPR, the UK GDPR, India&apos;s DPDP Act or US state laws), you can ask to access, correct, export or delete your data, object to or restrict some processing, and
        withdraw consent. Email <a href={`mailto:${l.email}`}>{l.email}</a> from your account&apos;s email address; we&apos;ll reply within 30 days. You can also complain to your local data-protection authority.
      </p>

      <h2>8. Children</h2>
      <p>KivoEdit isn&apos;t for anyone under 16. If you believe a child has given us personal data, contact us and we&apos;ll delete it.</p>

      <h2>9. Cookies</h2>
      <p>
        We only use essential cookies — see our <Link href="/cookies">Cookie Policy</Link>.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        We&apos;ll post changes here and email you about important ones. Questions or requests: {l.entity}, {l.address} — <a href={`mailto:${l.email}`}>{l.email}</a>.
      </p>
    </Shell>
  );
}
