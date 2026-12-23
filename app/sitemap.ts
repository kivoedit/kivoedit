import type { MetadataRoute } from "next";

/** Rendered per request so APP_URL comes from the runtime environment, not the build machine. */
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
  const pages: Array<[string, number]> = [
    ["", 1],
    ["/tools", 0.9],
    ["/caption-ai", 0.8],
    ["/scriptwriter", 0.8],
    ["/title-generator", 0.8],
    ["/viral-check", 0.8],
    ["/pricing", 0.9],
    ["/faq", 0.6],
    ["/terms", 0.2],
    ["/privacy", 0.2],
    ["/refunds", 0.2],
    ["/cookies", 0.2],
    ["/licenses", 0.1],
  ];
  return pages.map(([path, priority]) => ({ url: `${base}${path}`, changeFrequency: "weekly", priority }));
}
