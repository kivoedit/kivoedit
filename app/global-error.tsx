"use client";

/** Last-resort error screen (the root layout itself failed), so it can't rely on app styles or fonts. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#0a0b09", color: "#f1f1ea", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div>
          <h1 style={{ fontSize: 40, margin: 0 }}>Volt hit a snag.</h1>
          <p style={{ color: "#8f9287" }}>Please try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, height: 44, padding: "0 22px", borderRadius: 999, border: 0, background: "#bece16", color: "#0e0f0c", fontWeight: 600, cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
