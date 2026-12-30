"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Flame,
  Globe,
  Trophy,
} from "lucide-react";
import {
  computeStreaksFromDateKeys,
  getLocalAllTimeStats,
  getLocalDateKey,
  getLocalMonthCalendarMap,
  type CalendarDayCell,
} from "@/lib/daily-summary";
import { fetchMyMonthCalendar } from "@/lib/sync-service";
import type { VerseProgressMap } from "@/components/GitaTrackerGrid";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export interface SadhanaCalendarProps {
  /** Signed-in Supabase user ID (null in guest/offline mode) */
  userId?: string | null;
  /** Optional live Gītā progress map */
  gitaProgress?: VerseProgressMap;
  /** Target daily rounds (default 16) */
  dailySankalpaGoal?: number;
  /** Whether Personal Devotional Mode is active */
  privateMode?: boolean;
  /** Whether public calendar & share links are enabled */
  publicCalendarEnabled?: boolean;
  onPublicCalendarToggle?: (enabled: boolean) => void;
  /** Server-recalculated streak overrides when signed in */
  serverCurrentStreak?: number | null;
  serverLongestStreak?: number | null;
  /** Fired when user taps any day cell */
  onSelectDate?: (dateKey: string) => void;
  /** Revision counter bumped on insert/delete so calendar refreshes immediately */
  revision?: number;
  /** Read-only public member calendar override (used inside Sangha preview modal) */
  readOnlyCells?: Record<string, { rounds: number; naamCount: number }>;
  readOnlyTitle?: string;
}

function makeMonthGrid(year: number, monthIndex0: number): Array<string | null> {
  const firstDay = new Date(year, monthIndex0, 1).getDay();
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const cells: Array<string | null> = [];

  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(
      `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    );
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function SadhanaCalendar({
  userId = null,
  gitaProgress,
  dailySankalpaGoal = 16,
  privateMode = false,
  publicCalendarEnabled = true,
  onPublicCalendarToggle,
  serverCurrentStreak = null,
  serverLongestStreak = null,
  onSelectDate,
  revision = 0,
  readOnlyCells,
  readOnlyTitle,
}: SadhanaCalendarProps) {
  const todayKey = getLocalDateKey();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [cells, setCells] = useState<Record<string, CalendarDayCell>>({});
  const [localStreaks, setLocalStreaks] = useState({
    currentStreak: 0,
    longestStreak: 0,
    totalActiveDays: 0,
  });

  const isReadOnly = Boolean(readOnlyCells);

  // Merge local month map with Supabase month aggregation when signed in
  useEffect(() => {
    if (isReadOnly && readOnlyCells) {
      const mapped: Record<string, CalendarDayCell> = {};
      for (const [k, v] of Object.entries(readOnlyCells)) {
        mapped[k] = {
          dateKey: k,
          rounds: v.rounds,
          naamCount: v.naamCount,
          durationSeconds: 0,
          textsRead: 0,
          entryCount: v.naamCount > 0 || v.rounds > 0 ? 1 : 0,
        };
      }
      setCells(mapped);
      setLocalStreaks(computeStreaksFromDateKeys(Object.keys(readOnlyCells)));
      return;
    }

    const localMap = getLocalMonthCalendarMap(viewYear, viewMonth, gitaProgress);
    setCells(localMap);
    setLocalStreaks(getLocalAllTimeStats().streaks);

    if (!userId) return;
    let active = true;
    void (async () => {
      const remoteDays = await fetchMyMonthCalendar(userId, viewYear, viewMonth + 1);
      if (!active || !remoteDays) return;

      const merged: Record<string, CalendarDayCell> = { ...localMap };
      for (const r of remoteDays) {
        const existing = merged[r.day_date];
        if (!existing) {
          merged[r.day_date] = {
            dateKey: r.day_date,
            rounds: r.rounds,
            naamCount: r.naam_count,
            durationSeconds: r.duration_seconds,
            textsRead: 0,
            entryCount: r.entry_count,
          };
        } else {
          // Prefer authoritative remote rounds after deletes/edits across devices
          merged[r.day_date] = {
            ...existing,
            rounds: r.rounds,
            naamCount: Math.max(r.naam_count, existing.naamCount),
            durationSeconds: Math.max(r.duration_seconds, existing.durationSeconds),
            entryCount: Math.max(r.entry_count, existing.entryCount),
          };
        }
      }
      setCells(merged);
    })();

    return () => {
      active = false;
    };
  }, [viewYear, viewMonth, userId, gitaProgress, revision, isReadOnly, readOnlyCells]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "long",
        year: "numeric",
      }).format(new Date(viewYear, viewMonth, 1)),
    [viewYear, viewMonth]
  );

  const gridCells = useMemo(
    () => makeMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthlyTotals = useMemo(() => {
    let rounds = 0;
    let naam = 0;
    let activeDays = 0;
    for (const c of Object.values(cells)) {
      if (c.rounds > 0 || c.naamCount > 0) {
        rounds += c.rounds;
        naam += c.naamCount;
        activeDays += 1;
      }
    }
    return { rounds, naam, activeDays };
  }, [cells]);

  const displayedCurrentStreak =
    serverCurrentStreak !== null ? serverCurrentStreak : localStreaks.currentStreak;
  const displayedLongestStreak =
    serverLongestStreak !== null ? serverLongestStreak : localStreaks.longestStreak;

  const isCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (isCurrentMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  const content = (
    <div className={isReadOnly ? "" : "surface-plaque mt-6 rounded-2xl border-temple-brass/50 p-4 sm:p-6"}>
      {/* Calendar Header & Month Nav */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-temple-divider bg-temple-walnut/50 text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="min-w-[155px] text-center font-display text-lg font-semibold text-ink-primary">
            {monthLabel}
          </h3>
          <button
            type="button"
            onClick={goNextMonth}
            disabled={isCurrentMonth}
            aria-label="Next month"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-temple-divider bg-temple-walnut/50 text-ink-secondary hover:border-temple-gold hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={goToday}
              className="btn-brass-ghost min-h-[36px] rounded-xl px-3 text-xs font-medium text-temple-gold"
            >
              Today
            </button>
          )}
        </div>

        {/* Streak Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {displayedCurrentStreak > 0 && (
            <span className="tabular-counter inline-flex items-center gap-1.5 rounded-full border border-temple-vermilion/50 bg-temple-vermilion/15 px-3 py-1 font-medium text-ink-primary">
              <Flame className="h-3.5 w-3.5 text-temple-vermilion" aria-hidden="true" />
              {displayedCurrentStreak}d current
            </span>
          )}
          {displayedLongestStreak > 0 && (
            <span className="tabular-counter inline-flex items-center gap-1.5 rounded-full border border-temple-gold/50 bg-temple-gold/10 px-3 py-1 font-medium text-temple-gold">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              {displayedLongestStreak}d longest
            </span>
          )}
          {monthlyTotals.activeDays > 0 && (
            <span className="tabular-counter rounded-full border border-temple-divider bg-temple-walnut/50 px-3 py-1 text-ink-secondary">
              {monthlyTotals.rounds} rounds this month
            </span>
          )}
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium uppercase tracking-[0.1em] text-ink-muted sm:gap-2">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Month Grid */}
      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:gap-2">
        {gridCells.map((dateKey, idx) => {
          if (!dateKey) {
            return <div key={`empty-${idx}`} className="aspect-square" />;
          }

          const dayNum = Number(dateKey.slice(8, 10));
          const cell = cells[dateKey];
          const rounds = cell?.rounds ?? 0;
          const naam = cell?.naamCount ?? 0;
          const texts = cell?.textsRead ?? 0;
          const isToday = dateKey === todayKey;
          const isFuture = dateKey > todayKey;
          const hasActivity = rounds > 0 || naam > 0;
          const metTarget = rounds >= dailySankalpaGoal;

          let toneClass =
            "border-temple-divider/60 bg-temple-walnut/35 text-ink-secondary hover:border-temple-brass";
          if (metTarget) {
            toneClass =
              "border-temple-gold/80 bg-temple-gold/20 text-ink-primary hover:border-temple-gold shadow-temple-card";
          } else if (hasActivity) {
            toneClass =
              "border-temple-emerald/60 bg-temple-emerald/15 text-ink-primary hover:border-temple-emerald";
          } else if (texts > 0) {
            toneClass =
              "border-temple-teal/60 bg-temple-teal/15 text-ink-primary hover:border-temple-teal";
          }

          return (
            <button
              key={dateKey}
              type="button"
              disabled={isFuture}
              onClick={() => onSelectDate?.(dateKey)}
              aria-label={`${dateKey}: ${rounds} rounds, ${naam} naam japa`}
              className={`relative flex aspect-square min-h-[44px] flex-col items-center justify-center rounded-xl border p-1 transition-all duration-hover ease-meditative focus-visible:outline-2 focus-visible:outline-temple-gold disabled:cursor-default disabled:opacity-35 sm:min-h-[60px] ${toneClass} ${
                isToday ? "ring-2 ring-temple-gold/70 ring-offset-1 ring-offset-temple-rosewood" : ""
              }`}
            >
              <span className="tabular-counter text-[11px] font-medium leading-none sm:text-xs">
                {dayNum}
              </span>
              {hasActivity ? (
                <span
                  className={`tabular-counter mt-1 text-[10px] font-semibold leading-none sm:text-xs ${
                    metTarget ? "text-temple-gold" : "text-temple-emerald"
                  }`}
                >
                  {rounds > 0 ? `${rounds}r` : `${naam}`}
                </span>
              ) : texts > 0 ? (
                <span
                  className="mt-1 h-1.5 w-1.5 rounded-full bg-temple-teal"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-temple-divider/60 pt-3.5 text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-temple-divider/70 bg-temple-walnut/40" />
            Rest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-temple-emerald/70 bg-temple-emerald/20" />
            Chanted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-temple-gold/80 bg-temple-gold/25" />
            {dailySankalpaGoal}+ rounds
          </span>
        </div>

        {!isReadOnly && (
          <span>
            {privateMode ? (
              <span className="inline-flex items-center gap-1 text-temple-gold">
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Private mode — calendar &amp; streaks hidden publicly
              </span>
            ) : (
              onPublicCalendarToggle && (
                <button
                  type="button"
                  onClick={() => onPublicCalendarToggle(!publicCalendarEnabled)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-temple-divider px-2.5 py-1 text-[11px] text-ink-secondary hover:border-temple-gold hover:text-temple-gold"
                >
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  {publicCalendarEnabled
                    ? "Public Day Links: On"
                    : "Public Day Links: Off"}
                </button>
              )
            )}
          </span>
        )}
      </div>
    </div>
  );

  if (isReadOnly) {
    return (
      <div>
        {readOnlyTitle && (
          <p className="mb-3 font-display text-sm font-medium text-ink-primary">
            {readOnlyTitle}
          </p>
        )}
        {content}
      </div>
    );
  }

  return (
    <section
      id="sadhana-calendar"
      aria-label="Sādhana Calendar and Streaks"
      className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
            Consistency &amp; Reflection
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
            Sādhana Calendar
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Tap any day to review entries, delete mistakes with full recalculation, or share that day’s card.
          </p>
        </div>
      </div>

      {content}
    </section>
  );
}
