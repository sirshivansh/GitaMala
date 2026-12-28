/**
 * GitaMala — Single Source of Truth Configuration
 * Change APP_CONFIG.name here to rebrand the entire application.
 */
export const APP_CONFIG = {
  /** Swappable app name — update once, reflected everywhere this config is imported */
  name: "GitaMala",
  shortName: "GitaMala",
  tagline: "Global Devotional Japa Sangha & Gītā Study",
  defaultTheme: "dark" as const, // "dark" | "light"

  /** Hero artwork hook — drop your licensed Krishna portrait URL here */
  heroArtworkUrl:
    process.env.NEXT_PUBLIC_GITAMALA_HERO_ARTWORK_URL ??
    "/images/placeholders/krishna-arch-placeholder.svg",

  /** Anti-cheat: minimum seconds per full round (default 3 min / 108 beads) */
  minPaceSecondsPerRound: 180,

  /** Mala constraints */
  minBeadsPerRound: 9,
  maxBeadsPerRound: 216,
  defaultBeadsPerRound: 108,
  beadPresets: [27, 54, 108, 216] as const,

  /** Playback speed steps (pitch-preserved) */
  speedOptions: [0.6, 0.75, 0.85, 1.0, 1.15, 1.25, 1.5] as const,

  /** Bhagavad-gita structure */
  gitaTotalChapters: 18,
  gitaTotalVerses: 700,
  vedabaseBaseUrl: "https://vedabase.io/en/library/bg",

  /** Audio registry — never hardcode copyrighted binaries; URLs are pluggable */
  audioTracks: {
    prabhupadaJapa: process.env.NEXT_PUBLIC_GITAMALA_AUDIO_PRABHUPADA ?? "",
    kirtanLoop: process.env.NEXT_PUBLIC_GITAMALA_AUDIO_KIRTAN ?? "",
    tanpuraDrone: process.env.NEXT_PUBLIC_GITAMALA_AUDIO_TANPURA ?? "",
    templeBell: process.env.NEXT_PUBLIC_GITAMALA_AUDIO_BELL ?? "",
  },
} as const;

export type AppConfig = typeof APP_CONFIG;
