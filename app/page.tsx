"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Gauge,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LandingHero, type GlobalStats } from "@/components/LandingHero";
import { useGitaMalaSession } from "@/hooks/useGitaMalaSession";
import { fetchGlobalStats } from "@/lib/sync-service";

export default function HomePage() {
  const session = useGitaMalaSession();
  const [globalStats, setGlobalStats] = useState<GlobalStats | undefined>();

  useEffect(() => {
    let active = true;
    void (async () => {
      const stats = await fetchGlobalStats();
      if (active && stats) setGlobalStats(stats);
    })();
    return () => {
      active = false;
    };
  }, [session.refreshTick]);

  const effectiveTodayRounds =
    session.myTodayRounds !== null
      ? Math.max(session.myTodayRounds, session.localTodayRounds)
      : session.localTodayRounds;

  const effectiveStreak =
    session.serverStreaks.current !== null
      ? session.serverStreaks.current
      : session.localStreakCount;

  const destinationCards = [
    {
      href: "/studio",
      eyebrow: "Tulsi Mala",
      title: "Chant Studio",
      description:
        "Interactive 108-bead mala with bell chime, phone vibration, auto-pace, and stop-session summary.",
      meta:
        effectiveTodayRounds > 0
          ? `${effectiveTodayRounds} ${effectiveTodayRounds === 1 ? "round" : "rounds"} today`
          : null,
      Icon: Sparkles,
      accent: "text-temple-gold",
    },
    {
      href: "/rooms",
      eyebrow: "Guided Paces",
      title: "Practice Rooms",
      description:
        "Choose a calm cadence preset for Maṅgala Ārati, 16-round vows, or slow beginner practice.",
      meta: null,
      Icon: Gauge,
      accent: "text-temple-teal",
    },
    {
      href: "/gita",
      eyebrow: "18 Chapters · 700 Verses",
      title: "Gītā Tracker",
      description:
        "Track reading, study, memorization, and bookmarks chapter by chapter with links to vedabase.io.",
      meta: null,
      Icon: BookOpen,
      accent: "text-temple-celestial",
    },
    {
      href: "/calendar",
      eyebrow: "Consistency",
      title: "Sādhana Calendar",
      description:
        "Inspect any day, log rounds or naam japa manually, delete mistakes accurately, and share day cards.",
      meta: effectiveStreak > 0 ? `${effectiveStreak}d streak` : null,
      Icon: Calendar,
      accent: "text-temple-emerald",
    },
    {
      href: "/sangha",
      eyebrow: "Community",
      title: "Sangha Boards",
      description:
        "View honest community boards and inspect public member calendars when devotees enable sharing.",
      meta: null,
      Icon: Award,
      accent: "text-temple-gold",
    },
  ] as const;

  return (
    <AppShell session={session}>
      <LandingHero stats={globalStats} gitaHref="/gita" />

      <div className="divider-brass mx-auto max-w-5xl" aria-hidden="true" />

      <section
        aria-label="Explore GitaMala sections"
        className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12"
      >
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
              Sanctuary Sections
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
              Explore Your Practice
            </h2>
          </div>
          <p className="text-xs text-ink-muted">
            Each section lives on its own focused page.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {destinationCards.map((card) => {
            const Icon = card.Icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="surface-plaque group flex flex-col justify-between rounded-2xl border-temple-brass/50 p-5 transition-all duration-hover ease-meditative hover:-translate-y-0.5 hover:border-temple-gold"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-temple-divider bg-temple-walnut/60">
                      <Icon className={`h-4 w-4 ${card.accent}`} aria-hidden="true" />
                    </span>
                    {card.meta && (
                      <span className="tabular-counter rounded-full border border-temple-brass/50 bg-temple-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-temple-gold">
                        {card.meta}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted">
                    {card.eyebrow}
                  </p>
                  <h3 className="mt-0.5 font-display text-lg font-medium text-ink-primary group-hover:text-temple-gold">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    {card.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-temple-gold">
                  Open page
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
