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
import { getLocalDateKey } from "@/lib/daily-summary";

const PENDING_SESSIONS_KEY = "gitamala:pending-sessions:v1";
const PENDING_DELETES_KEY = "gitamala:pending-deletes:v1";
const GITA_LOCAL_KEY = "gitamala:gita-progress:v1";

export type JapaInsertPayload = CompletedRoundPayload | ManualLogPayload;

export interface RemoteCalendarDay {
  day_date: string;
  rounds: number;
  naam_count: number;
  duration_seconds: number;
  entry_count: number;
}

export interface RemoteDayEntry {
  id: string;
  mode: "live_mala" | "quick_manual";
  rounds_chanted: number;
  naam_count: number;
  beads_per_round: number;
  duration_seconds: number | null;
  note: string | null;
  note_is_public: boolean;
  is_manual_log: boolean;
  integrity_flag: boolean;
  created_at: string;
}

export interface PublicDayShare {
  display_name: string;
  public_handle: string;
  day_date: string;
  rounds: number;
  naam_count: number;
  duration_seconds: number;
  current_streak: number;
  longest_streak: number;
  daily_sankalpa_goal: number;
  public_notes: string[];
}

export interface PublicMemberCalendar {
  display_name: string;
  public_handle: string;
  current_streak: number;
  longest_streak: number;
  total_rounds: number;
  daily_sankalpa_goal: number;
  days: Array<{
    day_date: string;
    rounds: number;
    naam_count: number;
  }>;
}

export interface RecalculatedProfileTotals {
  total_rounds: number;
  current_streak: number;
  longest_streak: number;
  today_rounds: number;
}

interface QueuedSession {
  id: string;
  queuedAt: string;
  payload: JapaInsertPayload;
}

function getLocalTimezone(): string {
  return typeof Intl !== "undefined"
    ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
    : "UTC";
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

function readPendingDeletes(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PENDING_DELETES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function writePendingDeletes(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PENDING_DELETES_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignore storage quota issues
  }
}

interface JapaSessionInsertRow {
  user_id: string;
  mode: "live_mala" | "quick_manual";
  rounds_chanted: number;
  naam_count: number;
  beads_per_round: number;
  local_date: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number | null;
  device_info?: {
    used_auto_pace: boolean;
    playback_speed: number;
  } | null;
  note?: string | null;
  note_is_public: boolean;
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
    const localDate = payload.local_date ?? getLocalDateKey();
    const naamCount =
      typeof payload.naam_count === "number" && payload.naam_count > 0
        ? Math.floor(payload.naam_count)
        : payload.rounds_chanted * payload.beads_per_round;
    return {
      user_id: userId,
      mode: "quick_manual",
      rounds_chanted: payload.rounds_chanted,
      naam_count: naamCount,
      beads_per_round: payload.beads_per_round,
      local_date: localDate,
      started_at: nowIso,
      ended_at: nowIso,
      duration_seconds: null,
      note: payload.note,
      note_is_public: Boolean(payload.note_is_public),
      is_manual_log: true,
      integrity_flag: payload.integrity_flag,
      integrity_reason: payload.integrity_reason,
    };
  }

  return {
    user_id: userId,
    mode: "live_mala",
    rounds_chanted: payload.rounds_chanted,
    naam_count: payload.rounds_chanted * payload.beads_per_round,
    beads_per_round: payload.beads_per_round,
    local_date: getLocalDateKey(new Date(payload.ended_at)),
    started_at: payload.started_at,
    ended_at: payload.ended_at,
    duration_seconds: payload.duration_seconds,
    device_info: {
      used_auto_pace: payload.used_auto_pace,
      playback_speed: payload.playback_speed,
    },
    note_is_public: false,
    is_manual_log: false,
    integrity_flag: payload.integrity_flag,
    integrity_reason: payload.integrity_reason,
  };
}

/**
 * Fallback insert row for databases before migration 03 columns are applied.
 */
function toLegacySessionRow(userId: string, payload: JapaInsertPayload) {
  const row = toSessionRow(userId, payload);
  return {
    user_id: row.user_id,
    mode: row.mode,
    rounds_chanted: row.rounds_chanted,
    beads_per_round: row.beads_per_round,
    started_at: row.started_at,
    ended_at: row.ended_at,
    duration_seconds: row.duration_seconds,
    device_info: row.device_info,
    note: row.note,
    is_manual_log: row.is_manual_log,
    integrity_flag: row.integrity_flag,
    integrity_reason: row.integrity_reason,
  };
}

/**
 * Records a completed live round or manual offline log.
 * Queues into localStorage when offline, unauthenticated, or Supabase fails.
 */
export async function recordJapaSession(
  payload: JapaInsertPayload
): Promise<{
  savedRemotely: boolean;
  queuedLocally: boolean;
  remoteId: string | null;
}> {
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
    return { savedRemotely: false, queuedLocally: true, remoteId: null };
  };

  if (!supabase) return queueLocally();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return queueLocally();

    const { data, error } = await supabase
      .from("japa_sessions")
      .insert(toSessionRow(user.id, payload))
      .select("id")
      .single();

    if (error) {
      // If migration 03 hasn't been run yet, fall back cleanly for whole-round rows
      if (payload.rounds_chanted > 0) {
        const legacy = await supabase
          .from("japa_sessions")
          .insert(toLegacySessionRow(user.id, payload))
          .select("id")
          .single();
        if (!legacy.error && legacy.data?.id) {
          return {
            savedRemotely: true,
            queuedLocally: false,
            remoteId: String(legacy.data.id),
          };
        }
      }
      console.warn("Session insert deferred to offline queue:", error.message);
      return queueLocally();
    }
    return {
      savedRemotely: true,
      queuedLocally: false,
      remoteId: data?.id ? String(data.id) : null,
    };
  } catch {
    return queueLocally();
  }
}

/**
 * Deletes a synced japa session via the authoritative soft-delete RPC that
 * immediately recalculates total_rounds, streaks, and global/Sangha totals.
 * Queues the delete offline if unreachable.
 */
export async function deleteJapaSession(sessionId: string): Promise<{
  deletedRemotely: boolean;
  queuedLocally: boolean;
  totals: RecalculatedProfileTotals | null;
}> {
  const supabase = getSupabaseBrowserClient();
  const queueDelete = () => {
    const existing = readPendingDeletes();
    existing.push(sessionId);
    writePendingDeletes(existing);
    return { deletedRemotely: false, queuedLocally: true, totals: null };
  };

  if (!supabase) return queueDelete();

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return queueDelete();

    const { data, error } = await supabase.rpc("delete_japa_session", {
      p_session_id: sessionId,
    });

    if (error) {
      // Fallback hard-delete if RPC is missing on pre-migration DB
      const fallback = await supabase
        .from("japa_sessions")
        .delete()
        .eq("id", sessionId)
        .eq("user_id", user.id);

      if (fallback.error) {
        return queueDelete();
      }
      return { deletedRemotely: true, queuedLocally: false, totals: null };
    }

    const row = Array.isArray(data) ? (data[0] as Record<string, unknown> | undefined) : undefined;
    return {
      deletedRemotely: true,
      queuedLocally: false,
      totals: row
        ? {
            total_rounds: Number(row.total_rounds ?? 0),
            current_streak: Number(row.current_streak ?? 0),
            longest_streak: Number(row.longest_streak ?? 0),
            today_rounds: Number(row.today_rounds ?? 0),
          }
        : null,
    };
  } catch {
    return queueDelete();
  }
}

/**
 * Toggles whether a session's optional note is visible on public share links.
 */
export async function toggleSessionNotePublic(
  sessionId: string,
  isPublic: boolean
): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from("japa_sessions")
    .update({ note_is_public: isPublic })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  return !error;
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
 * Flushes pending offline deletes, queued japa sessions, and local Gītā progress
 * into Supabase on login / reconnect.
 */
export async function syncGuestDataToSupabase(): Promise<{
  syncedSessions: number;
  syncedDeletes: number;
  syncedVerses: number;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { syncedSessions: 0, syncedDeletes: 0, syncedVerses: 0 };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { syncedSessions: 0, syncedDeletes: 0, syncedVerses: 0 };
  }

  // 1. Flush queued deletes first so deleted entries never resurrect
  let syncedDeletes = 0;
  const pendingDeletes = readPendingDeletes();
  if (pendingDeletes.length > 0) {
    const remainingDeletes: string[] = [];
    for (const sessionId of pendingDeletes) {
      const { error } = await supabase.rpc("delete_japa_session", {
        p_session_id: sessionId,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("not found") || msg.includes("already deleted")) {
          syncedDeletes += 1;
        } else {
          remainingDeletes.push(sessionId);
        }
      } else {
        syncedDeletes += 1;
      }
    }
    writePendingDeletes(remainingDeletes);
  }

  // 2. Flush queued session inserts
  let syncedSessions = 0;
  const pending = readPendingQueue();
  if (pending.length > 0) {
    const remaining: QueuedSession[] = [];
    for (const item of pending) {
      const { error } = await supabase
        .from("japa_sessions")
        .insert(toSessionRow(user.id, item.payload));
      if (error) {
        if (item.payload.rounds_chanted > 0) {
          const legacy = await supabase
            .from("japa_sessions")
            .insert(toLegacySessionRow(user.id, item.payload));
          if (!legacy.error) {
            syncedSessions += 1;
            continue;
          }
        }
        remaining.push(item);
      } else {
        syncedSessions += 1;
      }
    }
    writePendingQueue(remaining);
  }

  // 3. Flush Gītā verse progress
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

  return { syncedSessions, syncedDeletes, syncedVerses };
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
    public_handle:
      typeof row.public_handle === "string" ? row.public_handle : null,
    public_calendar_enabled:
      typeof row.public_calendar_enabled === "boolean"
        ? row.public_calendar_enabled
        : true,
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

  const { data, error } = await supabase.rpc("get_user_daily_rounds", {
    p_user_id: userId,
    p_date: dateKey,
    p_timezone: getLocalTimezone(),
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

export async function fetchMyMonthCalendar(
  userId: string,
  year: number,
  month1Based: number
): Promise<RemoteCalendarDay[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_user_month_calendar", {
    p_user_id: userId,
    p_year: year,
    p_month: month1Based,
    p_timezone: getLocalTimezone(),
  });

  if (error || !Array.isArray(data)) return null;
  return data.map((row) => ({
    day_date: String(row.day_date),
    rounds: Number(row.rounds ?? 0),
    naam_count: Number(row.naam_count ?? 0),
    duration_seconds: Number(row.duration_seconds ?? 0),
    entry_count: Number(row.entry_count ?? 0),
  }));
}

export async function fetchMyDayEntries(
  dateKey: string
): Promise<RemoteDayEntry[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_user_day_entries", {
    p_date: dateKey,
    p_timezone: getLocalTimezone(),
  });

  if (error || !Array.isArray(data)) return null;
  return data.map((row) => ({
    id: String(row.id),
    mode: row.mode as "live_mala" | "quick_manual",
    rounds_chanted: Number(row.rounds_chanted ?? 0),
    naam_count: Number(row.naam_count ?? 0),
    beads_per_round: Number(row.beads_per_round ?? 108),
    duration_seconds:
      row.duration_seconds !== null && row.duration_seconds !== undefined
        ? Number(row.duration_seconds)
        : null,
    note: typeof row.note === "string" ? row.note : null,
    note_is_public: Boolean(row.note_is_public),
    is_manual_log: Boolean(row.is_manual_log),
    integrity_flag: Boolean(row.integrity_flag),
    created_at: String(row.created_at),
  }));
}

export async function fetchPublicMemberCalendar(
  handle: string,
  year: number,
  month1Based: number
): Promise<PublicMemberCalendar | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase.rpc("get_public_member_calendar", {
    p_handle: handle,
    p_year: year,
    p_month: month1Based,
  });

  if (error || !Array.isArray(data) || data.length === 0) return null;
  const first = data[0] as Record<string, unknown>;
  return {
    display_name: String(first.display_name ?? "Devotee"),
    public_handle: String(first.public_handle ?? handle),
    current_streak: Number(first.current_streak ?? 0),
    longest_streak: Number(first.longest_streak ?? 0),
    total_rounds: Number(first.total_rounds ?? 0),
    daily_sankalpa_goal: Number(first.daily_sankalpa_goal ?? 16),
    days: data.map((row) => ({
      day_date: String(row.day_date),
      rounds: Number(row.rounds ?? 0),
      naam_count: Number(row.naam_count ?? 0),
    })),
  };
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

export async function updatePublicCalendarEnabled(
  enabled: boolean
): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from("profiles")
    .update({ public_calendar_enabled: enabled })
    .eq("id", user.id);

  return !error;
}

export async function syncMyProfileTimezone(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("profiles")
    .update({ timezone: getLocalTimezone() })
    .eq("id", user.id);
}
