import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Psychillion — psychologist trivia",
    short_name: "Psychillion",
    description:
      "Seven prompts, twenty-five seconds each. The rarer the psychologist, the deeper you dive.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#020812",
    theme_color: "#040d1a",
    categories: ["games", "education", "trivia"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
