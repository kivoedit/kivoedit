import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KivoEdit",
    short_name: "KivoEdit",
    description:
      "Drop your raw clips and KivoEdit cuts, captions, adds motion graphics and syncs everything to the beat.",
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    categories: ["video", "productivity", "entertainment"],
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Open Studio", short_name: "Studio", url: "/app", icons: [{ src: "/pwa-icon/192", sizes: "192x192" }] },
      { name: "My projects", short_name: "Projects", url: "/app/projects", icons: [{ src: "/pwa-icon/192", sizes: "192x192" }] },
    ],
  };
}
