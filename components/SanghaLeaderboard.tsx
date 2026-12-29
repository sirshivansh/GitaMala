"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertCircle,
  Award,
  Flame,
  Globe,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import { recordLocalDailyRound } from "@/lib/daily-summary";

export type LeaderboardPeriod = "daily" | "weekly" | "monthly" | "all_time";

/** Matches RPC: public.get_period_leaderboard(...) */
export interface LeaderboardEntry {
  rank: number | null;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  country_code: string | null;
  city: string | null;
  temple_group_name: string | null;
  period_rounds: number;
  total_rounds: number;
  current_streak: number;
  personal_devotional_mode: boolean;
}

/** Matches RPC: public.get_sangha_group_leaderboard(...) */
export interface SanghaGroupEntry {
  group_rank: number;
  group_id: string;
  group_name: string;
  temple_name: string | null;
  city: string | null;
  country_code: string | null;
  member_count: number;
  period_rounds: number;
}

export interface ManualLogPayload {
  mode: "quick_manual";
  is_manual_log: true;
  rounds_chanted: number;
  beads_per_round: number;
  note: string | null;
  integrity_flag: boolean;
  integrity_reason: string | null;
}

export interface SanghaLeaderboardProps {
  entries?: LeaderboardEntry[];
  groupEntries?: SanghaGroupEntry[];
  onManualLog?: (payload: ManualLogPayload) => void | Promise<void>;
  onPeriodChange?: (period: LeaderboardPeriod) => void;
}

const COUNTRY_NAMES: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  AU: "Australia",
  BR: "Brazil",
  DE: "Germany",
  CA: "Canada",
};

const SOFT_DAILY_MANUAL_WARN_THRESHOLD = 32;
const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function countryFlag(code: string | null): string {
  if (!code || code.length !== 2) return "";
  const upper = code.toUpperCase();
  return String.fromCodePoint(
    127397 + upper.charCodeAt(0),
    127397 + upper.charCodeAt(1)
  );
}

function formatNum(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(n)));
}

function getMilestoneBadge(
  totalRounds: number
): { label: string; dotClass: string } | null {
  if (totalRounds >= 5000)
    return { label: "5K+ Rounds", dotClass: "bg-temple-gold" };
  if (totalRounds >= 1000)
    return { label: "1K+ Rounds", dotClass: "bg-temple-emerald" };
  if (totalRounds >= 108)
    return { label: "108+ Rounds", dotClass: "bg-temple-teal" };
  return null;
}

export function SanghaLeaderboard({
  entries = [],
  groupEntries = [],
  onManualLog,
  onPeriodChange,
}: SanghaLeaderboardProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>("daily");
  const [view, setView] = useState<"devotees" | "groups">("devotees");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Manual Offline Log Modal state
  const [logOpen, setLogOpen] = useState<boolean>(false);
  const [manualRounds, setManualRounds] = useState<string>("4");
  const [manualNote, setManualNote] = useState<string>("");
  const [pledgeAccepted, setPledgeAccepted] = useState<boolean>(false);
  const [logFeedback, setLogFeedback] = useState<string | null>(null);

  const hasAnyRecords = entries.length > 0 || groupEntries.length > 0;

  const availableCountries = useMemo(() => {
    const set = new Set<string>();
    for (const d of entries) if (d.country_code) set.add(d.country_code);
    for (const g of groupEntries) if (g.country_code) set.add(g.country_code);
    return Array.from(set).sort();
  }, [entries, groupEntries]);

  const filteredDevotees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((d) => {
      if (countryFilter !== "ALL" && d.country_code !== countryFilter)
        return false;
      if (!q) return true;
      return (
        d.display_name.toLowerCase().includes(q) ||
        (d.city ?? "").toLowerCase().includes(q) ||
        (d.temple_group_name ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, countryFilter, searchQuery]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupEntries.filter((g) => {
      if (countryFilter !== "ALL" && g.country_code !== countryFilter)
        return false;
      if (!q) return true;
      return (
        g.group_name.toLowerCase().includes(q) ||
        (g.temple_name ?? "").toLowerCase().includes(q) ||
        (g.city ?? "").toLowerCase().includes(q)
      );
    });
  }, [groupEntries, countryFilter, searchQuery]);

  const handlePeriodSelect = (next: LeaderboardPeriod) => {
    setPeriod(next);
    if (onPeriodChange) onPeriodChange(next);
  };

  const parsedManualRounds = Math.max(0, Math.floor(Number(manualRounds) || 0));
  const exceedsSoftThreshold =
    parsedManualRounds > SOFT_DAILY_MANUAL_WARN_THRESHOLD;

  const submitManualLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedManualRounds < 1 || !pledgeAccepted) return;

    const payload: ManualLogPayload = {
      mode: "quick_manual",
      is_manual_log: true,
      rounds_chanted: parsedManualRounds,
      beads_per_round: APP_CONFIG.defaultBeadsPerRound,
      note: manualNote.trim() || null,
      integrity_flag: exceedsSoftThreshold,
      integrity_reason: exceedsSoftThreshold
        ? `manual_bulk_log_above_${SOFT_DAILY_MANUAL_WARN_THRESHOLD}`
        : null,
    };

    recordLocalDailyRound(parsedManualRounds, 0, payload.note);

    if (onManualLog) {
      await onManualLog(payload);
    }

    setLogOpen(false);
    setManualNote("");
    setPledgeAccepted(false);
    setLogFeedback(
      exceedsSoftThreshold
        ? `Saved ${parsedManualRounds} rounds privately for review.`
        : `Offered ${parsedManualRounds} offline rounds to your sādhana log.`
    );
    setTimeout(() => setLogFeedback(null), 4500);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="sangha-board"
        aria-label="Sangha Boards"
        className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6"
      >
        {/* Header Row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
              Sangha Boards
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
              Steady Sādhana Community Plaques
            </h2>
          </div>

          {hasAnyRecords && (
            <button
              type="button"
              onClick={() => setLogOpen(true)}
              className="btn-pitambara inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Log Offline Rounds
            </button>
          )}
        </div>

        {logFeedback && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-temple-emerald/60 bg-temple-emerald/15 px-4 py-2 text-xs text-ink-primary">
            <Sparkles
              className="h-4 w-4 text-temple-emerald"
              aria-hidden="true"
            />
            {logFeedback}
          </div>
        )}

        {!hasAnyRecords ? (
          /* Clean Empty State — no filter clutter or empty table chrome */
          <div className="surface-plaque mt-6 rounded-2xl border-temple-brass/50 px-6 py-12 text-center">
            <p className="font-display text-xl font-medium text-ink-primary sm:text-2xl">
              Begin Your Sādhana Log
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
              No community rounds have been recorded yet. Offer your first round
              on Tulsi beads or log rounds completed offline.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="btn-pitambara inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 text-xs font-semibold"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Begin Japa
              </Link>
              <button
                type="button"
                onClick={() => setLogOpen(true)}
                className="btn-brass-ghost inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-5 text-xs font-medium"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Log Offline Rounds
              </button>
            </div>
          </div>
        ) : (
          /* Real Sangha Plaque Table — rendered only when records exist */
          <div className="surface-plaque mt-6 overflow-hidden rounded-2xl border-temple-brass/60">
            <div
              className="h-px w-full bg-gradient-to-r from-transparent via-temple-gold/70 to-transparent"
              aria-hidden="true"
            />

            {/* Controls Bar */}
            <div className="flex flex-col gap-3 border-b border-temple-divider p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-temple-divider bg-temple-walnut/60 p-1">
                  <button
                    type="button"
                    onClick={() => setView("devotees")}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                      view === "devotees"
                        ? "bg-temple-saffron text-temple-saffronInk"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    Devotees
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("groups")}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
                      view === "groups"
                        ? "bg-temple-saffron text-temple-saffronInk"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Temples / Sanghas
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { key: "daily", label: "Daily" },
                      { key: "weekly", label: "Weekly" },
                      { key: "monthly", label: "Monthly" },
                      { key: "all_time", label: "All-Time" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handlePeriodSelect(tab.key)}
                      className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        period === tab.key
                          ? "border-temple-gold bg-temple-gold/15 text-temple-gold"
                          : "border-temple-divider text-ink-secondary hover:border-temple-brass"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {availableCountries.length > 0 && (
                  <label className="relative flex items-center">
                    <Globe
                      className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted"
                      aria-hidden="true"
                    />
                    <select
                      aria-label="Filter by country"
                      value={countryFilter}
                      onChange={(e) => setCountryFilter(e.target.value)}
                      className="min-h-[38px] rounded-xl border border-temple-divider bg-temple-walnut/80 pl-8 pr-7 text-xs text-ink-primary focus:border-temple-gold focus:outline-none"
                    >
                      <option value="ALL">All Countries</option>
                      {availableCountries.map((code) => (
                        <option key={code} value={code}>
                          {countryFlag(code)} {COUNTRY_NAMES[code] ?? code}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="relative min-w-[180px] flex-1 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    placeholder={
                      view === "devotees"
                        ? "Search devotee or city…"
                        : "Search temple or city…"
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 pl-8 pr-3 text-xs text-ink-primary placeholder:text-ink-muted/70 focus:border-temple-gold focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {/* Table Rows */}
            <div className="overflow-x-auto">
              {view === "devotees" ? (
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-temple-divider/70 text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                      <th className="py-3 pl-5 pr-3 font-medium">Pos</th>
                      <th className="px-3 py-3 font-medium">
                        Devotee &amp; Temple
                      </th>
                      <th className="px-3 py-3 font-medium">Location</th>
                      <th className="px-3 py-3 text-right font-medium">
                        Streak
                      </th>
                      <th className="py-3 pl-3 pr-5 text-right font-medium">
                        Rounds
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-temple-divider/50">
                    {filteredDevotees.map((row, idx) => {
                      const pos = row.rank ?? idx + 1;
                      const badge = getMilestoneBadge(row.total_rounds);

                      return (
                        <tr
                          key={row.user_id}
                          className="transition-colors hover:bg-temple-elevated/60"
                        >
                          <td className="py-3.5 pl-5 pr-3">
                            <span
                              className={`tabular-counter inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold ${
                                pos === 1
                                  ? "border-temple-gold bg-temple-gold/20 text-temple-gold"
                                  : pos <= 3
                                  ? "border-temple-brass/70 bg-temple-walnut/70 text-ink-primary"
                                  : "border-temple-divider text-ink-muted"
                              }`}
                            >
                              {pos}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-ink-primary">
                                {row.display_name}
                              </span>
                              {badge && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-temple-divider bg-temple-walnut/60 px-2 py-0.5 text-[10px] text-ink-secondary">
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                                  />
                                  {badge.label}
                                </span>
                              )}
                            </div>
                            {row.temple_group_name && (
                              <span className="block text-xs text-ink-muted">
                                {row.temple_group_name}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-xs text-ink-secondary">
                            <span className="inline-flex items-center gap-1.5">
                              {row.country_code && (
                                <span aria-hidden="true">
                                  {countryFlag(row.country_code)}
                                </span>
                              )}
                              {row.city ??
                                COUNTRY_NAMES[row.country_code ?? ""] ??
                                "—"}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            {row.current_streak > 0 ? (
                              <span className="tabular-counter inline-flex items-center justify-end gap-1 text-xs font-medium text-temple-vermilion">
                                <Flame
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {row.current_streak}d
                              </span>
                            ) : (
                              <span className="text-xs text-ink-muted">—</span>
                            )}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">
                            <span className="tabular-counter font-display text-base font-semibold text-temple-gold">
                              {formatNum(row.period_rounds)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDevotees.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-sm text-ink-muted"
                        >
                          No entries match your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-temple-divider/70 text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                      <th className="py-3 pl-5 pr-3 font-medium">Pos</th>
                      <th className="px-3 py-3 font-medium">
                        Temple / Sangha Group
                      </th>
                      <th className="px-3 py-3 font-medium">Location</th>
                      <th className="px-3 py-3 text-right font-medium">
                        Members
                      </th>
                      <th className="py-3 pl-3 pr-5 text-right font-medium">
                        Collective Rounds
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-temple-divider/50">
                    {filteredGroups.map((g, idx) => (
                      <tr
                        key={g.group_id}
                        className="transition-colors hover:bg-temple-elevated/60"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <span className="tabular-counter inline-flex h-8 w-8 items-center justify-center rounded-full border border-temple-brass/60 text-xs font-semibold text-temple-gold">
                            {g.group_rank || idx + 1}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="font-medium text-ink-primary">
                            {g.group_name}
                          </span>
                          {g.temple_name && (
                            <span className="block text-xs text-ink-muted">
                              {g.temple_name}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-xs text-ink-secondary">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin
                              className="h-3.5 w-3.5 text-temple-teal"
                              aria-hidden="true"
                            />
                            {g.country_code ? `${countryFlag(g.country_code)} ` : ""}
                            {g.city ?? "—"}
                          </span>
                        </td>
                        <td className="tabular-counter px-3 py-3.5 text-right text-xs text-ink-secondary">
                          {formatNum(g.member_count)}
                        </td>
                        <td className="tabular-counter py-3.5 pl-3 pr-5 text-right font-display text-base font-semibold text-temple-emerald">
                          {formatNum(g.period_rounds)}
                        </td>
                      </tr>
                    ))}
                    {filteredGroups.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-sm text-ink-muted"
                        >
                          No groups match your search.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Quick Manual / Offline Log Modal */}
        <AnimatePresence>
          {logOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="manual-log-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
                onClick={() => setLogOpen(false)}
              />

              <motion.form
                onSubmit={submitManualLog}
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.24, ease: MEDITATIVE_EASE }}
                className="surface-plaque pb-safe relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-y-contain rounded-t-3xl border-temple-brass/70 p-5 sm:rounded-2xl sm:p-6"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-temple-gold">
                      Physical Tulsi Beads
                    </p>
                    <h3
                      id="manual-log-title"
                      className="mt-0.5 font-display text-xl font-semibold text-ink-primary"
                    >
                      Log Offline Rounds
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLogOpen(false)}
                    aria-label="Close offline log modal"
                    className="rounded-lg border border-temple-divider p-2 text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="manual-rounds-input"
                    className="mb-1.5 block text-xs font-medium text-ink-secondary"
                  >
                    Completed rounds (108 beads each)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="manual-rounds-input"
                      type="number"
                      min={1}
                      max={192}
                      required
                      value={manualRounds}
                      onChange={(e) => setManualRounds(e.target.value)}
                      className="tabular-counter min-h-[46px] w-28 rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-center text-lg font-semibold text-ink-primary focus:border-temple-gold focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 4, 8, 16].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setManualRounds(String(preset))}
                          className="tabular-counter min-h-[40px] rounded-lg border border-temple-divider bg-temple-walnut/50 px-2.5 text-xs text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                        >
                          +{preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {exceedsSoftThreshold && (
                  <p className="mt-3 flex items-start gap-2 rounded-xl border border-temple-marigold/50 bg-temple-marigold/10 p-2.5 text-xs text-ink-secondary">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-temple-marigold" />
                    Logging over {SOFT_DAILY_MANUAL_WARN_THRESHOLD} rounds at
                    once is still saved to your personal count and quietly held
                    for review before appearing on public boards.
                  </p>
                )}

                <div className="mt-4">
                  <label
                    htmlFor="manual-note-input"
                    className="mb-1 block text-xs font-medium text-ink-secondary"
                  >
                    Optional note (e.g. Ekādaśī vow, morning walk)
                  </label>
                  <input
                    id="manual-note-input"
                    type="text"
                    maxLength={140}
                    placeholder="Chanted during Mangala Ārati…"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                  />
                </div>

                <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-temple-divider/80 bg-temple-walnut/40 p-3 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={pledgeAccepted}
                    onChange={(e) => setPledgeAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-temple-saffron"
                    required
                  />
                  <span>
                    I humbly confirm these rounds were attentively chanted as
                    part of my sincere sādhana.
                  </span>
                </label>

                <div className="mt-5 flex justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLogOpen(false)}
                    className="btn-brass-ghost min-h-[44px] rounded-xl px-4 text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={parsedManualRounds < 1 || !pledgeAccepted}
                    className="btn-pitambara min-h-[44px] rounded-xl px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Offer {parsedManualRounds || 0} Round
                    {parsedManualRounds === 1 ? "" : "s"}
                  </button>
                </div>
              </motion.form>
            </div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
