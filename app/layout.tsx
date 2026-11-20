import type { Metadata, Viewport } from "next";
import { Geist_Mono, Geist_Pixel, Instrument_Serif, Inter, Space_Grotesk } from "next/font/google";
import { CookieNotice } from "@/components/CookieNotice";
import { GlassFilter } from "@/components/ui/liquid-glass-button";
import "./globals.css";

// Open-license fonts, self-hosted by next/font at build time: no request to Google from visitors.
// design.md: Inter for the UI, Space Grotesk for eyebrows. The references add Geist Pixel (Ref 01's dot-matrix
// display, the open-licence face that reference names as its display fallback) and Instrument Serif italic (Refs 03-05).
const sans = Inter({ subsets: ["latin"], variable: "--ff-sans", display: "swap" });
const eyebrow = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600"], variable: "--ff-eyebrow", display: "swap" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--ff-accent", display: "swap" });
const pixel = Geist_Pixel({ subsets: ["latin"], axes: ["ELSH"], variable: "--ff-pixel", display: "swap", adjustFontFallback: false });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--ff-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3100"),
  title: { default: "EditMax: the AI video editor for your raw clips", template: "%s · EditMax" },
  description:
    "Drop your raw clips and EditMax cuts, captions, adds motion graphics and syncs everything to the beat in minutes. Change anything by chatting, or let Claude, ChatGPT and Cursor edit for you.",
  applicationName: "EditMax",
  openGraph: { title: "EditMax: raw clips in, scroll-stopping videos out", siteName: "EditMax", type: "website" },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${eyebrow.variable} ${accent.variable} ${pixel.variable} ${mono.variable}`}>
      <body className="canvas min-h-dvh">
        <GlassFilter />
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
