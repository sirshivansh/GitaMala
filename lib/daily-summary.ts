import type { VerseProgressMap } from "@/components/GitaTrackerGrid";
import type { ChapterNumber } from "@/lib/gita-data";

const DAILY_ROUNDS_KEY = "gitamala:daily-rounds:v1";
const GITA_LOCAL_KEY = "gitamala:gita-progress:v1";

interface LocalDailyRoundBucket {
  rounds: number;
  durationSeconds: number;
  notes: string[];
}

type LocalDailyRoundsStore = Record<string, LocalDailyRoundBucket>;

export interface DailyProgressSummary {
  /** Local YYYY-MM-DD key */
  dateKey: string;
  /** Formatted human date, e.g. "December 29, 2026" */
  formattedDate: string;
  /** Total japa rounds completed today (live + manual offline) */
  roundsToday: number;
  /** Total timed chanting seconds today (only from live mala rounds) */
  chantingSecondsToday: number;
  /** Total Gītā texts touched today (read + studied + memorized) */
  textsTotalToday: number;
  readCountToday: number;
  studiedCountToday: number;
  memorizedCountToday: number;
  /** Distinct chapters touched today, sorted ascending */
  chaptersToday: ChapterNumber[];
  /** Up to 6 sample verse IDs touched today (e.g. ["2.13", "2.47"]) */
  sampleVersesToday: string[];
  /** Optional latest manual reflection/note recorded today */
  latestNote: string;
}

/**
 * Returns local calendar date key in YYYY-MM-DD format.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatReadableDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatChantingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return "";
  const mins = Math.floor(safe / 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs > 0) {
    return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  }
  return `${mins}m`;
}

function readDailyStore(): LocalDailyRoundsStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DAILY_ROUNDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as LocalDailyRoundsStore)
      : {};
  } catch {
    return {};
  }
}

function writeDailyStore(store: LocalDailyRoundsStore): void {
  if (typeof window === "undefined") return;
  try {
    // Keep only the most recent 60 days to stay compact in localStorage
    const keys = Object.keys(store).sort().slice(-60);
    const trimmed: LocalDailyRoundsStore = {};
    for (const k of keys) trimmed[k] = store[k];
    window.localStorage.setItem(DAILY_ROUNDS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

/**
 * Records completed rounds locally under today's local date key so the
 * daily share card works accurately even in offline/guest mode.
 */
export function recordLocalDailyRound(
  rounds: number,
  durationSeconds = 0,
  note?: string | null
): void {
  if (typeof window === "undefined" || rounds <= 0) return;
  const key = getLocalDateKey();
  const store = readDailyStore();
  const existing = store[key] ?? {
    rounds: 0,
    durationSeconds: 0,
    notes: [],
  };

  const nextNotes = [...existing.notes];
  const cleanNote = note?.trim();
  if (cleanNote && !nextNotes.includes(cleanNote)) {
    nextNotes.push(cleanNote);
  }

  store[key] = {
    rounds: existing.rounds + Math.floor(rounds),
    durationSeconds:
      existing.durationSeconds + Math.max(0, Math.round(durationSeconds)),
    notes: nextNotes.slice(-5),
  };

  writeDailyStore(store);
}

export function getLocalTodayBucket(): LocalDailyRoundBucket {
  const key = getLocalDateKey();
  const store = readDailyStore();
  return store[key] ?? { rounds: 0, durationSeconds: 0, notes: [] };
}

function readLocalGitaProgress(): VerseProgressMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(GITA_LOCAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as VerseProgressMap)
      : {};
  } catch {
    return {};
  }
}

/**
 * Compiles a strictly real summary of today's activity using localStorage
 * and optional Supabase-fetched overrides. Zero fabricated fallback values.
 */
export function buildTodaySummary(options?: {
  serverTodayRounds?: number | null;
  gitaProgress?: VerseProgressMap;
  extraSessionRounds?: number;
}): DailyProgressSummary {
  const now = new Date();
  const dateKey = getLocalDateKey(now);
  const localBucket = getLocalTodayBucket();

  const roundsToday = Math.max(
    localBucket.rounds,
    options?.serverTodayRounds ?? 0,
    options?.extraSessionRounds ?? 0
  );

  const gitaMap = options?.gitaProgress ?? readLocalGitaProgress();

  let readCountToday = 0;
  let studiedCountToday = 0;
  let memorizedCountToday = 0;
  const chapterSet = new Set<ChapterNumber>();
  const versesToday: string[] = [];

  for (const entry of Object.values(gitaMap)) {
    if (!entry || entry.status === "not_started" || !entry.last_read_at) {
      continue;
    }
    const entryDate = new Date(entry.last_read_at);
    if (Number.isNaN(entryDate.getTime())) continue;
    if (getLocalDateKey(entryDate) !== dateKey) continue;

    if (entry.status === "read") readCountToday += 1;
    else if (entry.status === "studied") studiedCountToday += 1;
    else if (entry.status === "memorized") memorizedCountToday += 1;

    chapterSet.add(entry.chapter_number);
    versesToday.push(entry.verse_id);
  }

  versesToday.sort((a, b) => {
    const [ac, av] = a.split(".").map((n) => parseInt(n, 10) || 0);
    const [bc, bv] = b.split(".").map((n) => parseInt(n, 10) || 0);
    return ac !== bc ? ac - bc : av - bv;
  });

  const chaptersToday = Array.from(chapterSet).sort((a, b) => a - b);
  const textsTotalToday =
    readCountToday + studiedCountToday + memorizedCountToday;

  return {
    dateKey,
    formattedDate: formatReadableDate(now),
    roundsToday,
    chantingSecondsToday: localBucket.durationSeconds,
    textsTotalToday,
    readCountToday,
    studiedCountToday,
    memorizedCountToday,
    chaptersToday,
    sampleVersesToday: versesToday.slice(0, 6),
    latestNote:
      localBucket.notes.length > 0
        ? localBucket.notes[localBucket.notes.length - 1]
        : "",
  };
}
