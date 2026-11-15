import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

const mono = Geist_Mono({ subsets: ["latin"], variable: "--ff-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3100"),
  title: { default: "Volt — the AI video editor for your raw clips", template: "%s · Volt" },
  description: "Drop your footage, describe the vibe, and Volt cuts, captions, adds motion graphics and syncs everything to the beat. Edit by chatting — or from Claude, Cursor and ChatGPT.",
  openGraph: { title: "Volt — raw footage in, scroll-stopping video out", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0a0b09", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
