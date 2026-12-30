"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Bookmark,
  BookOpen,
  CheckCheck,
  ExternalLink,
  PenLine,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  GITA_CHAPTERS,
  TOTAL_GITA_VERSES,
  VERSE_STATUS_META,
  buildVedabaseUrl,
  generateChapterVerseIds,
  parseVerseId,
  type ChapterNumber,
  type GitaChapter,
  type GitaVerseStatus,
} from "@/lib/gita-data";

export interface VerseProgressEntry {
  verse_id: string;
  chapter_number: ChapterNumber;
  status: GitaVerseStatus;
  is_bookmarked: boolean;
  personal_notes: string;
  last_read_at: string | null;
}

export type VerseProgressMap = Record<string, VerseProgressEntry>;

export interface GitaTrackerGridProps {
  /** Optional initial progress loaded from Supabase */
  initialProgress?: VerseProgressMap;
  /** Optional upsert hook for Supabase sync */
  onVerseUpdate?: (entry: VerseProgressEntry) => void | Promise<void>;
  /** Optional bulk update hook for "Mark chapter read" */
  onBulkChapterUpdate?: (entries: VerseProgressEntry[]) => void | Promise<void>;
}

const STORAGE_KEY = "gitamala:gita-progress:v1";
const STATUS_ORDER: readonly GitaVerseStatus[] = [
  "not_started",
  "read",
  "studied",
  "memorized",
];
const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type FilterMode = "all" | GitaVerseStatus | "bookmarked";

function ChapterRing({
  completedCount,
  totalCount,
  memorizedCount,
}: {
  completedCount: number;
  totalCount: number;
  memorizedCount: number;
}) {
  const size = 56;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const pct = totalCount > 0 ? Math.min(1, completedCount / totalCount) : 0;
  const memPct = totalCount > 0 ? Math.min(1, memorizedCount / totalCount) : 0;

  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--border-divider) / 0.55)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={
            pct >= 1 ? "rgb(var(--accent-emerald))" : "rgb(var(--accent-teal))"
          }
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{
            transition: "stroke-dashoffset 400ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        {memPct > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius - 6}
            fill="none"
            stroke="rgb(var(--accent-gold))"
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * (radius - 6)}
            strokeDashoffset={2 * Math.PI * (radius - 6) * (1 - memPct)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      <span className="tabular-counter absolute text-xs font-semibold text-ink-primary">
        {Math.round(pct * 100)}%
      </span>
    </div>
  );
}

export function GitaTrackerGrid({
  initialProgress,
  onVerseUpdate,
  onBulkChapterUpdate,
}: GitaTrackerGridProps) {
  const [hydrated, setHydrated] = useState(false);
  const [progressMap, setProgressMap] = useState<VerseProgressMap>(
    initialProgress ?? {}
  );
  const [activeChapter, setActiveChapter] = useState<GitaChapter | null>(null);
  const [chapterSearch, setChapterSearch] = useState("");
  const [verseSearch, setVerseSearch] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(null);
  const [customGroupInput, setCustomGroupInput] = useState("");
  const [customGroupError, setCustomGroupError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate offline progress from localStorage if no server data provided
  useEffect(() => {
    if (initialProgress) {
      setProgressMap(initialProgress);
      setHydrated(true);
      return;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as VerseProgressMap;
        if (parsed && typeof parsed === "object") {
          setProgressMap(parsed);
        }
      }
    } catch {
      // Ignore corrupt localStorage gracefully
    } finally {
      setHydrated(true);
    }
  }, [initialProgress]);

  useEffect(() => {
    if (!hydrated || initialProgress) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progressMap));
    } catch {
      // Storage quota or private mode
    }
  }, [hydrated, initialProgress, progressMap]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Close drawer on Escape and lock body scroll while open on mobile
  useEffect(() => {
    if (!activeChapter) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveChapter(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [activeChapter]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Compute overall 700-text statistics
  const totals = useMemo(() => {
    let read = 0;
    let studied = 0;
    let memorized = 0;
    let bookmarked = 0;

    for (const entry of Object.values(progressMap)) {
      if (entry.status === "read") read += 1;
      else if (entry.status === "studied") studied += 1;
      else if (entry.status === "memorized") memorized += 1;
      if (entry.is_bookmarked) bookmarked += 1;
    }

    const totalEngaged = read + studied + memorized;
    return {
      read,
      studied,
      memorized,
      bookmarked,
      totalEngaged,
      pct: Math.min(100, (totalEngaged / TOTAL_GITA_VERSES) * 100),
    };
  }, [progressMap]);

  // Compute per-chapter stats map
  const chapterStatsMap = useMemo(() => {
    const map: Record<
      number,
      {
        engaged: number;
        read: number;
        studied: number;
        memorized: number;
        bookmarked: number;
      }
    > = {};
    for (const ch of GITA_CHAPTERS) {
      map[ch.chapter] = {
        engaged: 0,
        read: 0,
        studied: 0,
        memorized: 0,
        bookmarked: 0,
      };
    }
    for (const entry of Object.values(progressMap)) {
      const stats = map[entry.chapter_number];
      if (!stats) continue;
      if (entry.status !== "not_started") stats.engaged += 1;
      if (entry.status === "read") stats.read += 1;
      if (entry.status === "studied") stats.studied += 1;
      if (entry.status === "memorized") stats.memorized += 1;
      if (entry.is_bookmarked) stats.bookmarked += 1;
    }
    return map;
  }, [progressMap]);

  const filteredChapters = useMemo(() => {
    const q = chapterSearch.trim().toLowerCase();
    if (!q) return GITA_CHAPTERS;
    return GITA_CHAPTERS.filter(
      (ch) =>
        String(ch.chapter).includes(q) ||
        ch.englishTitle.toLowerCase().includes(q) ||
        ch.iastName.toLowerCase().includes(q) ||
        ch.sanskritName.includes(q)
    );
  }, [chapterSearch]);

  // Combined list of verse IDs in the currently open chapter (standard + custom grouped IDs)
  const activeChapterVerseIds = useMemo(() => {
    if (!activeChapter) return [];
    const base = generateChapterVerseIds(activeChapter.chapter);
    const custom = Object.values(progressMap)
      .filter(
        (e) =>
          e.chapter_number === activeChapter.chapter &&
          !base.includes(e.verse_id)
      )
      .map((e) => e.verse_id);
    return [...custom.sort(), ...base];
  }, [activeChapter, progressMap]);

  const visibleVerseIds = useMemo(() => {
    const q = verseSearch.trim().toLowerCase();
    return activeChapterVerseIds.filter((verseId) => {
      const entry = progressMap[verseId];
      const status: GitaVerseStatus = entry?.status ?? "not_started";
      if (filterMode === "bookmarked" && !entry?.is_bookmarked) return false;
      if (
        filterMode !== "all" &&
        filterMode !== "bookmarked" &&
        status !== filterMode
      ) {
        return false;
      }
      if (!q) return true;
      return (
        verseId.toLowerCase().includes(q) ||
        (entry?.personal_notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [activeChapterVerseIds, progressMap, filterMode, verseSearch]);

  const getOrDefaultEntry = (
    chapterNum: ChapterNumber,
    verseId: string
  ): VerseProgressEntry => {
    return (
      progressMap[verseId] ?? {
        verse_id: verseId,
        chapter_number: chapterNum,
        status: "not_started",
        is_bookmarked: false,
        personal_notes: "",
        last_read_at: null,
      }
    );
  };

  const upsertVerse = (
    chapterNum: ChapterNumber,
    verseId: string,
    patch: Partial<Omit<VerseProgressEntry, "verse_id" | "chapter_number">>
  ) => {
    const current = getOrDefaultEntry(chapterNum, verseId);
    const updated: VerseProgressEntry = {
      ...current,
      ...patch,
      last_read_at:
        patch.status && patch.status !== "not_started"
          ? new Date().toISOString()
          : current.last_read_at,
    };

    setProgressMap((prev) => ({ ...prev, [verseId]: updated }));
    if (onVerseUpdate) void onVerseUpdate(updated);
  };

  const handleMarkChapterRead = () => {
    if (!activeChapter) return;
    const ids = generateChapterVerseIds(activeChapter.chapter);
    const now = new Date().toISOString();
    const next: VerseProgressMap = { ...progressMap };
    const changed: VerseProgressEntry[] = [];

    for (const verseId of ids) {
      const existing = next[verseId];
      if (!existing || existing.status === "not_started") {
        const entry: VerseProgressEntry = {
          verse_id: verseId,
          chapter_number: activeChapter.chapter,
          status: "read",
          is_bookmarked: existing?.is_bookmarked ?? false,
          personal_notes: existing?.personal_notes ?? "",
          last_read_at: now,
        };
        next[verseId] = entry;
        changed.push(entry);
      }
    }

    setProgressMap(next);

    if (changed.length > 0 && onBulkChapterUpdate) {
      void onBulkChapterUpdate(changed);
    }
    showToast(
      changed.length > 0
        ? `Marked ${changed.length} verses in Chapter ${activeChapter.chapter} as Read.`
        : `All verses in Chapter ${activeChapter.chapter} are already marked.`
    );
  };

  const handleAddGroupedVerse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChapter) return;
    const raw = customGroupInput.trim();
    const parsed = parseVerseId(raw);

    if (
      !parsed ||
      parsed.chapter !== activeChapter.chapter ||
      !parsed.verseSegment.includes("-")
    ) {
      setCustomGroupError(
        `Use a range in Chapter ${activeChapter.chapter}, e.g. ${activeChapter.chapter}.16-18`
      );
      return;
    }

    setCustomGroupError(null);
    upsertVerse(activeChapter.chapter, raw, { status: "read" });
    setCustomGroupInput("");
    showToast(`Added grouped text ${raw} to Chapter ${activeChapter.chapter}.`);
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="gita-tracker"
        aria-label="Bhagavad-gītā As It Is Progress Tracker"
        className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6"
      >
        {/* Header & Search */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
              Bhagavad-gītā As It Is
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
              18-Chapter Study Tracker
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Track reading, purport study, memorization, and personal notes
              across all{" "}
              <span className="tabular-counter font-medium text-ink-primary">
                700
              </span>{" "}
              verses. Translations open directly on Vedabase.
            </p>
          </div>

          <label className="relative w-full md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search chapter title or number…"
              value={chapterSearch}
              onChange={(e) => setChapterSearch(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-rosewood/80 pl-9 pr-3 text-base text-ink-primary placeholder:text-ink-muted/70 focus:border-temple-gold focus:outline-none sm:text-sm"
            />
          </label>
        </div>

        {/* Overall 700-Text Completion Meter — revealed only once progress > 0 */}
        {totals.totalEngaged > 0 || totals.bookmarked > 0 ? (
          <div className="surface-plaque mt-6 rounded-2xl border-temple-brass/50 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-ink-muted">
                  Overall 700-Text Progress
                </p>
                <p className="tabular-counter mt-1 font-display text-2xl font-semibold text-ink-primary sm:text-3xl">
                  {totals.totalEngaged}{" "}
                  <span className="text-base font-normal text-ink-muted">
                    / {TOTAL_GITA_VERSES}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                {totals.read > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 text-temple-celestial">
                    <span className="h-2 w-2 rounded-full bg-temple-cobalt" />
                    {totals.read} Read
                  </span>
                )}
                {totals.studied > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 text-temple-teal">
                    <span className="h-2 w-2 rounded-full bg-temple-teal" />
                    {totals.studied} Studied
                  </span>
                )}
                {totals.memorized > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 text-temple-emerald">
                    <span className="h-2 w-2 rounded-full bg-temple-emerald" />
                    {totals.memorized} Memorized
                  </span>
                )}
                {totals.bookmarked > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 text-temple-lavender">
                    <Bookmark className="h-3.5 w-3.5" />
                    {totals.bookmarked} Bookmarked
                  </span>
                )}
              </div>
            </div>

            {totals.totalEngaged > 0 && (
              <>
                <div
                  className="mt-4 h-3 w-full overflow-hidden rounded-full bg-temple-divider/50"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={TOTAL_GITA_VERSES}
                  aria-valuenow={totals.totalEngaged}
                  aria-label="Overall Bhagavad-gita verse progress"
                >
                  <div className="flex h-full w-full">
                    <div
                      className="h-full bg-temple-emerald transition-all duration-bead ease-meditative"
                      style={{
                        width: `${(totals.memorized / TOTAL_GITA_VERSES) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-temple-teal transition-all duration-bead ease-meditative"
                      style={{
                        width: `${(totals.studied / TOTAL_GITA_VERSES) * 100}%`,
                      }}
                    />
                    <div
                      className="h-full bg-temple-cobalt transition-all duration-bead ease-meditative"
                      style={{ width: `${(totals.read / TOTAL_GITA_VERSES) * 100}%` }}
                    />
                  </div>
                </div>
                <p className="tabular-counter mt-2 text-right text-xs text-ink-muted">
                  {totals.pct.toFixed(1)}% complete
                </p>
              </>
            )}
          </div>
        ) : null}

        {/* 18-Chapter Grid */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {filteredChapters.map((ch) => {
            const st = chapterStatsMap[ch.chapter] ?? {
              engaged: 0,
              read: 0,
              studied: 0,
              memorized: 0,
              bookmarked: 0,
            };
            const isComplete = st.engaged >= ch.verseCount;

            return (
              <button
                key={ch.chapter}
                type="button"
                onClick={() => {
                  setActiveChapter(ch);
                  setVerseSearch("");
                  setFilterMode("all");
                  setExpandedNoteId(null);
                  setCustomGroupError(null);
                }}
                className={`surface-plaque group flex min-h-[76px] items-center gap-3.5 rounded-2xl p-4 text-left transition-all duration-hover ease-meditative hover:-translate-y-0.5 hover:border-temple-brass focus-visible:outline-2 focus-visible:outline-temple-gold active:scale-[0.99] sm:gap-4 ${
                  isComplete ? "border-temple-emerald/60" : ""
                }`}
              >
                {st.engaged > 0 ? (
                  <ChapterRing
                    completedCount={st.engaged}
                    totalCount={ch.verseCount}
                    memorizedCount={st.memorized}
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-temple-divider/80 bg-temple-walnut/40 font-display text-sm font-semibold text-temple-gold transition-colors group-hover:border-temple-brass"
                    aria-hidden="true"
                  >
                    {ch.chapter}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-counter text-[11px] font-semibold uppercase tracking-[0.14em] text-temple-gold">
                      Chapter {ch.chapter}
                    </span>
                    <span className="tabular-counter text-[11px] text-ink-muted">
                      {st.engaged > 0
                        ? `${st.engaged}/${ch.verseCount} texts`
                        : `${ch.verseCount} verses`}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-sanskrit text-base text-ink-primary group-hover:text-temple-gold">
                    {ch.sanskritName}
                  </p>
                  <p className="truncate text-xs text-ink-secondary">
                    {ch.englishTitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Slide-Over Chapter Verse Drawer */}
        <AnimatePresence>
          {activeChapter && (
            <div
              className="fixed inset-0 z-50 flex justify-end"
              role="dialog"
              aria-modal="true"
              aria-labelledby="chapter-drawer-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
                onClick={() => setActiveChapter(null)}
              />

              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.3, ease: MEDITATIVE_EASE }}
                className="relative z-10 flex h-[100dvh] w-full flex-col border-l border-temple-brass/60 bg-temple-walnut shadow-2xl sm:max-w-xl lg:max-w-2xl"
              >
                {/* Drawer Header */}
                <div className="pt-safe border-b border-temple-divider bg-temple-rosewood/95 px-4 pb-3.5 pt-4 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="tabular-counter text-[11px] font-semibold uppercase tracking-[0.18em] text-temple-gold">
                        Chapter {activeChapter.chapter} ·{" "}
                        {activeChapter.verseCount} Verses
                      </p>
                      <h3
                        id="chapter-drawer-title"
                        className="mt-0.5 truncate font-sanskrit text-lg text-ink-primary sm:text-xl"
                      >
                        {activeChapter.sanskritName}
                      </h3>
                      <p className="line-clamp-1 font-iast text-xs text-ink-secondary sm:text-sm">
                        {activeChapter.iastName} — {activeChapter.englishTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveChapter(null)}
                      aria-label="Close chapter drawer"
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Drawer Bulk Action + Search + Filter */}
                  <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={handleMarkChapterRead}
                      className="btn-pitambara inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                    >
                      <CheckCheck className="h-4 w-4" aria-hidden="true" />
                      Mark chapter read
                    </button>

                    <label className="relative min-w-0 flex-1">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        placeholder="Filter verse (e.g. 2.13) or note…"
                        value={verseSearch}
                        onChange={(e) => setVerseSearch(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 pl-8 pr-3 text-base text-ink-primary placeholder:text-ink-muted/70 focus:border-temple-gold focus:outline-none sm:text-xs"
                      />
                    </label>
                  </div>

                  {/* Single-row horizontally scrollable filter chips on mobile */}
                  <div className="no-scrollbar -mx-1 mt-3 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-0.5 sm:flex-wrap">
                    {(
                      [
                        { key: "all", label: "All" },
                        { key: "not_started", label: "Pending" },
                        { key: "read", label: "Read" },
                        { key: "studied", label: "Studied" },
                        { key: "memorized", label: "Memorized" },
                        { key: "bookmarked", label: "Bookmarked" },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setFilterMode(chip.key)}
                        className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors sm:min-h-[32px] sm:px-2.5 sm:text-[11px] ${
                          filterMode === chip.key
                            ? "border-temple-gold bg-temple-gold/20 text-ink-primary"
                            : "border-temple-divider text-ink-secondary hover:border-temple-brass"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Verse Rows List */}
                <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-y-contain px-4 py-4 sm:px-5">
                  {/* Flexible Grouped Verse ID Creator (supports printed combined verses like 1.16-18) */}
                  <form
                    onSubmit={handleAddGroupedVerse}
                    className="rounded-xl border border-dashed border-temple-divider bg-temple-rosewood/40 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-ink-muted">
                        Add grouped verse:
                      </span>
                      <input
                        type="text"
                        placeholder={`e.g. ${activeChapter.chapter}.16-18`}
                        value={customGroupInput}
                        onChange={(e) => {
                          setCustomGroupInput(e.target.value);
                          setCustomGroupError(null);
                        }}
                        className="tabular-counter min-h-[38px] w-32 rounded-lg border border-temple-divider bg-temple-walnut/80 px-2.5 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:min-h-[34px] sm:text-xs"
                      />
                      <button
                        type="submit"
                        className="btn-brass-ghost inline-flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-medium sm:min-h-[34px] sm:px-2.5"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </div>
                    {customGroupError && (
                      <p className="mt-1.5 text-[11px] text-temple-vermilion">
                        {customGroupError}
                      </p>
                    )}
                  </form>

                  {visibleVerseIds.length === 0 ? (
                    <div className="py-12 text-center text-sm text-ink-muted">
                      No verses match this filter in Chapter{" "}
                      {activeChapter.chapter}.
                    </div>
                  ) : (
                    visibleVerseIds.map((verseId) => {
                      const entry = getOrDefaultEntry(
                        activeChapter.chapter,
                        verseId
                      );
                      const isNoteOpen = expandedNoteId === verseId;
                      const vedabaseUrl = buildVedabaseUrl(
                        activeChapter.chapter,
                        verseId
                      );

                      return (
                        <div
                          key={verseId}
                          className="rounded-xl border border-temple-divider bg-temple-rosewood/70 p-3.5 transition-colors hover:border-temple-brass/70"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="tabular-counter font-display text-sm font-semibold text-temple-gold">
                                BG {verseId}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                  VERSE_STATUS_META[entry.status].badgeClass
                                }`}
                              >
                                {VERSE_STATUS_META[entry.status].shortLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  upsertVerse(activeChapter.chapter, verseId, {
                                    is_bookmarked: !entry.is_bookmarked,
                                  })
                                }
                                aria-label={
                                  entry.is_bookmarked
                                    ? `Remove bookmark on ${verseId}`
                                    : `Bookmark ${verseId}`
                                }
                                className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border transition-colors sm:min-h-[34px] sm:min-w-[34px] ${
                                  entry.is_bookmarked
                                    ? "border-temple-lavender/70 bg-temple-lavender/20 text-temple-lavender"
                                    : "border-temple-divider text-ink-muted hover:text-ink-primary"
                                }`}
                              >
                                <Bookmark
                                  className="h-4 w-4 sm:h-3.5 sm:w-3.5"
                                  fill={
                                    entry.is_bookmarked
                                      ? "currentColor"
                                      : "none"
                                  }
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedNoteId((cur) =>
                                    cur === verseId ? null : verseId
                                  )
                                }
                                aria-label={`Personal notes for ${verseId}`}
                                className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border transition-colors sm:min-h-[34px] sm:min-w-[34px] ${
                                  entry.personal_notes || isNoteOpen
                                    ? "border-temple-gold/60 bg-temple-gold/10 text-temple-gold"
                                    : "border-temple-divider text-ink-muted hover:text-ink-primary"
                                }`}
                              >
                                <PenLine className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                              </button>

                              <a
                                href={vedabaseUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-temple-brass/60 bg-temple-walnut/50 px-3 text-xs font-medium text-ink-secondary hover:border-temple-gold hover:text-temple-gold sm:min-h-[34px] sm:px-2.5 sm:text-[11px]"
                              >
                                <BookOpen
                                  className="h-3.5 w-3.5 sm:h-3 sm:w-3"
                                  aria-hidden="true"
                                />
                                Vedabase
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </a>
                            </div>
                          </div>

                          {/* Status Selector Pills — comfortable 2×2 grid on phones */}
                          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
                            {STATUS_ORDER.map((statusKey) => {
                              const active = entry.status === statusKey;
                              return (
                                <button
                                  key={statusKey}
                                  type="button"
                                  onClick={() =>
                                    upsertVerse(
                                      activeChapter.chapter,
                                      verseId,
                                      {
                                        status: statusKey,
                                      }
                                    )
                                  }
                                  className={`min-h-[40px] rounded-lg border px-2.5 text-xs font-medium transition-colors sm:min-h-[32px] sm:text-[11px] ${
                                    active
                                      ? "border-temple-gold bg-temple-saffron text-temple-saffronInk"
                                      : "border-temple-divider/80 bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                                  }`}
                                >
                                  {VERSE_STATUS_META[statusKey].label}
                                </button>
                              );
                            })}
                          </div>

                          {/* Expandable Private Reflection Note */}
                          {isNoteOpen && (
                            <div className="mt-3">
                              <label
                                htmlFor={`note-${verseId}`}
                                className="mb-1 block text-[11px] text-ink-muted"
                              >
                                Private reflection note (visible only to you)
                              </label>
                              <textarea
                                id={`note-${verseId}`}
                                rows={3}
                                placeholder="Capture a realization, class point, or memorization cue…"
                                value={entry.personal_notes}
                                onChange={(e) =>
                                  upsertVerse(activeChapter.chapter, verseId, {
                                    personal_notes: e.target.value,
                                  })
                                }
                                className="w-full rounded-lg border border-temple-divider bg-temple-walnut/80 p-2.5 text-base leading-relaxed text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-xs"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Drawer Footer */}
                <div className="pb-safe flex flex-wrap items-center justify-between gap-2 border-t border-temple-divider bg-temple-rosewood/95 px-4 py-3 text-xs text-ink-muted sm:px-5">
                  <span>
                    Verse links open on{" "}
                    <a
                      href="https://vedabase.io/en/library/bg/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-temple-gold hover:underline"
                    >
                      vedabase.io
                    </a>
                    .
                  </span>
                  {toast && (
                    <span className="inline-flex items-center gap-1 text-temple-emerald">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {toast}
                    </span>
                  )}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
