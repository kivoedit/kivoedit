import { ImageResponse } from "next/og";

/**
 * PWA icons (192 / 512, maskable-safe). Generated from the KivoEdit wordmark
 * initial so the install icon always matches the brand without shipping
 * extra binary assets. The glyph sits inside the maskable safe zone
 * (central 80%) on a full-bleed background.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = raw === "512" ? 512 : 192;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #111827 0%, #000000 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          fontWeight: 800,
          fontSize: size * 0.52,
          letterSpacing: -size * 0.02,
        }}
      >
        K
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
