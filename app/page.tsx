"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, Gauge, Moon, Share2, Sparkles, Sun, User } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import { AuthModal, type AuthUserInfo } from "@/components/AuthModal";
import { DailySummaryModal } from "@/components/DailySummaryModal";
import { LandingHero, type GlobalStats } from "@/components/LandingHero";
import { LiveChantRooms } from "@/components/LiveChantRooms";
import {
  GitaTrackerGrid,
  type VerseProgressMap,
} from "@/components/GitaTrackerGrid";
import {
  SanghaLeaderboard,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type SanghaGroupEntry,
} from "@/components/SanghaLeaderboard";
import {
  bulkUpsertGitaVerses,
  fetchGitaProgress,
  fetchGlobalStats,
  fetchLeaderboard,
  fetchMyTodayRounds,
  fetchSanghaGroups,
  recordJapaSession,
  syncGuestDataToSupabase,
  upsertGitaVerse,
} from "@/lib/sync-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const THEME_STORAGE_KEY = "gitamala:theme";

function PeacockCrestIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="rgb(var(--accent-teal) / 0.25)"
        stroke="rgb(var(--accent-gold))"
        strokeWidth="1.4"
      />
      <ellipse cx="16" cy="15" rx="6.5" ry="8.5" fill="rgb(var(--accent-cobalt))" />
      <ellipse cx="16" cy="16" rx="3" ry="4" fill="#0B132B" />
      <circle cx="14.7" cy="14.4" r="0.9" fill="#FFF3D6" />
    </svg>
  );
}

export default function HomePage() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [globalStats, setGlobalStats] = useState<GlobalStats | undefined>();
  const [gitaProgress, setGitaProgress] = useState<VerseProgressMap | undefined>();
  const [boardEntries, setBoardEntries] = useState<LeaderboardEntry[]>([]);
  const [groupEntries, setGroupEntries] = useState<SanghaGroupEntry[]>([]);
  const [period, setPeriod] = useState<LeaderboardPeriod>("daily");
  const [shareOpen, setShareOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [myTodayRounds, setMyTodayRounds] = useState<number | null>(null);
  const [myDisplayName, setMyDisplayName] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  // Restore saved theme (Vrindavan Sandhya dark / Sacred Parchment light)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.classList.toggle("dark", saved === "dark");
        document.documentElement.classList.toggle("light", saved === "light");
        document.documentElement.setAttribute("data-theme", saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Listen for Google/Email auth changes and auto-sync local progress on sign-in
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setRefreshTick((n) => n + 1);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Sync queued guest records and load initial Supabase data
  useEffect(() => {
    let active = true;
    void (async () => {
      await syncGuestDataToSupabase();
      const [stats, gita] = await Promise.all([
        fetchGlobalStats(),
        fetchGitaProgress(),
      ]);
      if (!active) return;
      if (stats) setGlobalStats(stats);
      if (gita) setGitaProgress(gita);

      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user && active) {
          const [todayR, profileRes] = await Promise.all([
            fetchMyTodayRounds(user.id),
            supabase
              .from("profiles")
              .select("display_name")
              .eq("id", user.id)
              .maybeSingle(),
          ]);
          const resolvedName =
            profileRes.data?.display_name ||
            (typeof user.user_metadata?.full_name === "string"
              ? user.user_metadata.full_name
              : user.email?.split("@")[0] ?? "Devotee");

          if (active) {
            setAuthUser({
              id: user.id,
              email: user.email ?? null,
              displayName: resolvedName,
            });
            setMyDisplayName(resolvedName);
            if (todayR !== null) setMyTodayRounds(todayR);
          }
        } else if (active) {
          setAuthUser(null);
          setMyTodayRounds(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  // Load leaderboard & sangha group rankings whenever selected period changes
  useEffect(() => {
    let active = true;
    void (async () => {
      const [devs, groups] = await Promise.all([
        fetchLeaderboard(period),
        fetchSanghaGroups(period),
      ]);
      if (!active) return;
      if (devs) setBoardEntries(devs);
      if (groups) setGroupEntries(groups);
    })();
    return () => {
      active = false;
    };
  }, [period]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-screen pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8">
      {/* Top Navbar — minimal, safe-area aware for mobile */}
      <header className="pt-safe sticky top-0 z-40 border-b border-temple-divider/80 bg-temple-walnut/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-3 sm:px-6 2xl:max-w-7xl">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <PeacockCrestIcon />
            <span className="font-display text-base font-semibold tracking-[0.04em] text-ink-primary sm:text-lg">
              {APP_CONFIG.name}
            </span>
          </Link>

          <nav
            className="hidden items-center gap-4 text-sm text-ink-secondary md:flex lg:gap-6"
            aria-label="Primary"
          >
            <a
              href="#chant-rooms"
              className="whitespace-nowrap transition-colors hover:text-temple-gold"
            >
              Practice Rooms
            </a>
            <a
              href="#gita-tracker"
              className="whitespace-nowrap transition-colors hover:text-temple-gold"
            >
              Gītā Tracker
            </a>
            <a
              href="#sangha-board"
              className="whitespace-nowrap transition-colors hover:text-temple-gold"
            >
              Sangha Boards
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              aria-label={authUser ? `Account: ${authUser.displayName}` : "Sign in"}
              title={authUser ? `Signed in as ${authUser.displayName}` : "Sign in with Google or Email"}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 px-2.5 text-xs font-medium text-ink-primary hover:border-temple-gold"
            >
              {authUser ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-temple-gold/20 font-display text-[11px] font-semibold text-temple-gold">
                  {authUser.displayName.charAt(0).toUpperCase()}
                </span>
              ) : (
                <User className="h-4 w-4 text-temple-gold" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share daily progress card"
              title="Share today's summary card"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 text-temple-gold hover:border-temple-gold"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${
                theme === "dark"
                  ? "Sacred Parchment light"
                  : "Vrindavan Sandhya dark"
              } theme`}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 text-temple-gold hover:border-temple-gold"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link
              href="/studio"
              className="btn-pitambara hidden min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Chant Now
            </Link>
          </div>
        </div>
      </header>

      <main>
        <LandingHero stats={globalStats} />

        <div className="divider-brass mx-auto max-w-5xl" aria-hidden="true" />

        <LiveChantRooms />

        <div className="divider-brass mx-auto max-w-5xl" aria-hidden="true" />

        <GitaTrackerGrid
          initialProgress={gitaProgress}
          onVerseUpdate={(entry) => {
            setGitaProgress((prev) =>
              prev ? { ...prev, [entry.verse_id]: entry } : prev
            );
            void upsertGitaVerse(entry);
          }}
          onBulkChapterUpdate={(entries) => {
            setGitaProgress((prev) => {
              if (!prev) return prev;
              const next = { ...prev };
              for (const entry of entries) next[entry.verse_id] = entry;
              return next;
            });
            void bulkUpsertGitaVerses(entries);
          }}
        />

        <div className="divider-brass mx-auto max-w-5xl" aria-hidden="true" />

        <SanghaLeaderboard
          entries={boardEntries}
          groupEntries={groupEntries}
          onPeriodChange={setPeriod}
          onManualLog={(payload) => void recordJapaSession(payload)}
          onLocalDataChanged={(todayRounds) => setMyTodayRounds(todayRounds)}
        />
      </main>

      <footer className="mt-12 border-t border-temple-divider/70 px-4 py-8 text-center text-xs text-ink-muted">
        <p className="font-display tracking-[0.06em] text-ink-secondary">
          {APP_CONFIG.name}
        </p>
        <p className="mt-1">
          Verse references link to{" "}
          <a
            href="https://vedabase.io/en/library/bg/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-temple-gold hover:underline"
          >
            vedabase.io
          </a>
          .
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px]">
          <Link href="/privacy" className="transition-colors hover:text-temple-gold">
            Privacy Policy
          </Link>
          <span aria-hidden="true" className="text-temple-divider">
            ·
          </span>
          <Link href="/terms" className="transition-colors hover:text-temple-gold">
            Terms of Service
          </Link>
        </div>
      </footer>

      {/* Mobile Bottom Tab Navigation — 4 balanced thumb targets + safe-area */}
      <nav
        aria-label="Mobile quick navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-temple-divider bg-temple-walnut/95 backdrop-blur-md md:hidden"
      >
        <Link
          href="/studio"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-temple-gold active:bg-temple-elevated/60"
        >
          <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
          Japa
        </Link>
        <a
          href="#chant-rooms"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] text-ink-secondary active:bg-temple-elevated/60"
        >
          <Gauge className="h-[18px] w-[18px]" aria-hidden="true" />
          Rooms
        </a>
        <a
          href="#gita-tracker"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] text-ink-secondary active:bg-temple-elevated/60"
        >
          <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
          Gītā
        </a>
        <a
          href="#sangha-board"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] text-ink-secondary active:bg-temple-elevated/60"
        >
          <Award className="h-[18px] w-[18px]" aria-hidden="true" />
          Sangha
        </a>
      </nav>
      <DailySummaryModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        serverTodayRounds={myTodayRounds}
        gitaProgress={gitaProgress}
        defaultTheme={theme}
        defaultName={myDisplayName}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={authUser}
        onAuthChanged={() => setRefreshTick((n) => n + 1)}
      />
    </div>
  );
}
