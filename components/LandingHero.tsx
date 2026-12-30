"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import { ArrowRight, BookOpen, Globe, Radio, Sparkles, Users } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

export interface GlobalStats {
  today_rounds: number;
  all_time_rounds: number;
  total_devotees: number;
  active_chant_rooms: number;
}

export interface LandingHeroProps {
  /** Real aggregated counts fetched from Supabase; undefined hides the stats row */
  stats?: GlobalStats;
  /** Real count of currently connected Supabase Realtime participants */
  liveDevoteesNow?: number;
  /** Real count of rooms that currently have active connected participants */
  activeConnectedRooms?: number;
  /** Optional anchor or route override for the Gītā Study CTA */
  gitaHref?: string;
}

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(value)));
}

/**
 * Deterministic animated counter for dignified live stat presentation.
 */
function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplay(value);
      return;
    }

    const start = Math.max(0, Math.round(value * 0.88));
    const duration = 900;
    const t0 = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (value - start) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="tabular-counter">{formatCount(display)}</span>;
}

/**
 * Built-in dignified peacock feather and golden flute motif inside the
 * carved temple arch when no custom artwork URL is configured.
 */
function SacredArchPlaceholder() {
  return (
    <svg
      viewBox="0 0 360 460"
      className="h-full w-full"
      role="img"
      aria-label="Sacred golden flute and peacock feather motif inside a carved temple arch"
    >
      <defs>
        <radialGradient id="heroShyamaBg" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#1F2F56" />
          <stop offset="55%" stopColor="#141E36" />
          <stop offset="100%" stopColor="#120E0B" />
        </radialGradient>
        <radialGradient id="heroGoldenHalo" cx="50%" cy="40%" r="36%">
          <stop offset="0%" stopColor="#E6B84D" stopOpacity="0.42" />
          <stop offset="48%" stopColor="#E89C24" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#E6B84D" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="heroFluteGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#9E6E19" />
          <stop offset="35%" stopColor="#F0C764" />
          <stop offset="70%" stopColor="#D69E2E" />
          <stop offset="100%" stopColor="#8A5E14" />
        </linearGradient>
        <radialGradient id="heroPeacockEye" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0E1A36" />
          <stop offset="38%" stopColor="#1E4D92" />
          <stop offset="68%" stopColor="#1E6B6B" />
          <stop offset="88%" stopColor="#2F7D57" />
          <stop offset="100%" stopColor="#E6B84D" stopOpacity="0.65" />
        </radialGradient>
      </defs>

      <rect width="360" height="460" fill="url(#heroShyamaBg)" />
      <circle cx="180" cy="184" r="158" fill="url(#heroGoldenHalo)" />

      {/* Concentric Mandala Stipple Rings */}
      <circle
        cx="180"
        cy="184"
        r="116"
        fill="none"
        stroke="#E6B84D"
        strokeOpacity="0.34"
        strokeWidth="1"
        strokeDasharray="2 7"
      />
      <circle
        cx="180"
        cy="184"
        r="92"
        fill="none"
        stroke="#E6B84D"
        strokeOpacity="0.22"
        strokeWidth="0.9"
        strokeDasharray="4 5"
      />

      {/* Stylized Sacred Peacock Feather */}
      <g transform="translate(180 184) rotate(-18)">
        <path
          d="M 0 112 Q -8 30 0 -102"
          fill="none"
          stroke="#B88A32"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 0 -92 C -46 -64 -52 2 0 18 C 52 2 46 -64 0 -92 Z"
          fill="#1E6B6B"
          fillOpacity="0.65"
          stroke="#E6B84D"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <ellipse cx="0" cy="-42" rx="26" ry="33" fill="url(#heroPeacockEye)" />
        <ellipse cx="0" cy="-38" rx="10" ry="13" fill="#0B132B" />
        <circle cx="-3" cy="-42" r="2.2" fill="#FFF3D6" fillOpacity="0.7" />
        {[-34, -22, -10, 10, 22, 34].map((offset) => (
          <path
            key={offset}
            d={`M 0 -18 Q ${offset * 0.9} -42 ${offset * 1.45} -76`}
            fill="none"
            stroke="#72B594"
            strokeOpacity="0.35"
            strokeWidth="0.9"
          />
        ))}
      </g>

      {/* Tilak Subtle Emblem */}
      <path
        d="M 173 92 Q 180 112 187 92"
        fill="none"
        stroke="#FBF4E6"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Golden Bansuri Flute */}
      <g transform="translate(180 286) rotate(-14)">
        <rect
          x="-112"
          y="-7"
          width="224"
          height="14"
          rx="7"
          fill="url(#heroFluteGold)"
          stroke="#FFF3D6"
          strokeOpacity="0.35"
          strokeWidth="0.8"
        />
        <rect x="-82" y="-7.5" width="4" height="15" rx="1" fill="#B53E32" />
        <rect x="64" y="-7.5" width="4" height="15" rx="1" fill="#B53E32" />
        {[-44, -24, -4, 16, 36].map((x) => (
          <circle key={x} cx={x} cy="0" r="3" fill="#2A1C0A" />
        ))}
        <line x1="-80" y1="7" x2="-80" y2="28" stroke="#F2B705" strokeWidth="1.2" />
        <circle cx="-80" cy="30" r="3.2" fill="#F2B705" />
      </g>

      {/* Lotus Petals Base */}
      <g
        transform="translate(180 392)"
        fill="#E6B84D"
        fillOpacity="0.16"
        stroke="#E6B84D"
        strokeOpacity="0.48"
        strokeWidth="1"
      >
        <path d="M 0 -22 C -14 -4 -14 14 0 22 C 14 14 14 -4 0 -22 Z" />
        <path d="M -28 -10 C -34 8 -20 20 -4 22 C -8 6 -16 -6 -28 -10 Z" />
        <path d="M 28 -10 C 34 8 20 20 4 22 C 8 6 16 -6 28 -10 Z" />
        <path d="M -52 6 C -48 22 -30 24 -10 22 C -22 12 -36 4 -52 6 Z" />
        <path d="M 52 6 C 48 22 30 24 10 22 C 22 12 36 4 52 6 Z" />
      </g>

      <text
        x="180"
        y="430"
        textAnchor="middle"
        fill="#D4C3A3"
        fontSize="10.5"
        letterSpacing="2.4"
        fontFamily="Cinzel, Georgia, serif"
      >
        HARE KṚṢṆA MAHĀ-MANTRA
      </text>
    </svg>
  );
}

/**
 * Ornate Antique-Gold Carved Temple Arch Overlay with hanging miniature bells.
 */
function CarvedArchFrameOverlay() {
  const bellPositions = [
    { x: 96, y: 68 },
    { x: 136, y: 40 },
    { x: 224, y: 40 },
    { x: 264, y: 68 },
  ];

  return (
    <svg
      viewBox="0 0 360 460"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="templeArchBrass" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F0C764" />
          <stop offset="45%" stopColor="#B88A32" />
          <stop offset="100%" stopColor="#6D4C14" />
        </linearGradient>
      </defs>

      <path
        d="M 16 452 L 16 184 A 164 164 0 0 1 344 184 L 344 452"
        fill="none"
        stroke="url(#templeArchBrass)"
        strokeWidth="3"
      />
      <path
        d="M 24 452 L 24 184 A 156 156 0 0 1 336 184 L 336 452"
        fill="none"
        stroke="#E6B84D"
        strokeOpacity="0.48"
        strokeWidth="1"
      />
      <path
        d="M 32 452 L 32 184 A 148 148 0 0 1 328 184 L 328 452"
        fill="none"
        stroke="#B88A32"
        strokeOpacity="0.32"
        strokeWidth="0.9"
        strokeDasharray="3 5"
      />

      <g transform="translate(180 20)" fill="#E6B84D">
        <circle cx="0" cy="0" r="4" />
        <path d="M -10 10 L 0 2 L 10 10 Z" opacity="0.85" />
      </g>

      {bellPositions.map((b) => (
        <g key={`${b.x}-${b.y}`} transform={`translate(${b.x} ${b.y})`}>
          <line
            x1="0"
            y1="-12"
            x2="0"
            y2="2"
            stroke="#E6B84D"
            strokeWidth="1"
            opacity="0.85"
          />
          <path
            d="M -6 10 Q -5 2 0 1 Q 5 2 6 10 Z"
            fill="url(#templeArchBrass)"
            stroke="#FFF3D6"
            strokeOpacity="0.4"
            strokeWidth="0.5"
          />
          <circle cx="0" cy="11.5" r="1.4" fill="#F2B705" />
        </g>
      ))}

      <line
        x1="8"
        y1="452"
        x2="352"
        y2="452"
        stroke="url(#templeArchBrass)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export function LandingHero({
  stats,
  liveDevoteesNow = 0,
  activeConnectedRooms = 0,
  gitaHref = "#gita-tracker",
}: LandingHeroProps) {
  const [artFailed, setArtFailed] = useState(false);

  const hasCustomArtwork =
    Boolean(APP_CONFIG.heroArtworkUrl) &&
    !APP_CONFIG.heroArtworkUrl.includes("krishna-arch-placeholder") &&
    !artFailed;

  const visibleStatItems = [
    stats && stats.today_rounds > 0
      ? {
          key: "today",
          label: "Today",
          caption: "rounds offered",
          value: stats.today_rounds,
          icon: <Sparkles className="h-3.5 w-3.5 text-temple-gold" aria-hidden="true" />,
          valueClass: "text-temple-gold",
        }
      : null,
    stats && stats.all_time_rounds > 0
      ? {
          key: "all_time",
          label: "All-Time",
          caption: "rounds offered",
          value: stats.all_time_rounds,
          icon: <Globe className="h-3.5 w-3.5 text-temple-teal" aria-hidden="true" />,
          valueClass: "text-ink-primary",
        }
      : null,
    stats && stats.total_devotees > 0
      ? {
          key: "devotees",
          label: "Devotees",
          caption: "registered members",
          value: stats.total_devotees,
          icon: <Users className="h-3.5 w-3.5 text-temple-celestial" aria-hidden="true" />,
          valueClass: "text-ink-primary",
        }
      : null,
    activeConnectedRooms > 0
      ? {
          key: "live_rooms",
          label: "Live Rooms",
          caption: "with active participants",
          value: activeConnectedRooms,
          icon: <Radio className="h-3.5 w-3.5 text-temple-emerald" aria-hidden="true" />,
          valueClass: "text-temple-emerald",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <MotionConfig reducedMotion="user">
      <section className="relative mx-auto w-full max-w-6xl px-4 pb-10 pt-8 sm:px-6 lg:pb-16 lg:pt-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* LEFT: Regal Copy, Dual CTAs & Real-Only Counters */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: MEDITATIVE_EASE }}
            className="lg:col-span-7"
          >
            {liveDevoteesNow > 0 && (
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-temple-brass/60 bg-temple-rosewood/80 px-3.5 py-1.5 text-xs font-medium text-temple-gold">
                <span
                  className="h-2 w-2 animate-presence-pulse rounded-full bg-temple-emerald"
                  aria-hidden="true"
                />
                <span className="tabular-counter">
                  {formatCount(liveDevoteesNow)}{" "}
                  {liveDevoteesNow === 1 ? "devotee" : "devotees"} chanting live
                </span>
              </div>
            )}

            <h1 className="font-display text-[clamp(1.85rem,4.5vw,3.35rem)] font-semibold leading-[1.15] tracking-[0.03em] text-ink-primary">
              Offer Every Round.{" "}
              <span className="text-temple-gold">Walk the Gītā</span> Together.
            </h1>

            <p className="mt-4 max-w-xl font-editorial text-xl leading-relaxed text-ink-secondary sm:text-[1.35rem]">
              A quiet sanctuary to chant daily{" "}
              <span className="font-iast italic text-ink-primary">japa</span> on
              Tulsi beads, study{" "}
              <span className="italic text-ink-primary">
                Bhagavad-gītā As It Is
              </span>{" "}
              chapter by chapter, and keep steady{" "}
              <span className="font-iast italic text-ink-primary">sādhana</span>.
            </p>

            <p className="mt-3 font-sanskrit text-base text-temple-gold/90">
              हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥
            </p>

            {/* Primary Actions — full-width easy thumb taps on small phones */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
              <Link
                href="/studio"
                className="btn-pitambara inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold sm:w-auto"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Begin Japa Now
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <a
                href={gitaHref}
                className="btn-brass-ghost inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-6 text-sm font-medium sm:w-auto"
              >
                <BookOpen
                  className="h-4 w-4 text-temple-gold"
                  aria-hidden="true"
                />
                Gītā Study Tracker
              </a>
            </div>

            {/* Real-Only Stats Plaque (hidden entirely when all real values are 0) */}
            {visibleStatItems.length > 0 && (
              <div
                className="surface-plaque mt-9 grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl border-temple-brass/50 p-4 sm:grid-cols-[repeat(auto-fit,minmax(125px,1fr))] sm:p-5"
                aria-label="Devotional statistics"
              >
                {visibleStatItems.map((item) => (
                  <div key={item.key}>
                    <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
                      {item.icon}
                      {item.label}
                    </p>
                    <p
                      className={`mt-1 font-display text-2xl font-semibold ${item.valueClass}`}
                    >
                      <AnimatedCounter value={item.value} />
                    </p>
                    <p className="text-[11px] text-ink-muted">{item.caption}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* RIGHT: Carved Antique-Gold Temple Arch Artwork */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, delay: 0.1, ease: MEDITATIVE_EASE }}
            className="relative mx-auto w-full max-w-[min(78vw,320px)] sm:max-w-[340px] lg:col-span-5 lg:max-w-[395px]"
          >
            <div
              className="halo-stippled animate-halo-spin pointer-events-none absolute -inset-6 rounded-full"
              aria-hidden="true"
            />

            <div className="relative aspect-[36/46] w-full overflow-hidden rounded-b-2xl rounded-t-[180px] bg-temple-shyama shadow-arch-halo">
              {hasCustomArtwork ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={APP_CONFIG.heroArtworkUrl}
                  alt="Śrī Kṛṣṇa playing a golden flute under a temple arch"
                  className="h-full w-full object-cover object-top"
                  onError={() => setArtFailed(true)}
                />
              ) : (
                <SacredArchPlaceholder />
              )}

              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-temple-walnut/50 via-transparent to-transparent"
                aria-hidden="true"
              />

              <CarvedArchFrameOverlay />
            </div>
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
