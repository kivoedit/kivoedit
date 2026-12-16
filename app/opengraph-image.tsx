import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { PLANS, TRIAL, TRIAL_CTA } from "@/lib/plans";

export const alt = "KivoEdit: turn your raw footage into fully edited videos in a few minutes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const file = (...p: string[]) => {
  try {
    return readFileSync(join(process.cwd(), "public", ...p));
  } catch {
    return null;
  }
};

/** Social share card (links on X, WhatsApp, LinkedIn, iMessage…), in the landing page's look: the hero line and three real KivoEdit edits. */
export default function OpengraphImage() {
  const head = file("brand", "kivo-head.png");
  const posters = ["look-gilded", "look-headline", "look-velvet"].map((n) => {
    const b = file("showcase", `${n}.jpg`);
    return b ? `data:image/jpeg;base64,${b.toString("base64")}` : null;
  });
  // Static font files only: the image renderer can't read variable fonts (Inter-Variable.ttf breaks the build).
  const fonts = [
    { name: "Poppins", file: "Poppins-SemiBold.ttf", weight: 600 as const },
    { name: "Poppins", file: "Poppins-ExtraBold.ttf", weight: 800 as const },
  ].flatMap((f) => {
    const data = file("fonts", f.file);
    return data ? [{ name: f.name, data, weight: f.weight, style: "normal" as const }] : [];
  });

  const phone = (src: string | null, i: number) => {
    const front = i === 1;
    const w = front ? 160 : 138;
    const h = Math.round((w * 16) / 9);
    return (
      <div
        key={i}
        style={{
          display: "flex",
          padding: 6,
          borderRadius: 30,
          background: "#ffffff",
          border: "1px solid #e9ecf1",
          boxShadow: "0 24px 48px rgba(12,12,12,0.16)",
          transform: front ? "translateY(-6px)" : `rotate(${i === 0 ? -7 : 7}deg) translateY(26px)`,
          marginLeft: i === 0 ? 0 : -34,
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} width={w} height={h} alt="" style={{ objectFit: "cover", borderRadius: 24 }} />
        ) : (
          <div style={{ display: "flex", width: w, height: h, borderRadius: 24, background: "#eef1f5" }} />
        )}
      </div>
    );
  };

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", padding: 24, fontFamily: "Poppins" }}>
        <div style={{ display: "flex", width: "100%", height: "100%", borderRadius: 32, background: "#f7f9fc", border: "1px solid #e9ecf1", position: "relative", overflow: "hidden" }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "50px 0 50px 56px", width: 650 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              {head && (
                // eslint-disable-next-line @next/next/no-img-element -- the image renderer takes plain <img>
                <img src={`data:image/png;base64,${head.toString("base64")}`} width={48} height={48} style={{ borderRadius: 14, boxShadow: "0 0 0 1px rgba(21,26,58,0.1)" }} alt="" />
              )}
              <span style={{ fontFamily: "Poppins", fontWeight: 800, fontSize: 32, letterSpacing: -1.2, color: "#151a3a" }}>KivoEdit</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", fontFamily: "Poppins", fontSize: 46, lineHeight: 1.14, letterSpacing: -1.6, color: "#151a3a" }}>
              <span style={{ fontWeight: 600 }}>Turn your raw footage into</span>
              <span style={{ fontWeight: 800 }}>fully edited videos</span>
              <div style={{ display: "flex", fontWeight: 600 }}>
                <span>in about&nbsp;</span>
                <span style={{ fontWeight: 800, borderBottom: "6px solid rgba(12,12,12,0.16)" }}>2 minutes.</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ display: "flex", alignItems: "center", height: 58, padding: "0 28px", flexShrink: 0, whiteSpace: "nowrap", borderRadius: 14, background: "#3461d1", color: "#ffffff", fontFamily: "Poppins", fontWeight: 600, fontSize: 22 }}>
                {TRIAL_CTA}
              </div>
              <span style={{ fontSize: 19, fontWeight: 600, color: "#6b6f76", whiteSpace: "nowrap" }}>
                {TRIAL.days} days of {PLANS[TRIAL.plan].name}, cancel anytime
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1, paddingRight: 40 }}>{posters.map(phone)}</div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
