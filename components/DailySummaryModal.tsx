"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Moon,
  Share2,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import {
  SHARE_CARD_FORMATS,
  renderDailySummaryCard,
  waitForCardFonts,
  type ShareCardFormat,
  type ShareCardTheme,
} from "@/lib/daily-card-canvas";
import {
  buildSummaryForDate,
  formatShortDateLabel,
  getLocalDateKey,
  getSavedDateKeys,
  type DailyProgressSummary,
} from "@/lib/daily-summary";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { fetchMyRoundsForDate } from "@/lib/sync-service";
import type { VerseProgressMap } from "@/components/GitaTrackerGrid";

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SHARE_NAME_KEY = "gitamala:share-display-name";

export interface DailySummaryModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional server-verified today rounds from Supabase */
  serverTodayRounds?: number | null;
  /** Optional live Gītā progress map (falls back to localStorage) */
  gitaProgress?: VerseProgressMap;
  /** Extra live rounds counted in current studio session */
  extraSessionRounds?: number;
  /** Default card theme matching current app theme */
  defaultTheme?: ShareCardTheme;
  /** Optional default display name (from profile if signed in) */
  defaultName?: string;
  /** Optional initial YYYY-MM-DD date when opened from the Sādhana Calendar */
  initialDate?: string;
  /** Public URL handle for generating shareable /share/[handle]/[date] links */
  publicHandle?: string | null;
  /** True when profile allows public day links (!privateMode && publicCalendarEnabled) */
  canSharePublicLink?: boolean;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 1.0);
  });
}

export function DailySummaryModal({
  open,
  onClose,
  serverTodayRounds = null,
  gitaProgress,
  extraSessionRounds = 0,
  defaultTheme = "dark",
  defaultName = "",
  initialDate,
  publicHandle = null,
  canSharePublicLink = false,
}: DailySummaryModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [savedDates, setSavedDates] = useState<string[]>([]);
  const [serverDateRounds, setServerDateRounds] = useState<number | null>(null);
  const [format, setFormat] = useState<ShareCardFormat>("story");
  const [cardTheme, setCardTheme] = useState<ShareCardTheme>(defaultTheme);
  const [devoteeName, setDevoteeName] = useState<string>("");
  const [reflection, setReflection] = useState<string>("");
  const [summary, setSummary] = useState<DailyProgressSummary | null>(null);
  const [canNativeShareFiles, setCanNativeShareFiles] = useState(false);
  const [canCopyImage, setCanCopyImage] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const todayKey = getLocalDateKey();

  const flash = (msg: string) => {
    setFeedback(msg);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Reset to today & inspect saved dates / capabilities when opening
  useEffect(() => {
    if (!open) return;

    const currentToday = initialDate || getLocalDateKey();
    setSelectedDate(currentToday);
    setCardTheme(defaultTheme);
    setSavedDates(getSavedDateKeys(gitaProgress).slice(0, 6));

    try {
      const savedName = window.localStorage.getItem(SHARE_NAME_KEY);
      if (savedName !== null) setDevoteeName(savedName);
      else if (defaultName && defaultName !== "Devotee") {
        setDevoteeName(defaultName);
      }
    } catch {
      // Ignore storage errors
    }

    if (typeof navigator !== "undefined") {
      try {
        const testFile = new File([""], "card.png", { type: "image/png" });
        setCanNativeShareFiles(
          typeof navigator.share === "function" &&
            typeof navigator.canShare === "function" &&
            navigator.canShare({ files: [testFile] })
        );
      } catch {
        setCanNativeShareFiles(false);
      }

      setCanCopyImage(
        typeof navigator.clipboard?.write === "function" &&
          typeof ClipboardItem !== "undefined"
      );
    }
  }, [open, initialDate, defaultTheme, defaultName, gitaProgress]);

  // Fetch selected past date's rounds from Supabase when signed in
  useEffect(() => {
    if (!open) return;
    if (selectedDate === getLocalDateKey()) {
      setServerDateRounds(serverTodayRounds);
      return;
    }

    setServerDateRounds(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let cancelled = false;
    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const rounds = await fetchMyRoundsForDate(user.id, selectedDate);
      if (!cancelled && rounds !== null) {
        setServerDateRounds(rounds);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, selectedDate, serverTodayRounds]);

  // Rebuild real summary whenever selected date or data changes
  useEffect(() => {
    if (!open) return;

    const nextSummary = buildSummaryForDate(selectedDate, {
      serverRoundsForDate: serverDateRounds,
      gitaProgress,
      extraSessionRounds,
    });
    setSummary(nextSummary);
    setReflection(nextSummary.latestNote || "");
  }, [open, selectedDate, serverDateRounds, gitaProgress, extraSessionRounds]);

  // Escape to close & lock body scroll while modal is open
  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  // Render live Canvas preview whenever options change
  useEffect(() => {
    if (!open || !summary || !canvasRef.current) return;
    let cancelled = false;

    void (async () => {
      await waitForCardFonts();
      if (cancelled || !canvasRef.current) return;
      renderDailySummaryCard(canvasRef.current, {
        summary,
        format,
        theme: cardTheme,
        devoteeName,
        reflection,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [open, summary, format, cardTheme, devoteeName, reflection]);

  const handleNameChange = (value: string) => {
    setDevoteeName(value);
    try {
      window.localStorage.setItem(SHARE_NAME_KEY, value);
    } catch {
      // Ignore storage errors
    }
  };

  const activeSpec =
    SHARE_CARD_FORMATS.find((f) => f.key === format) ?? SHARE_CARD_FORMATS[0];
  const hasDateActivity = Boolean(
    summary &&
      (summary.roundsToday > 0 ||
        summary.totalNaamToday > 0 ||
        summary.textsTotalToday > 0)
  );
  const canExport = hasDateActivity || Boolean(reflection.trim());

  const getExportFilename = () => {
    const datePart = summary?.dateKey ?? selectedDate;
    const ratioSlug = activeSpec.ratio.replace(":", "x");
    return `gitamala-sadhana-${datePart}-${ratioSlug}.png`;
  };

  const handleDownload = async () => {
    if (!canvasRef.current || !canExport) return;
    setBusy(true);
    try {
      const blob = await canvasToBlob(canvasRef.current);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = getExportFilename();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      flash(`Saved ${activeSpec.ratio} PNG image.`);
    } finally {
      setBusy(false);
    }
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current || !canExport) return;
    setBusy(true);
    try {
      const blob = await canvasToBlob(canvasRef.current);
      if (!blob) return;
      const file = new File([blob], getExportFilename(), { type: "image/png" });
      await navigator.share({
        title: summary?.isToday
          ? "Today's Sādhana — GitaMala"
          : `Daily Sādhana (${summary?.dateKey}) — GitaMala`,
        files: [file],
      });
      flash("Shared card.");
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        flash("Could not open share sheet — try Download PNG instead.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyImage = async () => {
    if (!canvasRef.current || !canExport) return;
    setBusy(true);
    try {
      const blob = await canvasToBlob(canvasRef.current);
      if (!blob) return;
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      flash("Image copied to clipboard.");
    } catch {
      flash("Could not copy image — use Download PNG.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 lg:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-card-modal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={onClose}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.26, ease: MEDITATIVE_EASE }}
              className="surface-plaque pb-safe relative z-10 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border-temple-brass/70 sm:rounded-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-temple-divider bg-temple-rosewood/95 px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-temple-gold sm:text-[11px]">
                    Shareable Summary Card
                  </p>
                  <h2
                    id="daily-card-modal-title"
                    className="truncate font-display text-lg font-semibold text-ink-primary sm:text-xl"
                  >
                    {summary?.isToday ? "Today’s Sādhana" : "Daily Sādhana"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close daily summary card modal"
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Body */}
              <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto overscroll-y-contain p-4 sm:gap-5 sm:p-5 lg:grid-cols-12">
                {/* LEFT: Live Canvas Preview */}
                <div className="flex flex-col items-center justify-center rounded-2xl border border-temple-divider/70 bg-temple-walnut/60 p-3 sm:p-4 lg:col-span-7">
                  <div className="flex max-h-[38dvh] w-full items-center justify-center lg:max-h-[56dvh]">
                    <canvas
                      ref={canvasRef}
                      className="max-h-[36dvh] w-auto max-w-full rounded-xl shadow-temple-card lg:max-h-[54dvh]"
                      style={{
                        aspectRatio: `${activeSpec.width} / ${activeSpec.height}`,
                      }}
                    />
                  </div>
                  <p className="tabular-counter mt-3 text-[11px] text-ink-muted">
                    {activeSpec.width} × {activeSpec.height} px ·{" "}
                    {activeSpec.ratio} ({activeSpec.hint})
                  </p>
                </div>

                {/* RIGHT: Date, Format, Theme & Share Controls */}
                <div className="flex flex-col gap-3.5 lg:col-span-5">
                  {/* Date Picker — share ANY past day or Today */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                        <Calendar className="h-3.5 w-3.5 text-temple-gold" aria-hidden="true" />
                        Select Date
                      </span>
                      {selectedDate !== todayKey && (
                        <button
                          type="button"
                          onClick={() => setSelectedDate(todayKey)}
                          className="text-[11px] font-medium text-temple-gold hover:underline"
                        >
                          Back to Today
                        </button>
                      )}
                    </div>
                    <input
                      type="date"
                      max={todayKey}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) setSelectedDate(e.target.value);
                      }}
                      className="tabular-counter min-h-[42px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary focus:border-temple-gold focus:outline-none sm:text-xs"
                    />
                    {savedDates.length > 0 && (
                      <div className="no-scrollbar mt-2 flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
                        {savedDates.map((dk) => {
                          const active = selectedDate === dk;
                          return (
                            <button
                              key={dk}
                              type="button"
                              onClick={() => setSelectedDate(dk)}
                              className={`tabular-counter min-h-[30px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                                active
                                  ? "border-temple-gold bg-temple-gold/20 text-temple-gold"
                                  : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                              }`}
                            >
                              {formatShortDateLabel(dk)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {!hasDateActivity && (
                    <div className="rounded-xl border border-temple-brass/50 bg-temple-gold/10 p-3 text-xs leading-relaxed text-ink-secondary">
                      {summary?.isToday ? (
                        <>
                          No rounds or Gītā verses logged today yet.{" "}
                          <Link
                            href="/studio"
                            onClick={onClose}
                            className="font-medium text-temple-gold hover:underline"
                          >
                            Begin chanting
                          </Link>{" "}
                          or add a reflection note below.
                        </>
                      ) : (
                        <>
                          No rounds or Gītā verses recorded on{" "}
                          <strong className="text-ink-primary">{selectedDate}</strong>.
                          Pick another saved day or add a reflection to share.
                        </>
                      )}
                    </div>
                  )}

                  {/* Format Selector */}
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
                      Card Format
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {SHARE_CARD_FORMATS.map((spec) => {
                        const active = format === spec.key;
                        return (
                          <button
                            key={spec.key}
                            type="button"
                            onClick={() => setFormat(spec.key)}
                            className={`flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-left transition-colors ${
                              active
                                ? "border-temple-gold bg-temple-gold/[0.18] text-ink-primary"
                                : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                            }`}
                          >
                            <span className="flex w-full items-center justify-between text-xs font-semibold">
                              {spec.label}
                              <span className="tabular-counter text-[11px] text-temple-gold">
                                {spec.ratio}
                              </span>
                            </span>
                            <span className="text-[10px] text-ink-muted">
                              {spec.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Theme Switcher */}
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-ink-secondary">
                      Card Theme
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCardTheme("dark")}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                          cardTheme === "dark"
                            ? "border-temple-gold bg-temple-gold/[0.18] text-ink-primary"
                            : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                        }`}
                      >
                        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                        Sandhya Dark
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardTheme("light")}
                        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                          cardTheme === "light"
                            ? "border-temple-gold bg-temple-gold/[0.18] text-ink-primary"
                            : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                        }`}
                      >
                        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                        Parchment Light
                      </button>
                    </div>
                  </div>

                  {/* Optional Name & Reflection */}
                  <div className="space-y-2.5">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-ink-secondary">
                        Your name (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={40}
                        placeholder="Leave blank to share anonymously"
                        value={devoteeName}
                        onChange={(e) => handleNameChange(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-temple-divider bg-temple-walnut/70 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 flex items-center justify-between text-xs font-medium text-ink-secondary">
                        <span>Reflection note (optional)</span>
                        <span className="tabular-counter text-[10px] text-ink-muted">
                          {reflection.length}/120
                        </span>
                      </span>
                      <textarea
                        rows={2}
                        maxLength={120}
                        placeholder="A short realization or daily saṅkalpa…"
                        value={reflection}
                        onChange={(e) => setReflection(e.target.value)}
                        className="w-full rounded-xl border border-temple-divider bg-temple-walnut/70 px-3 py-2 text-base leading-relaxed text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-xs"
                      />
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="mt-auto flex flex-col gap-2 pt-1">
                    {canNativeShareFiles && (
                      <button
                        type="button"
                        disabled={busy || !canExport}
                        onClick={() => void handleNativeShare()}
                        className="btn-pitambara inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Share2 className="h-4 w-4" aria-hidden="true" />
                        Share to Story / Apps
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy || !canExport}
                      onClick={() => void handleDownload()}
                      className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                        canNativeShareFiles
                          ? "btn-brass-ghost text-temple-gold"
                          : "btn-pitambara"
                      }`}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Download PNG ({activeSpec.ratio})
                    </button>

                    {canCopyImage && (
                      <button
                        type="button"
                        disabled={busy || !canExport}
                        onClick={() => void handleCopyImage()}
                        className="btn-brass-ghost inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {feedback === "Image copied to clipboard." ? (
                          <Check className="h-4 w-4 text-temple-emerald" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                        Copy Image
                      </button>
                    )}

                    {/* Public Read-Only Day Share Link */}
                    {publicHandle && canSharePublicLink && (
                      <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-temple-divider bg-temple-walnut/50 p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const url = `${window.location.origin}/share/${encodeURIComponent(publicHandle)}/${selectedDate}`;
                            void navigator.clipboard?.writeText(url).then(() => {
                              flash("Public day link copied.");
                            });
                          }}
                          className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-temple-gold hover:bg-temple-elevated"
                        >
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy Day Link
                        </button>
                        <Link
                          href={`/share/${encodeURIComponent(publicHandle)}/${selectedDate}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open public day share page"
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-temple-gold"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    )}

                    {feedback && (
                      <p className="mt-1 inline-flex items-center justify-center gap-1.5 text-center text-xs text-temple-emerald">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {feedback}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
