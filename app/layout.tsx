import type { Metadata, Viewport } from "next";
import { Geist_Mono, Geist_Pixel, Inter, Space_Grotesk } from "next/font/google";
import { CookieNotice } from "@/components/CookieNotice";
import { PwaInstall } from "@/components/PwaInstall";
import "./globals.css";

// Open-license fonts, self-hosted by next/font at build time: no request to Google from visitors.
// Inter for everything, titles included: with its optical-size axis, big titles get Inter Display's tighter letterforms
// automatically (font-optical-sizing), so headings and body are one family. Space Grotesk for eyebrows, Geist Mono for
// numbers and code. Geist Pixel only draws the error page's big "Error", so it isn't preloaded: browsers fetch it the
// one time that page shows.
const sans = Inter({ subsets: ["latin"], axes: ["opsz"], variable: "--ff-sans", display: "swap" });
const eyebrow = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600"], variable: "--ff-eyebrow", display: "swap" });
const pixel = Geist_Pixel({ subsets: ["latin"], axes: ["ELSH"], variable: "--ff-pixel", display: "swap", adjustFontFallback: false, preload: false });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--ff-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3100"),
  title: { default: "KivoEdit: the AI video editor for your raw clips", template: "%s · KivoEdit" },
  description:
    "Drop your raw clips and KivoEdit cuts, captions, adds motion graphics and syncs everything to the beat. Change anything by chatting, or let Claude, ChatGPT and Cursor edit for you.",
  applicationName: "KivoEdit",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "KivoEdit", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32", type: "image/x-icon" },
      { url: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { url: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: { "mobile-web-app-capable": "yes" },
  openGraph: { title: "KivoEdit: raw clips in, scroll-stopping videos out", siteName: "KivoEdit", type: "website" },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light", width: "device-width", initialScale: 1 };

/**
 * Runs before the first paint and marks the page "lite" or "full" (docs/DESIGN.md, "Old devices"). Lite: in Chrome,
 * 2 GB of memory or less, or 2 CPU cores or fewer; Save-Data is on; the connection is 2G; the visitor asked
 * for reduced motion; or ?lite=1 is in the address. Lite pages skip live blur, endless animation and autoplaying
 * video. Safari reports no memory, so iPhones count as full (and our full tier stays light anyway).
 * It also sets html[data-in] when the kivo_in cookie says this browser is signed in (proxy.ts keeps it), so cached pages
 * show "Open app" instead of "Start for $1" with no flash. The cookie holds no user data.
 */
const DEVICE_TIER = `(function(){try{var n=navigator,c=n.connection||{},m=n.deviceMemory,lite=/[?&]lite=1(&|$)/.test(location.search)||(m!==undefined&&(m<=2||(n.hardwareConcurrency||8)<=2))||c.saveData===true||/(^|-)2g$/.test(c.effectiveType||"")||matchMedia("(prefers-reduced-motion: reduce)").matches;document.documentElement.setAttribute("data-tier",lite?"lite":"full");if(/(^|;\\s*)kivo_in=1/.test(document.cookie))document.documentElement.setAttribute("data-in","")}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-tier is set by the inline script below before React hydrates, hence suppressHydrationWarning.
    <html lang="en" className={`${sans.variable} ${eyebrow.variable} ${pixel.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: DEVICE_TIER }} />
      </head>
      <body className="canvas min-h-dvh">
        {children}
        <CookieNotice />
        <PwaInstall />
      </body>
    </html>
  );
}
