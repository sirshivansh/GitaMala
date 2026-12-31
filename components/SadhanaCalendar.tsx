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
  /** Optional currently selected date key (for crisp active cell state) */
  selectedDateKey?: string | null;
  /** Fired when user taps any day cell */
  onSelectDate?: (dateKey: string) => void;
  /** Revision counter bumped on insert/delete so calendar refreshes immediately */
  revision?: number;
  /** Read-only public member calendar override (used inside Sangha preview modal) */
  readOnlyCells?: Record<string, { rounds: number; naamCount: number }>;
  readOnlyTitle?: string;
}

/**
 * Always returns 42 slots (6 fixed week rows) so toggling between months
 * produces ZERO vertical layout shift.
 */
function makeFixedMonthGrid(
  year: number,
  monthIndex0: number
): Array<string | null> {
  const firstDay = new Date(year, monthIndex0, 1).getDay();
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const cells: Array<string | null> = [];

  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(
      `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    );
  }
  while (cells.length < 42) cells.push(null);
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
  selectedDateKey = null,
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

  const monthLabelShort = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        month: "short",
        year: "numeric",
      }).format(new Date(viewYear, viewMonth, 1)),
    [viewYear, viewMonth]
  );

  const gridCells = useMemo(
    () => makeFixedMonthGrid(viewYear, viewMonth),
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

  const monthlySummaryLabel =
    monthlyTotals.rounds > 0
      ? `${monthlyTotals.rounds} ${monthlyTotals.rounds === 1 ? "round" : "rounds"}`
      : monthlyTotals.naam > 0
      ? `${monthlyTotals.naam} naam`
      : "No rounds yet";

  const partialLegendLabel =
    dailySankalpaGoal > 1 ? `1–${dailySankalpaGoal - 1}` : "1+";

  const card = (
    <div className="surface-plaque mx-auto w-full max-w-[460px] rounded-2xl border-temple-brass/55 p-3.5 sm:p-5">
      {/* Row 1: Month Navigation + Monthly Rounds Summary */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-temple-divider bg-temple-walnut/50 text-ink-secondary transition-colors hover:border-temple-gold hover:text-ink-primary sm:h-9 sm:w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="min-w-[74px] text-center font-display text-sm font-semibold tracking-[0.02em] text-ink-primary sm:min-w-[144px] sm:text-base">
            <span className="sm:hidden">{monthLabelShort}</span>
            <span className="hidden sm:inline">{monthLabel}</span>
          </h3>
          <button
            type="button"
            onClick={goNextMonth}
            disabled={isCurrentMonth}
            aria-label="Next month"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-temple-divider bg-temple-walnut/50 text-ink-secondary transition-colors hover:border-temple-gold hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-temple-brass/60 bg-temple-walnut/40 px-2 py-1 text-[11px] font-medium text-temple-gold hover:border-temple-gold"
            >
              Today
            </button>
          )}
          <span className="tabular-counter whitespace-nowrap rounded-lg border border-temple-divider/80 bg-temple-walnut/45 px-2 py-1 text-[11px] font-medium text-ink-secondary sm:px-2.5">
            {monthlySummaryLabel}
          </span>
        </div>
      </div>

      {/* Compact Weekday Labels */}
      <div className="mt-3.5 grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted sm:gap-1.5 sm:tracking-[0.08em]">
        {WEEKDAYS.map((day) => (
          <div key={day} className="py-0.5">
            {day}
          </div>
        ))}
      </div>

      {/* Fixed 6-Row Compact Grid (Zero Layout Shift Across Months) */}
      <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-1.5">
        {gridCells.map((dateKey, idx) => {
          if (!dateKey) {
            return (
              <div
                key={`empty-${idx}`}
                className="h-[42px] sm:h-[46px]"
                aria-hidden="true"
              />
            );
          }

          const dayNum = Number(dateKey.slice(8, 10));
          const cell = cells[dateKey];
          const rounds = cell?.rounds ?? 0;
          const naam = cell?.naamCount ?? 0;
          const texts = cell?.textsRead ?? 0;
          const isToday = dateKey === todayKey;
          const isSelected = selectedDateKey === dateKey;
          const isFuture = dateKey > todayKey;
          const hasActivity = rounds > 0 || naam > 0;
          const metTarget = rounds >= dailySankalpaGoal;

          let toneClass =
            "border-temple-divider/45 bg-temple-walnut/30 text-ink-secondary hover:border-temple-brass/70";
          if (metTarget) {
            toneClass =
              "border-temple-gold/80 bg-temple-gold/15 text-ink-primary hover:border-temple-gold";
          } else if (hasActivity) {
            toneClass =
              "border-temple-emerald/60 bg-temple-emerald/15 text-ink-primary hover:border-temple-emerald";
          } else if (texts > 0) {
            toneClass =
              "border-temple-teal/55 bg-temple-teal/15 text-ink-primary hover:border-temple-teal";
          }

          const ringClass = isSelected
            ? "ring-2 ring-temple-gold"
            : isToday
            ? "ring-1 ring-temple-gold/80"
            : "";

          return (
            <button
              key={dateKey}
              type="button"
              disabled={isFuture}
              onClick={() => onSelectDate?.(dateKey)}
              aria-label={`${dateKey}: ${rounds} rounds, ${naam} naam japa`}
              aria-pressed={isSelected || undefined}
              className={`relative flex h-[42px] flex-col items-center justify-center rounded-lg border transition-colors duration-hover focus-visible:outline-2 focus-visible:outline-temple-gold disabled:cursor-default disabled:opacity-30 sm:h-[46px] sm:rounded-xl ${toneClass} ${ringClass}`}
            >
              <span
                className={`tabular-counter text-[12px] leading-none sm:text-[13px] ${
                  isToday || hasActivity ? "font-semibold" : "font-medium"
                }`}
              >
                {dayNum}
              </span>

              {/* Fixed-height micro-indicator slot — never wraps or inflates row height */}
              <span className="mt-1 flex h-[10px] items-center justify-center leading-none">
                {rounds > 0 ? (
                  <span
                    className={`tabular-counter whitespace-nowrap text-[9px] font-semibold leading-none ${
                      metTarget ? "text-temple-gold" : "text-temple-emerald"
                    }`}
                  >
                    {rounds}r
                  </span>
                ) : naam > 0 ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-temple-emerald"
                    aria-hidden="true"
                  />
                ) : texts > 0 ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-temple-teal"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Legend & Privacy / Share Toggle Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-temple-divider/55 pt-2.5 text-[11px] text-ink-muted">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-temple-divider/60 bg-temple-walnut/35" />
            0
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-temple-emerald/70 bg-temple-emerald/20" />
            {partialLegendLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-temple-gold/80 bg-temple-gold/25" />
            {dailySankalpaGoal}+
          </span>
        </div>

        {!isReadOnly && (
          <span>
            {privateMode ? (
              <span className="inline-flex items-center gap-1 text-temple-gold">
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                Private
              </span>
            ) : (
              onPublicCalendarToggle && (
                <button
                  type="button"
                  onClick={() => onPublicCalendarToggle(!publicCalendarEnabled)}
                  className="inline-flex items-center gap-1 rounded-md border border-temple-divider/80 px-2 py-0.5 text-[10px] font-medium text-ink-secondary transition-colors hover:border-temple-gold hover:text-temple-gold"
                >
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  {publicCalendarEnabled ? "Public links: On" : "Public links: Off"}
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
          <p className="mb-3 text-center font-display text-sm font-medium text-ink-primary">
            {readOnlyTitle}
          </p>
        )}
        {card}
      </div>
    );
  }

  return (
    <section
      id="sadhana-calendar"
      aria-label="Sādhana Calendar and Streaks"
      className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-10 pt-5 sm:px-6 sm:pb-12 sm:pt-6"
    >
      <div className="mx-auto max-w-[460px] text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
          Consistency &amp; Reflection
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
          Sādhana Calendar
        </h2>
        <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
          Tap any day to inspect entries or share a card.
        </p>

        {/* Compact Streak Pills (hidden when 0 — zero fake metrics) */}
        {(displayedCurrentStreak > 0 || displayedLongestStreak > 0) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
            {displayedCurrentStreak > 0 && (
              <span className="tabular-counter inline-flex items-center gap-1 rounded-full border border-temple-vermilion/50 bg-temple-vermilion/15 px-2.5 py-0.5 font-medium text-ink-primary">
                <Flame
                  className="h-3 w-3 text-temple-vermilion"
                  aria-hidden="true"
                />
                {displayedCurrentStreak}d streak
              </span>
            )}
            {displayedLongestStreak > 0 && (
              <span className="tabular-counter inline-flex items-center gap-1 rounded-full border border-temple-gold/50 bg-temple-gold/10 px-2.5 py-0.5 font-medium text-temple-gold">
                <Trophy className="h-3 w-3" aria-hidden="true" />
                {displayedLongestStreak}d best
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-5">{card}</div>
    </section>
  );
}
