import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { CompletedRoundPayload } from "@/components/TulsiMalaStudio";
import type { GlobalStats } from "@/components/LandingHero";
import type {
  VerseProgressEntry,
  VerseProgressMap,
} from "@/components/GitaTrackerGrid";
import type {
  LeaderboardEntry,
  LeaderboardPeriod,
  ManualLogPayload,
  SanghaGroupEntry,
} from "@/components/SanghaLeaderboard";
import type { ChapterNumber, GitaVerseStatus } from "@/lib/gita-data";

const PENDING_SESSIONS_KEY = "gitamala:pending-sessions:v1";
const GITA_LOCAL_KEY = "gitamala:gita-progress:v1";

export type JapaInsertPayload = CompletedRoundPayload | ManualLogPayload;

interface QueuedSession {
  id: string;
  queuedAt: string;
  payload: JapaInsertPayload;
}

function readPendingQueue(): QueuedSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PENDING_SESSIONS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as QueuedSession[]) : [];
  } catch {
    return [];
  }
}

function writePendingQueue(queue: QueuedSession[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PENDING_SESSIONS_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota issues
  }
}

interface JapaSessionInsertRow {
  user_id: string;
  mode: "live_mala" | "quick_manual";
  rounds_chanted: number;
  beads_per_round: number;
  started_at: string;
  ended_at: string;
  duration_seconds: number | null;
  device_info?: {
    used_auto_pace: boolean;
    playback_speed: number;
  } | null;
  note?: string | null;
  is_manual_log: boolean;
  integrity_flag: boolean;
  integrity_reason: string | null;
}

function toSessionRow(
  userId: string,
  payload: JapaInsertPayload
): JapaSessionInsertRow {
  if (payload.mode === "quick_manual") {
    const nowIso = new Date().toISOString();
    return {
      user_id: userId,
      mode: "quick_manual",
      rounds_chanted: payload.rounds_chanted,
      beads_per_round: payload.beads_per_round,
      started_at: nowIso,
      ended_at: nowIso,
      duration_seconds: null,
      note: payload.note,
      is_manual_log: true,
      integrity_flag: payload.integrity_flag,
      integrity_reason: payload.integrity_reason,
    };
  }

  return {
    user_id: userId,
    mode: "live_mala",
    rounds_chanted: payload.rounds_chanted,
    beads_per_round: payload.beads_per_round,
    started_at: payload.started_at,
    ended_at: payload.ended_at,
    duration_seconds: payload.duration_seconds,
    device_info: {
      used_auto_pace: payload.used_auto_pace,
      playback_speed: payload.playback_speed,
    },
    is_manual_log: false,
    integrity_flag: payload.integrity_flag,
    integrity_reason: payload.integrity_reason,
  };
}

/**
 * Records a completed live round or manual offline log.
 * Queues into localStorage when offline, unauthenticated, or Supabase fails.
 */
export async function recordJapaSession(
  payload: JapaInsertPayload
): Promise<{ savedRemotely: boolean; queuedLocally: boolean }> {
  const supabase = getSupabaseBrowserClient();
  const queueLocally = () => {
    const existing = readPendingQueue();
    existing.push({
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : String(Date.now()),
      queuedAt: new Date().toISOString(),
      payload,
    });
    writePendingQueue(existing);
    return { savedRemotely: false, queuedLocally: true };
  };

  if (!supabase) return queueLocally();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return queueLocally();

    const { error } = await supabase
      .from("japa_sessions")
      .insert(toSessionRow(user.id, payload));

    if (error) {
      console.warn("Session insert deferred to offline queue:", error.message);
      return queueLocally();
    }
    return { savedRemotely: true, queuedLocally: false };
  } catch {
    return queueLocally();
  }
}

/**
 * Upserts one Bhagavad-gītā verse entry for the signed-in user.
 */
export async function upsertGitaVerse(
  entry: VerseProgressEntry
): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase.from("gita_verse_progress").upsert(
    {
      user_id: user.id,
      chapter_number: entry.chapter_number,
      verse_id: entry.verse_id,
      status: entry.status,
      is_bookmarked: entry.is_bookmarked,
      personal_notes: entry.personal_notes || null,
      last_read_at: entry.last_read_at,
    },
    { onConflict: "user_id,verse_id" }
  );

  return !error;
}

/**
 * Bulk upsert (used by "Mark chapter read").
 */
export async function bulkUpsertGitaVerses(
  entries: VerseProgressEntry[]
): Promise<boolean> {
  if (entries.length === 0) return true;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const rows = entries.map((entry) => ({
    user_id: user.id,
    chapter_number: entry.chapter_number,
    verse_id: entry.verse_id,
    status: entry.status,
    is_bookmarked: entry.is_bookmarked,
    personal_notes: entry.personal_notes || null,
    last_read_at: entry.last_read_at,
  }));

  const { error } = await supabase
    .from("gita_verse_progress")
    .upsert(rows, { onConflict: "user_id,verse_id" });

  return !error;
}

/**
 * Flushes local guest japa sessions and Gītā progress into Supabase after login.
 */
export async function syncGuestDataToSupabase(): Promise<{
  syncedSessions: number;
  syncedVerses: number;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { syncedSessions: 0, syncedVerses: 0 };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { syncedSessions: 0, syncedVerses: 0 };

  let syncedSessions = 0;
  const pending = readPendingQueue();
  if (pending.length > 0) {
    const remaining: QueuedSession[] = [];
    for (const item of pending) {
      const { error } = await supabase
        .from("japa_sessions")
        .insert(toSessionRow(user.id, item.payload));
      if (error) remaining.push(item);
      else syncedSessions += 1;
    }
    writePendingQueue(remaining);
  }

  let syncedVerses = 0;
  try {
    const rawGita = window.localStorage.getItem(GITA_LOCAL_KEY);
    if (rawGita) {
      const map = JSON.parse(rawGita) as VerseProgressMap;
      const entries = Object.values(map).filter(
        (e) =>
          e.status !== "not_started" ||
          e.is_bookmarked ||
          Boolean(e.personal_notes?.trim())
      );
      if (entries.length > 0) {
        const ok = await bulkUpsertGitaVerses(entries);
        if (ok) syncedVerses = entries.length;
      }
    }
  } catch {
    // Ignore malformed localStorage payload
  }

  return { syncedSessions, syncedVerses };
}

export async function fetchGitaProgress(): Promise<VerseProgressMap | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("gita_verse_progress")
    .select(
      "verse_id, chapter_number, status, is_bookmarked, personal_notes, last_read_at"
    )
    .eq("user_id", user.id);

  if (error || !data) return null;

  const map: VerseProgressMap = {};
  for (const row of data) {
    map[row.verse_id] = {
      verse_id: row.verse_id,
      chapter_number: row.chapter_number as ChapterNumber,
      status: row.status as GitaVerseStatus,
      is_bookmarked: Boolean(row.is_bookmarked),
      personal_notes: row.personal_notes ?? "",
      last_read_at: row.last_read_at ?? null,
    };
  }
  return map;
}

export async function fetchGlobalStats(): Promise<GlobalStats | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_global_stats");
  if (error || !data || !Array.isArray(data) || data.length === 0) return null;

  const row = data[0] as Record<string, unknown>;
  return {
    today_rounds: Number(row.today_rounds ?? 0),
    all_time_rounds: Number(row.all_time_rounds ?? 0),
    total_devotees: Number(row.total_devotees ?? 0),
    active_chant_rooms: Number(row.active_chant_rooms ?? 0),
  };
}

export async function fetchLeaderboard(
  period: LeaderboardPeriod,
  countryCode?: string | null,
  groupId?: string | null
): Promise<LeaderboardEntry[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_period_leaderboard", {
    p_period: period,
    p_country_code: countryCode || null,
    p_group_id: groupId || null,
    p_limit: 50,
    p_offset: 0,
  });

  if (error || !Array.isArray(data)) return null;
  return data.map((row) => ({
    ...row,
    rank: row.rank !== null ? Number(row.rank) : null,
    period_rounds: Number(row.period_rounds ?? 0),
    total_rounds: Number(row.total_rounds ?? 0),
    current_streak: Number(row.current_streak ?? 0),
  })) as LeaderboardEntry[];
}

export async function fetchSanghaGroups(
  period: LeaderboardPeriod,
  countryCode?: string | null
): Promise<SanghaGroupEntry[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_sangha_group_leaderboard", {
    p_period: period,
    p_country_code: countryCode || null,
    p_limit: 50,
    p_offset: 0,
  });

  if (error || !Array.isArray(data)) return null;
  return data.map((row) => ({
    ...row,
    group_rank: Number(row.group_rank ?? 0),
    member_count: Number(row.member_count ?? 0),
    period_rounds: Number(row.period_rounds ?? 0),
  })) as SanghaGroupEntry[];
}

export async function fetchMyRoundsForDate(
  userId: string,
  dateKey: string
): Promise<number | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const timezone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  const { data, error } = await supabase.rpc("get_user_daily_rounds", {
    p_user_id: userId,
    p_date: dateKey,
    p_timezone: timezone,
  });

  if (error || data === null || data === undefined) return null;
  return Number(data);
}

export async function fetchMyTodayRounds(
  userId: string
): Promise<number | null> {
  const todayLocal = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
  return fetchMyRoundsForDate(userId, todayLocal);
}

export async function updatePrivateMode(isPrivate: boolean): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from("profiles")
    .update({ personal_devotional_mode: isPrivate })
    .eq("id", user.id);

  return !error;
}
