"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertCircle,
  Calendar,
  Globe,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  BEADS_PER_STANDARD_ROUND,
  attachRemoteIdToLocalEntry,
  getLocalBucketForDate,
  getLocalDateKey,
  recordLocalDailyRound,
  recordLocalNaamJapa,
  removeLocalDailyEntry,
  type DailyChantingEntry,
} from "@/lib/daily-summary";
import { deleteJapaSession } from "@/lib/sync-service";
import type { ManualLogPayload } from "@/components/SanghaLeaderboard";

const SOFT_DAILY_MANUAL_WARN_THRESHOLD = 32;
const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface SelfEntryModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional initial YYYY-MM-DD date (defaults to today) */
  initialDate?: string;
  /** Optional Supabase sync callback; may return created remote session ID */
  onManualLog?: (
    payload: ManualLogPayload
  ) => void | string | null | Promise<void | string | null | { remoteId?: string | null }>;
  /** Fires whenever local saved totals change (add or remove) */
  onDataChanged?: (todayRounds: number, todayNaam: number) => void;
}

function formatNum(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(n)));
}

function formatBreakdown(totalNaam: number): string {
  const rounds = Math.floor(totalNaam / BEADS_PER_STANDARD_ROUND);
  const rem = totalNaam % BEADS_PER_STANDARD_ROUND;
  if (rounds === 0) return `${formatNum(totalNaam)} naam japa`;
  if (rem === 0) {
    return `${rounds} ${rounds === 1 ? "round" : "rounds"} (${formatNum(totalNaam)} naam)`;
  }
  return `${rounds} ${rounds === 1 ? "round" : "rounds"} + ${rem} beads (${formatNum(totalNaam)} naam)`;
}

export function SelfEntryModal({
  open,
  onClose,
  initialDate,
  onManualLog,
  onDataChanged,
}: SelfEntryModalProps) {
  const [mode, setMode] = useState<"rounds" | "naam">("rounds");
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [roundsInput, setRoundsInput] = useState<string>("4");
  const [naamInput, setNaamInput] = useState<string>("108");
  const [note, setNote] = useState<string>("");
  const [noteIsPublic, setNoteIsPublic] = useState<boolean>(false);
  const [pledgeAccepted, setPledgeAccepted] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savedEntries, setSavedEntries] = useState<DailyChantingEntry[]>([]);
  const [savedTotals, setSavedTotals] = useState({ rounds: 0, naam: 0 });

  const refreshDateBucket = (dateKey: string) => {
    const bucket = getLocalBucketForDate(dateKey);
    setSavedEntries([...bucket.entries].reverse());
    setSavedTotals({ rounds: bucket.rounds, naam: bucket.naamCount });
  };

  useEffect(() => {
    if (!open) return;
    const startKey = initialDate || getLocalDateKey();
    setSelectedDate(startKey);
    setNoteIsPublic(false);
    setFeedback(null);
    refreshDateBucket(startKey);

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
  }, [open, initialDate, onClose]);

  useEffect(() => {
    if (open) refreshDateBucket(selectedDate);
  }, [selectedDate, open]);

  const notifyParent = () => {
    const todayBucket = getLocalBucketForDate(getLocalDateKey());
    onDataChanged?.(todayBucket.rounds, todayBucket.naamCount);
  };

  const parsedRounds = Math.max(0, Math.floor(Number(roundsInput) || 0));
  const parsedNaam = Math.max(0, Math.floor(Number(naamInput) || 0));
  const activeWholeRounds =
    mode === "rounds"
      ? parsedRounds
      : Math.floor(parsedNaam / BEADS_PER_STANDARD_ROUND);
  const activeNaamTotal =
    mode === "rounds" ? parsedRounds * BEADS_PER_STANDARD_ROUND : parsedNaam;
  const exceedsSoftThreshold =
    activeWholeRounds > SOFT_DAILY_MANUAL_WARN_THRESHOLD;
  const canSubmit = activeNaamTotal >= 1 && pledgeAccepted;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const cleanNote = note.trim() || null;

    const createdLocal =
      mode === "rounds"
        ? recordLocalDailyRound(
            parsedRounds,
            0,
            cleanNote,
            selectedDate,
            "manual",
            noteIsPublic
          )
        : recordLocalNaamJapa(
            parsedNaam,
            cleanNote,
            selectedDate,
            noteIsPublic
          );

    if (activeNaamTotal >= 1 && onManualLog) {
      const payload: ManualLogPayload = {
        mode: "quick_manual",
        is_manual_log: true,
        rounds_chanted: activeWholeRounds,
        naam_count: activeNaamTotal,
        local_date: selectedDate,
        beads_per_round: BEADS_PER_STANDARD_ROUND,
        note: cleanNote,
        note_is_public: Boolean(cleanNote && noteIsPublic),
        integrity_flag: exceedsSoftThreshold,
        integrity_reason: exceedsSoftThreshold
          ? `manual_bulk_log_above_${SOFT_DAILY_MANUAL_WARN_THRESHOLD}`
          : null,
      };
      const result = await onManualLog(payload);
      const remoteId =
        typeof result === "string"
          ? result
          : result && typeof result === "object" && "remoteId" in result
          ? result.remoteId ?? null
          : null;
      if (remoteId && createdLocal) {
        attachRemoteIdToLocalEntry(selectedDate, createdLocal.id, remoteId);
      }
    }

    refreshDateBucket(selectedDate);
    notifyParent();
    setNote("");
    setNoteIsPublic(false);
    setPledgeAccepted(false);
    setFeedback(
      mode === "rounds"
        ? `Saved ${parsedRounds} ${parsedRounds === 1 ? "round" : "rounds"} (${formatNum(parsedRounds * BEADS_PER_STANDARD_ROUND)} naam) for ${selectedDate}.`
        : `Saved ${formatNum(parsedNaam)} naam japa for ${selectedDate}.`
    );
  };

  const handleDeleteEntry = async (entryId: string) => {
    const removed = removeLocalDailyEntry(selectedDate, entryId);
    refreshDateBucket(selectedDate);
    notifyParent();
    if (removed?.remoteId) {
      await deleteJapaSession(removed.remoteId);
      notifyParent();
    }
    setFeedback("Entry removed and totals recalculated.");
  };

  const todayKey = getLocalDateKey();

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="self-entry-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={onClose}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.24, ease: MEDITATIVE_EASE }}
              className="surface-plaque pb-safe relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-y-contain rounded-t-3xl border-temple-brass/70 p-5 sm:rounded-2xl sm:p-6"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-temple-gold">
                    Self Entry · Persistent Log
                  </p>
                  <h2
                    id="self-entry-title"
                    className="mt-0.5 font-display text-xl font-semibold text-ink-primary"
                  >
                    Log Your Chanting
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close chanting entry modal"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                {/* Date Picker */}
                <label className="block">
                  <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <Calendar className="h-3.5 w-3.5 text-temple-gold" aria-hidden="true" />
                    Date {selectedDate === todayKey ? "(Today)" : ""}
                  </span>
                  <input
                    type="date"
                    max={todayKey}
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="tabular-counter min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary focus:border-temple-gold focus:outline-none sm:text-sm"
                  />
                </label>

                {/* Rounds vs Total Naam Japa Switch */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-temple-divider bg-temple-walnut/60 p-1">
                  <button
                    type="button"
                    onClick={() => setMode("rounds")}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      mode === "rounds"
                        ? "bg-temple-saffron text-temple-saffronInk"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    Rounds (108 each)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("naam")}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                      mode === "naam"
                        ? "bg-temple-saffron text-temple-saffronInk"
                        : "text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    Total Naam Japa
                  </button>
                </div>

                {/* Amount Input */}
                {mode === "rounds" ? (
                  <div>
                    <label
                      htmlFor="self-entry-rounds"
                      className="mb-1.5 block text-xs font-medium text-ink-secondary"
                    >
                      Completed rounds
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="self-entry-rounds"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={192}
                        required
                        value={roundsInput}
                        onChange={(e) => setRoundsInput(e.target.value)}
                        className="tabular-counter min-h-[46px] w-24 rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-center text-lg font-semibold text-ink-primary focus:border-temple-gold focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 4, 8, 16].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setRoundsInput(String(preset))}
                            className="tabular-counter min-h-[40px] rounded-lg border border-temple-divider bg-temple-walnut/50 px-3 text-xs text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                          >
                            +{preset}
                          </button>
                        ))}
                      </div>
                    </div>
                    {parsedRounds > 0 && (
                      <p className="tabular-counter mt-1.5 text-[11px] text-temple-gold">
                        = {formatNum(parsedRounds * BEADS_PER_STANDARD_ROUND)} naam japa
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="self-entry-naam"
                      className="mb-1.5 block text-xs font-medium text-ink-secondary"
                    >
                      Total naam japa count (beads)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="self-entry-naam"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={100000}
                        required
                        value={naamInput}
                        onChange={(e) => setNaamInput(e.target.value)}
                        className="tabular-counter min-h-[46px] w-28 rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-center text-lg font-semibold text-ink-primary focus:border-temple-gold focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[54, 108, 216, 540].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setNaamInput(String(preset))}
                            className="tabular-counter min-h-[40px] rounded-lg border border-temple-divider bg-temple-walnut/50 px-2.5 text-xs text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                    {parsedNaam > 0 && (
                      <p className="tabular-counter mt-1.5 text-[11px] text-temple-gold">
                        = {formatBreakdown(parsedNaam)}
                      </p>
                    )}
                  </div>
                )}

                {exceedsSoftThreshold && (
                  <p className="flex items-start gap-2 rounded-xl border border-temple-marigold/50 bg-temple-marigold/10 p-2.5 text-xs text-ink-secondary">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-temple-marigold" />
                    Logging over {SOFT_DAILY_MANUAL_WARN_THRESHOLD} rounds at
                    once is still saved permanently to your personal count and
                    held quietly for review before appearing on public boards.
                  </p>
                )}

                {/* Optional Note + Public Visibility Toggle (private by default) */}
                <div className="space-y-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-ink-secondary">
                      Optional note (e.g. morning walk, Ekādaśī)
                    </span>
                    <input
                      type="text"
                      maxLength={140}
                      placeholder="Chanted attentively…"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                    />
                  </label>
                  {note.trim().length > 0 && (
                    <label className="flex cursor-pointer items-center gap-2 text-[11px] text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={noteIsPublic}
                        onChange={(e) => setNoteIsPublic(e.target.checked)}
                        className="h-3.5 w-3.5 accent-temple-emerald"
                      />
                      <Globe className="h-3.5 w-3.5 text-temple-emerald" aria-hidden="true" />
                      Allow this note on my public day share link
                    </label>
                  )}
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-temple-divider/80 bg-temple-walnut/40 p-3 text-xs text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={pledgeAccepted}
                    onChange={(e) => setPledgeAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-temple-saffron"
                    required
                  />
                  <span>
                    I humbly confirm this chanting was attentively completed as
                    part of my sincere sādhana.
                  </span>
                </label>

                {feedback && (
                  <p className="flex items-center gap-1.5 text-xs text-temple-emerald">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {feedback}
                  </p>
                )}

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-brass-ghost min-h-[44px] flex-1 rounded-xl px-4 text-xs font-medium"
                  >
                    Done
                  </button>
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="btn-pitambara min-h-[44px] flex-[1.6] rounded-xl px-5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {mode === "rounds"
                      ? `Save ${parsedRounds || 0} Round${parsedRounds === 1 ? "" : "s"}`
                      : `Save ${formatNum(parsedNaam || 0)} Naam`}
                  </button>
                </div>
              </form>

              {/* Saved History for Selected Date */}
              {savedTotals.naam > 0 && (
                <div className="mt-5 border-t border-temple-divider/70 pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-secondary">
                      Saved for {selectedDate === todayKey ? "today" : selectedDate}
                    </span>
                    <span className="tabular-counter font-semibold text-temple-gold">
                      {formatBreakdown(savedTotals.naam)}
                    </span>
                  </div>
                  <ul className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto">
                    {savedEntries.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-temple-divider/60 bg-temple-walnut/40 px-3 py-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <span className="tabular-counter font-medium text-ink-primary">
                            {item.kind === "rounds"
                              ? `${item.rounds} ${item.rounds === 1 ? "round" : "rounds"} (${formatNum(item.naamCount)} naam)`
                              : `${formatNum(item.naamCount)} naam japa`}
                          </span>
                          {item.note && (
                            <span className="ml-1.5 truncate text-ink-muted">
                              · {item.note}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(item.id)}
                          aria-label="Remove entry"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-temple-vermilion/15 hover:text-temple-vermilion"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
