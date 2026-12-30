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
  /** Whether the optional note is allowed on public /share/[handle]/[date] links */
  noteIsPublic?: boolean;
  /** Linked Supabase japa_sessions.id when synced */
  remoteId?: string;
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

export interface CalendarDayCell {
  dateKey: string;
  rounds: number;
  naamCount: number;
  durationSeconds: number;
  textsRead: number;
  entryCount: number;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
}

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

/**
 * Converts YYYY-MM-DD to a pure integer day index (immune to DST / UTC shifts).
 */
function dateKeyToDayNumber(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  return Math.floor(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) /
      86_400_000
  );
}

/**
 * Pure, DST-safe streak calculation from any set of active YYYY-MM-DD keys.
 * Current streak stays alive if the latest active date is today or yesterday.
 */
export function computeStreaksFromDateKeys(
  activeDateKeys: Iterable<string>,
  todayKey: string = getLocalDateKey()
): StreakStats {
  const dayNumSet = new Set<number>();
  for (const key of activeDateKeys) {
    const num = dateKeyToDayNumber(key);
    if (num !== null) dayNumSet.add(num);
  }

  if (dayNumSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 };
  }

  const sorted = Array.from(dayNumSet).sort((a, b) => a - b);
  let longest = 1;
  let run = 1;

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const todayNum = dateKeyToDayNumber(todayKey);
  const latestNum = sorted[sorted.length - 1];
  const current =
    todayNum !== null && (latestNum === todayNum || latestNum === todayNum - 1)
      ? run
      : 0;

  return {
    currentStreak: current,
    longestStreak: longest,
    totalActiveDays: sorted.length,
  };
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
function getBucketEntries(
  bucket: LocalDailyRoundBucket | undefined,
  dateKey: string
): DailyChantingEntry[] {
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
      rounds:
        bucket.rounds ?? Math.floor(fallbackNaam / BEADS_PER_STANDARD_ROUND),
      naamCount: fallbackNaam,
      durationSeconds: bucket.durationSeconds ?? 0,
      note: bucket.notes?.[bucket.notes.length - 1],
      noteIsPublic: false,
      source: "manual",
      createdAt: new Date().toISOString(),
    },
  ];
}

/**
 * Records completed rounds locally under the specified date key (defaults to today).
 */
export function recordLocalDailyRound(
  rounds: number,
  durationSeconds = 0,
  note?: string | null,
  dateKey: string = getLocalDateKey(),
  source: "live_mala" | "manual" = "live_mala",
  noteIsPublic = false,
  remoteId?: string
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
    noteIsPublic: Boolean(cleanNote && noteIsPublic),
    remoteId,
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
  dateKey: string = getLocalDateKey(),
  noteIsPublic = false,
  remoteId?: string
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
    noteIsPublic: Boolean(cleanNote && noteIsPublic),
    remoteId,
    source: "manual",
    createdAt: new Date().toISOString(),
  };

  entries.push(entry);
  store[dateKey] = recomputeBucket(entries);
  writeDailyStore(store);
  return entry;
}

/**
 * Links a local entry to its confirmed Supabase row ID after insert/sync.
 */
export function attachRemoteIdToLocalEntry(
  dateKey: string,
  entryId: string,
  remoteId: string
): void {
  if (typeof window === "undefined" || !remoteId) return;
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey);
  let changed = false;
  const updated = entries.map((e) => {
    if (e.id === entryId) {
      changed = true;
      return { ...e, remoteId };
    }
    return e;
  });
  if (changed) {
    store[dateKey] = recomputeBucket(updated);
    writeDailyStore(store);
  }
}

/**
 * Updates public visibility flag of an entry's note locally.
 */
export function updateLocalEntryNoteVisibility(
  dateKey: string,
  entryId: string,
  isPublic: boolean
): void {
  if (typeof window === "undefined") return;
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey);
  const updated = entries.map((e) =>
    e.id === entryId || e.remoteId === entryId
      ? { ...e, noteIsPublic: isPublic }
      : e
  );
  store[dateKey] = recomputeBucket(updated);
  writeDailyStore(store);
}

/**
 * Deletes an entry locally (matching local `id` or `remoteId`) and returns
 * the removed entry snapshot for optimistic rollback if remote sync fails.
 */
export function removeLocalDailyEntry(
  dateKey: string,
  entryId: string
): DailyChantingEntry | null {
  if (typeof window === "undefined") return null;
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey);
  const removed =
    entries.find((e) => e.id === entryId || e.remoteId === entryId) ?? null;
  if (!removed) return null;

  const remaining = entries.filter(
    (e) => e.id !== entryId && e.remoteId !== entryId
  );
  if (remaining.length === 0) {
    delete store[dateKey];
  } else {
    store[dateKey] = recomputeBucket(remaining);
  }
  writeDailyStore(store);
  return removed;
}

/**
 * Restores a previously removed local entry (used for optimistic rollback).
 */
export function restoreLocalDailyEntry(
  dateKey: string,
  entry: DailyChantingEntry
): void {
  if (typeof window === "undefined") return;
  const store = readDailyStore();
  const entries = getBucketEntries(store[dateKey], dateKey);
  if (entries.some((e) => e.id === entry.id)) return;
  entries.push(entry);
  entries.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  store[dateKey] = recomputeBucket(entries);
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
 * Returns local calendar day cells map (YYYY-MM-DD -> CalendarDayCell) for a given month.
 */
export function getLocalMonthCalendarMap(
  year: number,
  monthIndex0: number,
  gitaProgress?: VerseProgressMap
): Record<string, CalendarDayCell> {
  const prefix = `${year}-${String(monthIndex0 + 1).padStart(2, "0")}-`;
  const map: Record<string, CalendarDayCell> = {};
  const store = readDailyStore();

  for (const [key, rawBucket] of Object.entries(store)) {
    if (!key.startsWith(prefix)) continue;
    const entries = getBucketEntries(rawBucket, key);
    if (entries.length === 0) continue;
    const bucket = recomputeBucket(entries);
    map[key] = {
      dateKey: key,
      rounds: bucket.rounds,
      naamCount: bucket.naamCount ?? 0,
      durationSeconds: bucket.durationSeconds,
      textsRead: 0,
      entryCount: entries.length,
    };
  }

  const gitaMap = gitaProgress ?? readLocalGitaProgress();
  for (const entry of Object.values(gitaMap)) {
    if (!entry || entry.status === "not_started" || !entry.last_read_at) {
      continue;
    }
    const d = new Date(entry.last_read_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = getLocalDateKey(d);
    if (!key.startsWith(prefix)) continue;

    const existing = map[key] ?? {
      dateKey: key,
      rounds: 0,
      naamCount: 0,
      durationSeconds: 0,
      textsRead: 0,
      entryCount: 0,
    };
    existing.textsRead += 1;
    map[key] = existing;
  }

  return map;
}

/**
 * Returns local all-time chanting totals and real streaks.
 */
export function getLocalAllTimeStats(): {
  totalRounds: number;
  totalNaam: number;
  streaks: StreakStats;
} {
  const store = readDailyStore();
  let totalNaam = 0;
  const activeKeys: string[] = [];

  for (const [key, rawBucket] of Object.entries(store)) {
    const entries = getBucketEntries(rawBucket, key);
    if (entries.length === 0) continue;
    const bucket = recomputeBucket(entries);
    if ((bucket.naamCount ?? 0) > 0 || bucket.rounds > 0) {
      totalNaam += bucket.naamCount ?? 0;
      activeKeys.push(key);
    }
  }

  return {
    totalRounds: Math.floor(totalNaam / BEADS_PER_STANDARD_ROUND),
    totalNaam,
    streaks: computeStreaksFromDateKeys(activeKeys),
  };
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
 * Returns detailed Gītā verses touched on a specific local YYYY-MM-DD date.
 */
export function getGitaVersesForDate(
  dateKey: string,
  gitaProgress?: VerseProgressMap
) {
  const gitaMap = gitaProgress ?? readLocalGitaProgress();
  return Object.values(gitaMap)
    .filter((entry) => {
      if (!entry || entry.status === "not_started" || !entry.last_read_at) {
        return false;
      }
      const d = new Date(entry.last_read_at);
      if (Number.isNaN(d.getTime())) return false;
      return getLocalDateKey(d) === dateKey;
    })
    .sort((a, b) => {
      const [ac, av] = a.verse_id.split(".").map((n) => parseInt(n, 10) || 0);
      const [bc, bv] = b.verse_id.split(".").map((n) => parseInt(n, 10) || 0);
      return ac !== bc ? ac - bc : av - bv;
    });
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

  const versesOnDate = getGitaVersesForDate(dateKey, options?.gitaProgress);

  let readCountToday = 0;
  let studiedCountToday = 0;
  let memorizedCountToday = 0;
  const chapterSet = new Set<ChapterNumber>();
  const verseIds: string[] = [];

  for (const entry of versesOnDate) {
    if (entry.status === "read") readCountToday += 1;
    else if (entry.status === "studied") studiedCountToday += 1;
    else if (entry.status === "memorized") memorizedCountToday += 1;
    chapterSet.add(entry.chapter_number);
    verseIds.push(entry.verse_id);
  }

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
    sampleVersesToday: verseIds.slice(0, 6),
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
