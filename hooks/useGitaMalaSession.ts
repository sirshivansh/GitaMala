"use client";

import { useCallback, useEffect, useState } from "react";
import type { AuthUserInfo } from "@/components/AuthModal";
import { getLocalAllTimeStats, getLocalTodayBucket } from "@/lib/daily-summary";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  fetchMyTodayRounds,
  syncGuestDataToSupabase,
  syncMyProfileTimezone,
  updatePublicCalendarEnabled,
} from "@/lib/sync-service";

const THEME_STORAGE_KEY = "gitamala:theme";
const PRIVATE_MODE_KEY = "gitamala:private-mode";

export interface GitaMalaAccountState {
  theme: "dark" | "light";
  toggleTheme: () => void;
  authUser: AuthUserInfo | null;
  myDisplayName: string;
  myTodayRounds: number | null;
  setMyTodayRounds: (rounds: number | null) => void;
  publicHandle: string | null;
  publicCalendarEnabled: boolean;
  togglePublicCalendar: (enabled: boolean) => void;
  privateMode: boolean;
  serverStreaks: {
    current: number | null;
    longest: number | null;
    goal: number;
  };
  localStreakCount: number;
  localTodayRounds: number;
  refreshTick: number;
  bumpRefresh: () => void;
}

/**
 * Shared client hook keeping theme, Supabase Auth, Realtime invalidation,
 * profile preferences, and local offline fallback consistent across pages.
 */
export function useGitaMalaSession(): GitaMalaAccountState {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [myDisplayName, setMyDisplayName] = useState("");
  const [myTodayRounds, setMyTodayRounds] = useState<number | null>(null);
  const [publicHandle, setPublicHandle] = useState<string | null>(null);
  const [publicCalendarEnabled, setPublicCalendarEnabled] = useState(true);
  const [privateMode, setPrivateMode] = useState(false);
  const [serverStreaks, setServerStreaks] = useState<{
    current: number | null;
    longest: number | null;
    goal: number;
  }>({ current: null, longest: null, goal: 16 });
  const [localStreakCount, setLocalStreakCount] = useState(0);
  const [localTodayRounds, setLocalTodayRounds] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const bumpRefresh = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  // Hydrate theme & local fallback snapshots
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.classList.toggle("dark", saved === "dark");
        document.documentElement.classList.toggle("light", saved === "light");
        document.documentElement.setAttribute("data-theme", saved);
      }
      const savedPrivate = window.localStorage.getItem(PRIVATE_MODE_KEY);
      if (savedPrivate === "true") setPrivateMode(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    setLocalStreakCount(getLocalAllTimeStats().streaks.currentStreak);
    setLocalTodayRounds(getLocalTodayBucket().rounds);
  }, [refreshTick]);

  // Listen for Google/Email auth changes
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "USER_UPDATED"
      ) {
        setRefreshTick((n) => n + 1);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  // Realtime listener so inserts/deletes in another tab update totals immediately
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !authUser?.id) return;

    const channel = supabase
      .channel(`japa_changes:${authUser.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "japa_sessions",
          filter: `user_id=eq.${authUser.id}`,
        },
        () => {
          setRefreshTick((n) => n + 1);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [authUser?.id]);

  // Sync guest data & fetch profile
  useEffect(() => {
    let active = true;
    void (async () => {
      await syncGuestDataToSupabase();
      const supabase = getSupabaseBrowserClient();
      if (!supabase || !active) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;
      if (!user) {
        setAuthUser(null);
        setMyTodayRounds(null);
        setPublicHandle(null);
        setServerStreaks({ current: null, longest: null, goal: 16 });
        return;
      }

      void syncMyProfileTimezone();
      const [todayR, fullProfileRes] = await Promise.all([
        fetchMyTodayRounds(user.id),
        supabase
          .from("profiles")
          .select(
            "display_name, personal_devotional_mode, current_streak, longest_streak, daily_sankalpa_goal, public_handle, public_calendar_enabled"
          )
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      let profileData: Record<string, unknown> | null = fullProfileRes.data
        ? (fullProfileRes.data as Record<string, unknown>)
        : null;
      if (fullProfileRes.error) {
        const basicRes = await supabase
          .from("profiles")
          .select(
            "display_name, personal_devotional_mode, current_streak, longest_streak, daily_sankalpa_goal"
          )
          .eq("id", user.id)
          .maybeSingle();
        profileData = basicRes.data
          ? (basicRes.data as Record<string, unknown>)
          : null;
      }

      const resolvedName =
        (typeof profileData?.display_name === "string" &&
          profileData.display_name) ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : user.email?.split("@")[0] ?? "Devotee");

      if (!active) return;
      setAuthUser({
        id: user.id,
        email: user.email ?? null,
        displayName: resolvedName,
      });
      setMyDisplayName(resolvedName);
      if (todayR !== null) setMyTodayRounds(todayR);
      setPrivateMode(Boolean(profileData?.personal_devotional_mode));
      setPublicHandle(
        typeof profileData?.public_handle === "string"
          ? profileData.public_handle
          : null
      );
      setPublicCalendarEnabled(
        typeof profileData?.public_calendar_enabled === "boolean"
          ? profileData.public_calendar_enabled
          : true
      );
      setServerStreaks({
        current:
          typeof profileData?.current_streak === "number"
            ? profileData.current_streak
            : null,
        longest:
          typeof profileData?.longest_streak === "number"
            ? profileData.longest_streak
            : null,
        goal:
          typeof profileData?.daily_sankalpa_goal === "number" &&
          profileData.daily_sankalpa_goal > 0
            ? profileData.daily_sankalpa_goal
            : 16,
      });
    })();

    return () => {
      active = false;
    };
  }, [refreshTick]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      document.documentElement.classList.toggle("light", next === "light");
      document.documentElement.setAttribute("data-theme", next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const togglePublicCalendar = useCallback((enabled: boolean) => {
    setPublicCalendarEnabled(enabled);
    void updatePublicCalendarEnabled(enabled);
  }, []);

  return {
    theme,
    toggleTheme,
    authUser,
    myDisplayName,
    myTodayRounds,
    setMyTodayRounds,
    publicHandle,
    publicCalendarEnabled,
    togglePublicCalendar,
    privateMode,
    serverStreaks,
    localStreakCount,
    localTodayRounds,
    refreshTick,
    bumpRefresh,
  };
}
