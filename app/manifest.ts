import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/lib/app-config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${APP_CONFIG.name} — ${APP_CONFIG.tagline}`,
    short_name: APP_CONFIG.shortName,
    description:
      "A quiet sanctuary to chant daily japa on Tulsi beads, study Bhagavad-gita As It Is chapter by chapter, and share daily sadhana cards.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#120E0B",
    theme_color: "#120E0B",
    orientation: "portrait-primary",
    categories: ["lifestyle", "books", "education"],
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
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Begin Japa",
        short_name: "Japa",
        description: "Open the Sacred Tulsi Mala Studio",
        url: "/studio",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Gītā Study Tracker",
        short_name: "Gītā",
        description: "Track your Bhagavad-gītā chapter progress",
        url: "/#gita-tracker",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
