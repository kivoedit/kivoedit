import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy. Next.js injects small inline scripts, so script-src needs 'unsafe-inline' (no nonces,
 * to keep pages static). Media, thumbnails and direct uploads go to the storage bucket (Cloudflare R2 signed URLs),
 * hence https: for img/media/connect. Cloudflare Turnstile (the sign-in check, only when TURNSTILE_* keys are set)
 * loads a script and an iframe from challenges.cloudflare.com. Everything else is same-origin only.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https:${dev ? " ws: http://localhost:*" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // The engine and worker use Node APIs (FFmpeg, fs); keep these server-only packages out of the bundle.
  serverExternalPackages: ["postgres", "@google/genai"],
  poweredByHeader: false,
  experimental: {
    // Source maps for the server bundle (files in .next/server, never served). lib/sentry.ts maps web stack frames
    // through them, so Sentry shows our files, lines and code instead of minified chunks.
    serverSourceMaps: true,
  },
  logging: {
    // Forwarding browser console output writes to .next/dev/logs on every message; on some setups
    // (e.g. paths with spaces) the dev watcher picks that up and reloads the page in a loop.
    browserToTerminal: false,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Signed media links must never be cached by shared caches or leak via Referer.
      { source: "/api/((?!storage/).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
