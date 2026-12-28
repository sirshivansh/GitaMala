import type { MetadataRoute } from "next";
import { APP_CONFIG } from "@/lib/app-config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_CONFIG.name} — ${APP_CONFIG.tagline}`,
    short_name: APP_CONFIG.shortName,
    description:
      "A quiet global sangha to chant daily japa on Tulsi beads, study Bhagavad-gita As It Is chapter by chapter, and encourage fellow devotees in steady sadhana.",
    start_url: "/",
    display: "standalone",
    background_color: "#120E0B",
    theme_color: "#120E0B",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
