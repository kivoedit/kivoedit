"use client";

/** Last-resort error screen (the root layout itself failed), so it can't rely on app styles or fonts. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#ffffff", color: "#0c0c0c", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 40, fontWeight: 500, letterSpacing: "-0.03em", margin: 0 }}>KivoEdit hit a snag.</h1>
          <p style={{ color: "#3f434b" }}>Please try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, height: 48, padding: "0 26px", borderRadius: 14, boxShadow: "inset 0 0 0 1px #0075fd, inset 0 -1px 8px 2px rgba(235,244,255,.3), 0 1px 2px rgba(12,12,12,.12)", border: 0, background: "linear-gradient(rgba(255,255,255,.15), rgba(255,255,255,0) 40%, rgba(255,255,255,0) 60%, rgba(255,255,255,.12)), #0075fd", color: "#ffffff", fontSize: 17, fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
