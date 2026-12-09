import type { Metadata, Viewport } from "next";
import { Geist_Mono, Geist_Pixel, Inter, Space_Grotesk } from "next/font/google";
import { CookieNotice } from "@/components/CookieNotice";
import { GlassFilter } from "@/components/ui/liquid-glass-button";
import "./globals.css";

// Open-license fonts, self-hosted by next/font at build time: no request to Google from visitors.
// Inter for the UI, Space Grotesk for eyebrows, Geist Mono for numbers and code. Geist Pixel only draws the error
// page's big "Error", so it isn't preloaded: browsers fetch it the one time that page shows.
const sans = Inter({ subsets: ["latin"], variable: "--ff-sans", display: "swap" });
const eyebrow = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600"], variable: "--ff-eyebrow", display: "swap" });
const pixel = Geist_Pixel({ subsets: ["latin"], axes: ["ELSH"], variable: "--ff-pixel", display: "swap", adjustFontFallback: false, preload: false });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--ff-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3100"),
  title: { default: "KivoEdit: the AI video editor for your raw clips", template: "%s · KivoEdit" },
  description:
    "Drop your raw clips and KivoEdit cuts, captions, adds motion graphics and syncs everything to the beat in about 2 minutes. Change anything by chatting, or let Claude, ChatGPT and Cursor edit for you.",
  applicationName: "KivoEdit",
  openGraph: { title: "KivoEdit: raw clips in, scroll-stopping videos out", siteName: "KivoEdit", type: "website" },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${eyebrow.variable} ${pixel.variable} ${mono.variable}`}>
      <body className="canvas min-h-dvh">
        <GlassFilter />
        {children}
        <CookieNotice />
      </body>
    </html>
  );
}
