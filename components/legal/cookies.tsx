import Link from "next/link";
import { legal, type LegalShell } from "@/components/marketing/Legal";

/** The Cookie Policy, drawn by the shell it's given: the old site's or the new one's (components/site/SiteLegal.tsx). */
export function CookiesDoc({ Shell }: { Shell: LegalShell }) {
  const l = legal();
  const cookies: Array<[string, string, string]> = [
    ["better-auth.session_token (__Secure- prefix on https)", "Keeps you signed in. Secure, HTTP-only, can't be read by scripts.", "30 days, renewed while you use KivoEdit"],
    ["Sign-in security cookies (better-auth state / verification)", "Protect Google sign-in and email links against forgery.", "Minutes — deleted after sign-in"],
    ["kivo_in", "Says only that this browser is signed in (the value is 1, nothing about you), so our pages can show \"Open app\" instead of \"Sign in\". Cleared when you sign out.", "30 days"],
    ["kivo_v3", "Only for the KivoEdit team: shows a preview of the new website.", "90 days, or until the preview is turned off"],
  ];
  const storage: Array<[string, string]> = [
    ["kivoedit-cookie-notice", "Remembers that you've seen the cookie notice."],
    ["Motion preference", "Remembers if you paused the moving videos and animations."],
    ["Editor drafts", "Keeps an unsent prompt or a half-made edit if you reload."],
  ];
  return (
    <Shell
      title="Cookie Policy"
      updated="11 December 2026"
      intro={<>KivoEdit uses as few cookies as possible: only the ones needed to sign you in and keep your account secure. No advertising cookies, no tracking, no analytics cookies.</>}
    >
      <h2>Cookies we set</h2>
      <p>These are strictly necessary, so they don&apos;t need consent — KivoEdit can&apos;t keep you signed in without them.</p>
      <table>
        <thead>
          <tr>
            <th>Cookie</th>
            <th>Why</th>
            <th>How long</th>
          </tr>
        </thead>
        <tbody>
          {cookies.map(([n, w, d]) => (
            <tr key={n}>
              <td className="font-medium text-snow">{n}</td>
              <td>{w}</td>
              <td>{d}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Things saved in your browser (not cookies)</h2>
      <p>A few preferences are kept in your browser&apos;s local storage. They never leave your device and aren&apos;t used to track you.</p>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          {storage.map(([n, w]) => (
            <tr key={n}>
              <td className="font-medium text-snow">{n}</td>
              <td>{w}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Other sites</h2>
      <p>
        When you pay, you&apos;re taken to Whop&apos;s checkout, and Google sign-in happens on Google&apos;s page. Those sites set their own cookies under their own policies. We don&apos;t load ads, social widgets or third-party
        trackers on KivoEdit&apos;s pages.
      </p>

      <h2>Your choices</h2>
      <p>
        You can block or delete cookies in your browser settings. If you block KivoEdit&apos;s essential cookies you won&apos;t be able to stay signed in. If we ever add optional cookies (like analytics), we&apos;ll ask for your consent
        first and update this page.
      </p>

      <h2>Contact</h2>
      <p>
        Questions: <a href={`mailto:${l.email}`}>{l.email}</a>. See also our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </Shell>
  );
}
