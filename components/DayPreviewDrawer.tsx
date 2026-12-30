"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BookOpen,
  Clock,
  ExternalLink,
  Flame,
  Globe,
  Lock,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  BEADS_PER_STANDARD_ROUND,
  formatChantingDuration,
  formatReadableDate,
  getGitaVersesForDate,
  getLocalBucketForDate,
  getLocalDateKey,
  parseLocalDateKey,
  removeLocalDailyEntry,
  restoreLocalDailyEntry,
  updateLocalEntryNoteVisibility,
  type DailyChantingEntry,
} from "@/lib/daily-summary";
import {
  deleteJapaSession,
  fetchMyDayEntries,
  toggleSessionNotePublic,
  type RemoteDayEntry,
} from "@/lib/sync-service";
import { buildVedabaseUrl, VERSE_STATUS_META } from "@/lib/gita-data";
import type { VerseProgressMap } from "@/components/GitaTrackerGrid";

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface MergedDayEntry {
  id: string;
  localId?: string;
  remoteId?: string;
  kind: "rounds" | "naam";
  rounds: number;
  naamCount: number;
  durationSeconds: number;
  note?: string;
  noteIsPublic: boolean;
  source: "live_mala" | "manual";
  integrityFlag: boolean;
  createdAt: string;
}

export interface DayPreviewDrawerProps {
  dateKey: string | null;
  onClose: () => void;
  gitaProgress?: VerseProgressMap;
  currentStreak: number;
  dailySankalpaGoal?: number;
  isSignedIn: boolean;
  onOpenShareCard: (dateKey: string) => void;
  onOpenSelfEntry: (dateKey: string) => void;
  /** Called immediately after any optimistic delete or rollback so all totals recalculate */
  onDataChanged: () => void;
  /** Revision bump triggered after logging a new entry */
  revision?: number;
}

function formatNum(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(n)));
}

export function DayPreviewDrawer({
  dateKey,
  onClose,
  gitaProgress,
  currentStreak,
  dailySankalpaGoal = 16,
  isSignedIn,
  onOpenShareCard,
  onOpenSelfEntry,
  onDataChanged,
  revision = 0,
}: DayPreviewDrawerProps) {
  const [entries, setEntries] = useState<MergedDayEntry[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Merge local + remote entries cleanly (deduplicating synced entries by remoteId)
  const loadDayEntries = async (targetDate: string) => {
    const localBucket = getLocalBucketForDate(targetDate);
    const localMapped: MergedDayEntry[] = localBucket.entries.map((e) => ({
      id: e.id,
      localId: e.id,
      remoteId: e.remoteId,
      kind: e.kind,
      rounds: e.rounds,
      naamCount: e.naamCount,
      durationSeconds: e.durationSeconds,
      note: e.note,
      noteIsPublic: Boolean(e.noteIsPublic),
      source: e.source,
      integrityFlag: false,
      createdAt: e.createdAt,
    }));

    setEntries([...localMapped].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));

    if (!isSignedIn) return;
    setLoadingRemote(true);
    try {
      const remoteRows = await fetchMyDayEntries(targetDate);
      if (!remoteRows) return;

      const knownRemoteIds = new Set(
        localMapped.map((e) => e.remoteId).filter((id): id is string => Boolean(id))
      );

      // Update local entries that match remote rows by ID with latest server flags
      const remoteById = new Map<string, RemoteDayEntry>();
      for (const r of remoteRows) remoteById.set(r.id, r);

      const merged: MergedDayEntry[] = localMapped.map((item) => {
        const matched = item.remoteId ? remoteById.get(item.remoteId) : undefined;
        if (!matched) return item;
        return {
          ...item,
          noteIsPublic: matched.note_is_public,
          integrityFlag: matched.integrity_flag,
        };
      });

      // Add remote entries that don't yet exist locally (e.g., chanted on another device!)
      for (const r of remoteRows) {
        if (knownRemoteIds.has(r.id)) continue;
        // Avoid showing a duplicate if user already logged identical local-only entry with no remoteId
        const isProbableLocalDup = merged.some(
          (m) =>
            !m.remoteId &&
            m.rounds === r.rounds_chanted &&
            m.naamCount === r.naam_count &&
            m.source === (r.is_manual_log ? "manual" : "live_mala") &&
            Math.abs(
              new Date(m.createdAt).getTime() - new Date(r.created_at).getTime()
            ) < 60_000
        );
        if (isProbableLocalDup) continue;

        merged.push({
          id: r.id,
          remoteId: r.id,
          kind: r.rounds_chanted === 0 && r.naam_count > 0 ? "naam" : "rounds",
          rounds: r.rounds_chanted,
          naamCount: r.naam_count,
          durationSeconds: r.duration_seconds ?? 0,
          note: r.note ?? undefined,
          noteIsPublic: r.note_is_public,
          source: r.is_manual_log ? "manual" : "live_mala",
          integrityFlag: r.integrity_flag,
          createdAt: r.created_at,
        });
      }

      merged.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      setEntries(merged);
    } finally {
      setLoadingRemote(false);
    }
  };

  useEffect(() => {
    if (!dateKey) return;
    setConfirmDeleteId(null);
    setErrorMsg(null);
    setFeedback(null);
    void loadDayEntries(dateKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey, isSignedIn, revision]);

  if (!dateKey) return null;

  const isToday = dateKey === getLocalDateKey();
  const formattedDate = formatReadableDate(parseLocalDateKey(dateKey));
  const validEntries = entries.filter((e) => !e.integrityFlag);
  const totalNaam = validEntries.reduce((sum, e) => sum + e.naamCount, 0);
  const totalRounds = Math.floor(totalNaam / BEADS_PER_STANDARD_ROUND);
  const extraBeads = totalNaam % BEADS_PER_STANDARD_ROUND;
  const totalDuration = validEntries.reduce((sum, e) => sum + e.durationSeconds, 0);
  const durationLabel = formatChantingDuration(totalDuration);
  const versesRead = getGitaVersesForDate(dateKey, gitaProgress);
  const metGoal = totalRounds >= dailySankalpaGoal;

  const handleConfirmDelete = async (entry: MergedDayEntry) => {
    setDeletingId(entry.id);
    setErrorMsg(null);
    setFeedback(null);

    // 1. Optimistic local removal
    const prevList = entries;
    setEntries((cur) => cur.filter((item) => item.id !== entry.id));
    let removedSnapshot: DailyChantingEntry | null = null;
    if (entry.localId) {
      removedSnapshot = removeLocalDailyEntry(dateKey, entry.localId);
    } else if (entry.remoteId) {
      removedSnapshot = removeLocalDailyEntry(dateKey, entry.remoteId);
    }
    setConfirmDeleteId(null);
    onDataChanged();

    // 2. Sync soft-delete to Supabase & trigger authoritative recalculation
    if (entry.remoteId && isSignedIn) {
      const res = await deleteJapaSession(entry.remoteId);
      if (!res.deletedRemotely && !res.queuedLocally) {
        // Rollback cleanly if delete genuinely failed
        setEntries(prevList);
        if (removedSnapshot) {
          restoreLocalDailyEntry(dateKey, removedSnapshot);
        }
        onDataChanged();
        setErrorMsg("Could not delete entry on the server. Restored.");
        setDeletingId(null);
        return;
      }
      setFeedback(
        res.queuedLocally
          ? "Removed locally — will sync delete when back online."
          : "Entry deleted and all totals recalculated."
      );
      onDataChanged();
    } else {
      setFeedback("Entry removed and local totals recalculated.");
    }
    setDeletingId(null);
  };

  const handleToggleNotePublic = async (entry: MergedDayEntry) => {
    if (!entry.note) return;
    const next = !entry.noteIsPublic;

    setEntries((cur) =>
      cur.map((item) =>
        item.id === entry.id ? { ...item, noteIsPublic: next } : item
      )
    );
    if (entry.localId) {
      updateLocalEntryNoteVisibility(dateKey, entry.localId, next);
    }
    if (entry.remoteId && isSignedIn) {
      const ok = await toggleSessionNotePublic(entry.remoteId, next);
      if (!ok) {
        // Rollback toggle if server update failed
        setEntries((cur) =>
          cur.map((item) =>
            item.id === entry.id ? { ...item, noteIsPublic: !next } : item
          )
        );
        if (entry.localId) {
          updateLocalEntryNoteVisibility(dateKey, entry.localId, !next);
        }
        setErrorMsg("Could not update note visibility. Run migration 03 in Supabase.");
        return;
      }
    }
    setFeedback(
      next
        ? "Note is now visible on your public day share link."
        : "Note set to private."
    );
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="day-preview-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onClose}
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: MEDITATIVE_EASE }}
            className="relative z-10 flex h-[100dvh] w-full flex-col border-l border-temple-brass/60 bg-temple-walnut shadow-2xl sm:max-w-lg"
          >
            {/* Header */}
            <div className="pt-safe border-b border-temple-divider bg-temple-rosewood/95 px-4 pb-4 pt-4 sm:px-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-temple-gold">
                    {isToday ? "Today · Day Preview" : "Day Preview"}
                  </p>
                  <h3
                    id="day-preview-title"
                    className="mt-0.5 font-display text-lg font-semibold text-ink-primary sm:text-xl"
                  >
                    {formattedDate}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close day preview"
                  className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Action Buttons */}
              <div className="mt-3.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenShareCard(dateKey)}
                  className="btn-pitambara inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Share Day Card
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSelfEntry(dateKey)}
                  className="btn-brass-ghost inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-temple-gold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Log for Day
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-5">
              {/* Day Summary Stats */}
              <div className="grid grid-cols-3 gap-2.5">
                <div
                  className={`rounded-xl border p-3 text-center ${
                    metGoal
                      ? "border-temple-gold/70 bg-temple-gold/10"
                      : "border-temple-divider bg-temple-rosewood/70"
                  }`}
                >
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Rounds
                  </span>
                  <span className="tabular-counter mt-0.5 block font-display text-2xl font-semibold text-temple-gold">
                    {totalRounds}
                  </span>
                  {extraBeads > 0 && (
                    <span className="tabular-counter text-[10px] text-ink-muted">
                      +{extraBeads} beads
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-temple-divider bg-temple-rosewood/70 p-3 text-center">
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Naam Japa
                  </span>
                  <span className="tabular-counter mt-0.5 block font-display text-2xl font-semibold text-ink-primary">
                    {formatNum(totalNaam)}
                  </span>
                  {durationLabel && (
                    <span className="tabular-counter inline-flex items-center gap-0.5 text-[10px] text-ink-muted">
                      <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                      {durationLabel}
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-temple-divider bg-temple-rosewood/70 p-3 text-center">
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    Streak
                  </span>
                  <span className="tabular-counter mt-0.5 inline-flex items-center justify-center gap-1 font-display text-2xl font-semibold text-temple-emerald">
                    <Flame className="h-4 w-4 text-temple-vermilion" aria-hidden="true" />
                    {currentStreak}d
                  </span>
                </div>
              </div>

              {feedback && (
                <p className="flex items-center gap-1.5 rounded-xl border border-temple-emerald/50 bg-temple-emerald/15 px-3 py-2 text-xs text-ink-primary">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-temple-emerald" aria-hidden="true" />
                  {feedback}
                </p>
              )}

              {errorMsg && (
                <p className="rounded-xl border border-temple-vermilion/60 bg-temple-vermilion/15 px-3 py-2 text-xs text-ink-primary">
                  {errorMsg}
                </p>
              )}

              {/* Log Entries with Delete & Recalculate */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="font-display text-sm font-semibold text-ink-primary">
                    Chanting Log Entries
                  </h4>
                  {loadingRemote && (
                    <span className="text-[11px] text-ink-muted">Syncing…</span>
                  )}
                </div>

                {entries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-temple-divider bg-temple-rosewood/40 p-6 text-center text-xs text-ink-muted">
                    No chanting logged on this date yet.
                  </div>
                ) : (
                  <ul className="space-y-2.5">
                    {entries.map((entry) => {
                      const isConfirming = confirmDeleteId === entry.id;
                      const isDeleting = deletingId === entry.id;

                      return (
                        <li
                          key={entry.id}
                          className="rounded-xl border border-temple-divider bg-temple-rosewood/75 p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="tabular-counter text-sm font-semibold text-ink-primary">
                                {entry.rounds > 0
                                  ? `${entry.rounds} ${entry.rounds === 1 ? "round" : "rounds"}`
                                  : `${formatNum(entry.naamCount)} naam japa`}
                                <span className="ml-1.5 text-xs font-normal text-temple-gold">
                                  ({formatNum(entry.naamCount)} naam)
                                </span>
                              </p>
                              <p className="mt-0.5 text-[11px] text-ink-muted">
                                {entry.source === "live_mala" ? "Tulsi Mala Studio" : "Manual Entry"}
                                {entry.durationSeconds >= 60 &&
                                  ` · ${formatChantingDuration(entry.durationSeconds)}`}
                                {entry.integrityFlag && " · held for review"}
                              </p>
                            </div>

                            {isConfirming ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => void handleConfirmDelete(entry)}
                                  className="min-h-[34px] rounded-lg border border-temple-vermilion bg-temple-vermilion/25 px-2.5 text-[11px] font-semibold text-ink-primary disabled:opacity-50"
                                >
                                  {isDeleting ? "…" : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[34px] rounded-lg border border-temple-divider px-2 text-[11px] text-ink-secondary"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                aria-label="Delete log entry"
                                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-temple-divider text-ink-muted hover:border-temple-vermilion hover:text-temple-vermilion"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {entry.note && (
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-temple-divider/60 bg-temple-walnut/50 px-2.5 py-2">
                              <p className="text-xs italic text-ink-secondary">
                                “{entry.note}”
                              </p>
                              <button
                                type="button"
                                onClick={() => void handleToggleNotePublic(entry)}
                                className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition-colors ${
                                  entry.noteIsPublic
                                    ? "border-temple-emerald/60 bg-temple-emerald/15 text-temple-emerald"
                                    : "border-temple-divider text-ink-muted hover:text-ink-primary"
                                }`}
                                title={
                                  entry.noteIsPublic
                                    ? "Visible on public day share link — tap to make private"
                                    : "Private — tap to show on public day share link"
                                }
                              >
                                {entry.noteIsPublic ? (
                                  <>
                                    <Globe className="h-3 w-3" aria-hidden="true" />
                                    Public
                                  </>
                                ) : (
                                  <>
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    Private
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Linked Bhagavad-gītā Verses Read on This Day */}
              <div>
                <h4 className="mb-2 font-display text-sm font-semibold text-ink-primary">
                  Bhagavad-gītā Verses ({versesRead.length})
                </h4>
                {versesRead.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-temple-divider bg-temple-rosewood/40 p-4 text-center text-xs text-ink-muted">
                    No Gītā verses recorded on this date.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {versesRead.map((v) => (
                      <li
                        key={v.verse_id}
                        className="rounded-xl border border-temple-divider bg-temple-rosewood/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="tabular-counter font-display text-sm font-semibold text-temple-gold">
                              BG {v.verse_id}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${VERSE_STATUS_META[v.status].badgeClass}`}
                            >
                              {VERSE_STATUS_META[v.status].shortLabel}
                            </span>
                          </div>
                          <a
                            href={buildVedabaseUrl(v.chapter_number, v.verse_id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-temple-brass/60 px-2.5 text-[11px] text-ink-secondary hover:border-temple-gold hover:text-temple-gold"
                          >
                            <BookOpen className="h-3 w-3" aria-hidden="true" />
                            Vedabase
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        </div>
                        {v.personal_notes && (
                          <p className="mt-1.5 text-xs italic text-ink-secondary">
                            “{v.personal_notes}”
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      </AnimatePresence>
    </MotionConfig>
  );
}
