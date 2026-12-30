import type { VerseProgressMap } from "@/components/GitaTrackerGrid";
import type { ChapterNumber } from "@/lib/gita-data";

const DAILY_ROUNDS_KEY = "gitamala:daily-rounds:v1";
const GITA_LOCAL_KEY = "gitamala:gita-progress:v1";
export const BEADS_PER_STANDARD_ROUND = 108;

export interface DailyChantingEntry {
  id: string;
  /** "rounds" when logged as whole rounds, "naam" when entered as total naam japa */
  kind: "rounds" | "naam";
  rounds: number;
  naamCount: number;
  durationSeconds: number;
  note?: string;
  source: "live_mala" | "manual";
  createdAt: string;
}

export interface LocalDailyRoundBucket {
  rounds: number;
  naamCount?: number;
  durationSeconds: number;
  notes: string[];
  entries?: DailyChantingEntry[];
}

type LocalDailyRoundsStore = Record<string, LocalDailyRoundBucket>;

export interface DailyProgressSummary {
  /** Local YYYY-MM-DD key */
  dateKey: string;
  /** True when dateKey matches the user's current local calendar date */
  isToday: boolean;
  /** Formatted human date, e.g. "Monday, December 29, 2026" */
  formattedDate: string;
  /** Whole japa rounds completed on this date (live + manual rounds + whole rounds from naam) */
  roundsToday: number;
  /** Total exact naam japa count on this date (rounds * 108 + extra manual naam counts) */
  totalNaamToday: number;
  /** Remaining partial beads beyond whole rounds (0–107) */
  extraBeadsToday: number;
  /** Total timed chanting seconds on this date (only from live mala rounds) */
  chantingSecondsToday: number;
  /** Total Gītā texts touched on this date (read + studied + memorized) */
  textsTotalToday: number;
  readCountToday: number;
  studiedCountToday: number;
  memorizedCountToday: number;
  /** Distinct chapters touched on this date, sorted ascending */
  chaptersToday: ChapterNumber[];
  /** Up to 6 sample verse IDs touched on this date (e.g. ["2.13", "2.47"]) */
  sampleVersesToday: string[];
  /** Optional latest manual reflection/note recorded on this date */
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

/**
 * Parses a YYYY-MM-DD local date key safely without UTC timezone shifting.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function formatShortDateLabel(dateKey: string): string {
  const todayKey = getLocalDateKey();
  if (dateKey === todayKey) return "Today";
  const d = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(d);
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

function makeEntryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `entry-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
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
    // Persistent — never auto-truncate user history!
    window.localStorage.setItem(DAILY_ROUNDS_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

function recomputeBucket(entries: DailyChantingEntry[]): LocalDailyRoundBucket {
  let totalNaam = 0;
  let totalDuration = 0;
  const notes: string[] = [];

  for (const entry of entries) {
    totalNaam += Math.max(0, Math.floor(entry.naamCount));
    totalDuration += Math.max(0, Math.round(entry.durationSeconds));
    const clean = entry.note?.trim();
    if (clean && !notes.includes(clean)) notes.push(clean);
  }

  return {
    rounds: Math.floor(totalNaam / BEADS_PER_STANDARD_ROUND),
    naamCount: totalNaam,
    durationSeconds: totalDuration,
    notes: notes.slice(-10),
    entries,
  };
}

/**
 * Normalizes legacy buckets that didn't store `entries` or `naamCount`.
 */
function getBucketEntries(bucket: LocalDailyRoundBucket | undefined, dateKey: string): DailyChantingEntry[] {
  if (!bucket) return [];
  if (Array.isArray(bucket.entries)) return bucket.entries;

  const fallbackNaam =
    typeof bucket.naamCount === "number"
      ? bucket.naamCount
      : (bucket.rounds ?? 0) * BEADS_PER_STANDARD_ROUND;
  if (fallbackNaam <= 0) return [];

  return [
    {
      id: `legacy-${dateKey}`,
      kind: "rounds",
      rounds: bucket.rounds ?? Math.floor(fallbackNaam / BEADS_PER_STANDARD_ROUND),
      naamCount: fallbackNaam,
      durationSeconds: bucket.durationSeconds ?? 0,
      note: bucket.notes?.[bucket.notes.length - 1],
      source: "manual",
      createdAt: new Date().toISOString(),
    },
  ];
}

/**
 * Records completed rounds locally under the specified date key (defaults to today)
 * so every live round and manual entry stays persisted permanently.
 */
export function recordLocalDailyRound(
  rounds: number,
  durationSeconds = 0,
  note?: string | null,
  dateKey: string = getLocalDateKey(),
  source: "live_mala" | "manual" = "live_mala"
): DailyChantingEntry | null {
  if (typeof window === "undefined" || rounds <= 0) return null;
  const wholeRounds = Math.floor(rounds);
  if (wholeRounds <= 0) return null;

  const store = readDailyStore();
  const entries = [...getBucketEntries(store[dateKey], dateKey)];
  const cleanNote = note?.trim() || undefined;

  const entry: DailyChantingEntry = {
    id: makeEntryId(),
    kind: "rounds",
    rounds: wholeRounds,
    naamCount: wholeRounds * BEADS_PER_STANDARD_ROUND,
    durationSeconds: Math.max(0, Math.round(durationSeconds)),
    note: cleanNote,
    source,
    createdAt: new Date().toISOString(),
  };

  entries.push(entry);
  store[dateKey] = recomputeBucket(entries);
  writeDailyStore(store);
  return entry;
}

/**
 * Records exact total naam japa count (e.g. 54, 108, 500, 1728) for any date key.
 */
export function recordLocalNaamJapa(
  naamCount: number,
  note?: string | null,
  dateKey: string = getLocalDateKey()
): DailyChantingEntry | null {
  if (typeof window === "undefined" || naamCount <= 0) return null;
  const safeNaam = Math.floor(naamCount);
  if (safeNaam <= 0) return null;

  const store = readDailyStore();
  const entries = [...getBucketEntries(store[dateKey], dateKey)];
  const cleanNote = note?.trim() || undefined;

  const entry: DailyChantingEntry = {
    id: makeEntryId(),
    kind: "naam",
    rounds: Math.floor(safeNaam / BEADS_PER_STANDARD_ROUND),
    naamCount: safeNaam,
    durationSeconds: 0,
    note: cleanNote,
    source: "manual",
    createdAt: new Date().toISOString(),
  };

  entries.push(entry);
  store[dateKey] = recomputeBucket(entries);
  writeDailyStore(store);
  return entry;
}

/**
 * Deletes a single mistaken entry for the given date key and recomputes totals.
 */
export function removeLocalDailyEntry(dateKey: string, entryId: string): void {
  if (typeof window === "undefined") return;
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey).filter(
    (e) => e.id !== entryId
  );
  if (entries.length === 0) {
    delete store[dateKey];
  } else {
    store[dateKey] = recomputeBucket(entries);
  }
  writeDailyStore(store);
}

export function getLocalBucketForDate(dateKey: string): {
  rounds: number;
  naamCount: number;
  durationSeconds: number;
  notes: string[];
  entries: DailyChantingEntry[];
} {
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey);
  const bucket = recomputeBucket(entries);
  return {
    rounds: bucket.rounds,
    naamCount: bucket.naamCount ?? 0,
    durationSeconds: bucket.durationSeconds,
    notes: bucket.notes,
    entries,
  };
}

export function getLocalTodayBucket() {
  return getLocalBucketForDate(getLocalDateKey());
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
 * Returns all local YYYY-MM-DD keys that have recorded chanting or Gītā study,
 * sorted newest first.
 */
export function getSavedDateKeys(gitaProgress?: VerseProgressMap): string[] {
  const dateSet = new Set<string>();
  const store = readDailyStore();

  for (const [key, bucket] of Object.entries(store)) {
    const entries = getBucketEntries(bucket, key);
    if (entries.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
      dateSet.add(key);
    }
  }

  const gitaMap = gitaProgress ?? readLocalGitaProgress();
  for (const entry of Object.values(gitaMap)) {
    if (!entry || entry.status === "not_started" || !entry.last_read_at) {
      continue;
    }
    const d = new Date(entry.last_read_at);
    if (!Number.isNaN(d.getTime())) {
      dateSet.add(getLocalDateKey(d));
    }
  }

  return Array.from(dateSet).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

/**
 * Compiles a strictly real summary for ANY local date (YYYY-MM-DD) using
 * persistent localStorage and optional Supabase-fetched overrides.
 */
export function buildSummaryForDate(
  dateKey: string,
  options?: {
    serverRoundsForDate?: number | null;
    gitaProgress?: VerseProgressMap;
    extraSessionRounds?: number;
  }
): DailyProgressSummary {
  const todayKey = getLocalDateKey();
  const isToday = dateKey === todayKey;
  const dateObj = parseLocalDateKey(dateKey);
  const localBucket = getLocalBucketForDate(dateKey);

  const serverOrExtraRounds = Math.max(
    options?.serverRoundsForDate ?? 0,
    isToday ? (options?.extraSessionRounds ?? 0) : 0
  );
  const roundsToday = Math.max(localBucket.rounds, serverOrExtraRounds);
  const totalNaamToday = Math.max(
    localBucket.naamCount,
    serverOrExtraRounds * BEADS_PER_STANDARD_ROUND
  );
  const extraBeadsToday =
    totalNaamToday > roundsToday * BEADS_PER_STANDARD_ROUND
      ? totalNaamToday - roundsToday * BEADS_PER_STANDARD_ROUND
      : 0;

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
    isToday,
    formattedDate: formatReadableDate(dateObj),
    roundsToday,
    totalNaamToday,
    extraBeadsToday,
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

/**
 * Convenience wrapper for today's summary.
 */
export function buildTodaySummary(options?: {
  serverTodayRounds?: number | null;
  gitaProgress?: VerseProgressMap;
  extraSessionRounds?: number;
}): DailyProgressSummary {
  return buildSummaryForDate(getLocalDateKey(), {
    serverRoundsForDate: options?.serverTodayRounds,
    gitaProgress: options?.gitaProgress,
    extraSessionRounds: options?.extraSessionRounds,
  });
}
