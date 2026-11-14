import type { MetadataRoute } from "next";

/** Rendered per request so APP_URL comes from the runtime environment, not the build machine. */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/api", "/login"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
