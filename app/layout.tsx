import type { Metadata, Viewport } from "next";
import {
  Cinzel,
  Cormorant_Garamond,
  EB_Garamond,
  Noto_Serif_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { APP_CONFIG } from "@/lib/app-config";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { StandaloneBackGuard } from "@/components/StandaloneBackGuard";
import "./globals.css";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cinzel",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const devanagari = Noto_Serif_Devanagari({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-devanagari",
  display: "swap",
});

const ebGaramond = EB_Garamond({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${APP_CONFIG.name} — ${APP_CONFIG.tagline}`,
    template: `%s · ${APP_CONFIG.name}`,
  },
  description:
    "A calm sanctuary to chant daily japa on natural Tulsi beads, track Bhagavad-gita As It Is across all 18 chapters (700 verses), and share daily sadhana cards.",
  applicationName: APP_CONFIG.name,
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_CONFIG.shortName,
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#120E0B" },
    { media: "(prefers-color-scheme: light)", color: "#FAF3E3" },
  ],
};

const fontVariables = [
  cinzel.variable,
  cormorant.variable,
  devanagari.variable,
  ebGaramond.variable,
  plusJakarta.variable,
].join(" ");

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fontVariables} dark`}
      data-theme="dark"
      suppressHydrationWarning
    >
      <body className="font-body antialiased">
        {children}
        <PwaInstallPrompt />
        <StandaloneBackGuard />
      </body>
    </html>
  );
}
