import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms of Service" };

// DRAFT — must be reviewed by a lawyer before launch.
export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-5 pb-24 pt-14 sm:pt-20 text-snow/70 sm:px-6 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-snow">
      <h1 className="text-5xl font-semibold tracking-tight text-snow sm:text-6xl">Terms of Service</h1>
      <p className="rounded-xl border border-volt/30 bg-volt/10 px-4 py-3 text-sm text-volt">Draft — these terms will be finalized before public launch.</p>
      <h2>Your content</h2>
      <p>You keep all rights to the clips you upload or link and the videos Volt makes from them. You give Volt permission to process your content only to provide the service to you.</p>
      <h2>Only use footage you have rights to</h2>
      <p>Only upload or link videos you own or have permission to use. Don't upload illegal content, content that infringes someone else's rights, or sexual content involving minors. We may remove content or suspend accounts that break these rules.</p>
      <h2>API keys and connected AI</h2>
      <p>You're responsible for keeping your Volt API keys secret. Anything done with your key counts as done by you. Revoke a key at any time from Connections.</p>
      <h2>Plans and payments</h2>
      <p>Paid plans renew automatically until cancelled. You can cancel anytime; your plan stays active until the end of the paid period. Edits that fail don't count against your plan.</p>
      <h2>Service</h2>
      <p>Volt is provided as is. We work to keep it reliable but can't guarantee it will always be available or error-free.</p>
    </article>
  );
}
