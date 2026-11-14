import { ImageResponse } from "next/og";

export const alt = "Volt — raw footage in, scroll-stopping video out";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social share card (links on X, WhatsApp, LinkedIn, iMessage…). */
export default function OpengraphImage() {
  const frames = [
    { bg: "linear-gradient(160deg,#ff5e3a,#7a1d6e)", word: "HYPE" },
    { bg: "linear-gradient(160deg,#f4d6b0,#8a6a4f)", word: "AESTHETIC" },
    { bg: "linear-gradient(160deg,#20304a,#06080f)", word: "CINEMATIC" },
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0a0b09", color: "#f1f1ea", padding: 64, position: "relative" }}>
        <div style={{ position: "absolute", left: -200, top: -200, width: 700, height: 700, borderRadius: 999, background: "radial-gradient(circle, rgba(190,206,22,0.28), rgba(190,206,22,0) 70%)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="56" height="56" viewBox="0 0 32 32">
              <rect width="32" height="32" rx="9" fill="#BECE16" />
              <path d="M18.6 5.5 9.2 18.1h6.1l-1.9 8.4 9.4-12.6h-6.1l1.9-8.4Z" fill="#0E0F0C" />
            </svg>
            <span style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>Volt</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3 }}>Raw footage in.</span>
            <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3, color: "#BECE16" }}>Scroll-stopping</span>
            <span style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3, color: "#BECE16" }}>video out.</span>
          </div>
          <span style={{ fontSize: 26, color: "#8f9287" }}>AI cuts, captions, motion graphics & beat sync — edit by chatting.</span>
        </div>
        <div style={{ display: "flex", gap: 18, marginLeft: 40, alignItems: "center" }}>
          {frames.map((f, i) => (
            <div
              key={f.word}
              style={{
                width: 150,
                height: 266,
                borderRadius: 22,
                background: f.bg,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                paddingBottom: 26,
                marginTop: i === 1 ? -60 : 40,
                border: "2px solid rgba(255,255,255,0.12)",
              }}
            >
              <span style={{ fontSize: 22, fontWeight: 900, color: i === 0 ? "#BECE16" : "#fff", background: "rgba(0,0,0,0.35)", padding: "4px 10px", borderRadius: 8 }}>{f.word}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
