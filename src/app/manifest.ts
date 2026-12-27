import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/story-time",
    name: "Story Time — Writer's Room",
    short_name: "Story Time",
    description:
      "Gather story sparks, craft a living Character Codex, map branching plot flows, and test character consistency anywhere.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#090B10",
    theme_color: "#090B10",
    categories: ["productivity", "writing", "entertainment"],
    icons: [
      {
        src: "/icons/story-time-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/story-time-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/story-time-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
