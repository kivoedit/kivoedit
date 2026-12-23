import type { NextConfig } from "next";
import { wgslTurbopackRule } from "@vgpu/wgsl/next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy. Next.js injects small inline scripts, so script-src needs 'unsafe-inline' (no nonces,
 * to keep pages static). Media, thumbnails and direct uploads go to the storage bucket (Supabase Storage signed
 * URLs), hence https: for img/media/connect. Cloudflare Turnstile (the sign-in check, only when TURNSTILE_* keys are
 * set) loads a script and an iframe from challenges.cloudflare.com. Everything else is same-origin only.
 */
const csp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval': the editor's live preview draws captions with libass compiled to WebAssembly (jassub).
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://challenges.cloudflare.com${dev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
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
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  turbopack: {
    rules: {
      // The live preview's caption renderer (jassub): see the loader for why.
      "*.js": {
        condition: { path: /jassub[\\/]dist[\\/]worker[\\/]worker\.js$/ },
        loaders: ["./scripts/turbopack/jassub-worker-loader.cjs"],
      },
    },
    resolveAlias: {
      // jassub imports a requestVideoFrameCallback polyfill (GPL-3.0) for subtitles drawn over a <video>. The preview
      // draws captions onto its own canvas and never hands jassub a video, so the polyfill stays out of the bundle.
      "rvfc-polyfill": "./scripts/turbopack/empty.js",
    },
  },
  webpack(config) {
    config.module ??= {};
    config.module.rules ??= [];
    config.module.rules.push({ test: /\.wgsl$/, loader: "@vgpu/wgsl/loader-webpack", options: { minify: true } });
    return config;
  },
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
  async redirects() {
    // The new site was previewed under /v3 before it became the site: old links land on the page they meant.
    return [
      { source: "/v3", destination: "/", permanent: true },
      { source: "/v3/:path*", destination: "/:path*", permanent: true },
      { source: "/api/preview", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Signed media links must never be cached by shared caches or leak via Referer.
      { source: "/api/((?!storage/).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // The site's own media (showcase videos and posters, mascots, fonts): Next serves public/ with max-age=0, so
      // every visit asked this server again and no CDN could hold them. A day in browsers and CDNs, then served stale
      // while it refreshes for a week: a replaced file shows within a day, and a traffic spike lands on the cache.
      ...["/showcase/:path*", "/brand/:path*", "/fonts/:path*"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
    ];
  },
};

export default nextConfig;
