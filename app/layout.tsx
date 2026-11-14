import type { Metadata, Viewport } from "next";
import { Anton, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--ff-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--ff-mono" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--ff-serif" });
const poster = Anton({ subsets: ["latin"], weight: "400", variable: "--ff-poster" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3100"),
  title: { default: "Volt — the AI video editor for your raw clips", template: "%s · Volt" },
  description: "Drop your footage, describe the vibe, and Volt cuts, captions, adds motion graphics and syncs everything to the beat. Edit by chatting — or from Claude, Cursor and ChatGPT.",
  openGraph: { title: "Volt — raw footage in, scroll-stopping video out", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0a0b09", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} ${poster.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
