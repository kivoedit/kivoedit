"use client";

/**
 * Last-resort error screen (the root layout itself failed), so it can't rely on app styles or fonts: inline styles in
 * the site's palette (navy text, knit-blue button, the #F7F9FC panel) and Kivo as a plain picture.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", padding: 16, boxSizing: "border-box", background: "#ffffff", color: "#151a3a", fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif", textAlign: "center" }}>
        <main style={{ width: "100%", maxWidth: 560, padding: "40px 24px", borderRadius: 32, background: "#f7f9fc", boxSizing: "border-box" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- no image loader when the layout itself has failed */}
          <img src="/brand/crew/kivo.webp" alt="" width={120} height={134} style={{ display: "block", margin: "0 auto 16px", width: 120, height: "auto" }} />
          <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.05, margin: 0 }}>KivoEdit hit a snag.</h1>
          <p style={{ color: "#3e4463", fontSize: 17, lineHeight: 1.6, margin: "12px 0 0" }}>Please try again in a moment. Your videos and uploads are safe.</p>
          <div style={{ marginTop: 24, display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
            <button type="button" onClick={reset} style={{ minHeight: 48, padding: "0 26px", borderRadius: 14, border: 0, background: "#3461d1", color: "#ffffff", fontSize: 16, fontWeight: 600, cursor: "pointer", boxShadow: "inset 0 0 0 1px #3461d1, 0 1px 2px rgba(12,12,12,.12)" }}>
              Try again
            </button>
            {/* A plain link on purpose: the router may be what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ minHeight: 48, padding: "0 26px", borderRadius: 14, background: "#ffffff", color: "#151a3a", fontSize: 16, fontWeight: 600, textDecoration: "none", display: "inline-flex", alignItems: "center", boxShadow: "inset 0 0 0 1px #d5d9df" }}>
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
