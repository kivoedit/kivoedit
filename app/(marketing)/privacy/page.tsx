import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

// DRAFT — must be reviewed by a lawyer before launch.
export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-5 pb-24 pt-14 sm:pt-20 text-snow/70 sm:px-6 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-snow">
      <h1 className="text-5xl font-semibold tracking-tight text-snow sm:text-6xl">Privacy Policy</h1>
      <p className="rounded-xl border border-volt/30 bg-volt/10 px-4 py-3 text-sm text-volt">Draft — this policy will be finalized before public launch.</p>
      <h2>What we collect</h2>
      <p>Your name and email (from Google sign-in or email login), the clips you upload or link, the videos we make, and basic usage data needed to run your plan.</p>
      <h2>How we use your clips</h2>
      <p>Your clips are processed only to make your videos. To do that, low-resolution copies and audio may be sent to AI providers (Google Gemini for understanding footage, Groq for transcription) under their API terms. We do not use your footage to train AI models.</p>
      <h2>Connected AI (MCP)</h2>
      <p>If you connect an AI assistant with an API key, that assistant can create and edit videos in your account. We store only a hash of your key.</p>
      <h2>Payments</h2>
      <p>Payments are processed by Whop. We never see or store your card details — we only receive your plan, its status and renewal dates.</p>
      <h2>Deleting your data</h2>
      <p>Raw clips are deleted automatically 7 days after your last edit on a video; finished videos stay in your account until you delete them. Deleting a project removes its clips and videos right away. To delete your account, contact support.</p>
      <h2>Contact</h2>
      <p>Questions about privacy: support@example.com</p>
    </article>
  );
}
