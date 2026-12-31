"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, HandHeart, User, Users } from "lucide-react";
import {
  TulsiMalaStudio,
  type CompletedRoundPayload,
} from "@/components/TulsiMalaStudio";
import { AuthModal, type AuthUserInfo } from "@/components/AuthModal";
import { DailySummaryModal } from "@/components/DailySummaryModal";
import { SelfEntryModal } from "@/components/SelfEntryModal";
import { useChantRoomPresence } from "@/hooks/useChantRoomPresence";
import {
  attachRemoteIdToLocalEntry,
  getLocalDateKey,
  getLocalTodayBucket,
} from "@/lib/daily-summary";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  fetchMyTodayRounds,
  recordJapaSession,
  syncGuestDataToSupabase,
  updatePrivateMode,
} from "@/lib/sync-service";
import { useRouter, useSearchParams } from "next/navigation";

const PRIVATE_MODE_KEY = "gitamala:private-mode";

function flagEmoji(code: string): string {
  if (code.length !== 2) return "";
  const u = code.toUpperCase();
  return String.fromCodePoint(
    127397 + u.charCodeAt(0),
    127397 + u.charCodeAt(1)
  );
}

function StudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roomSlug = searchParams.get("room");
  const [todayRounds, setTodayRounds] = useState(0);
  const [displayName, setDisplayName] = useState("Devotee");
  const [currentRound, setCurrentRound] = useState(1);
  const [privateMode, setPrivateMode] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [selfEntryOpen, setSelfEntryOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [cardTheme, setCardTheme] = useState<"dark" | "light">("dark");
  const [refreshTick, setRefreshTick] = useState(0);

  // Hydrate persistent local totals & preferences immediately
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PRIVATE_MODE_KEY);
      if (saved === "true") setPrivateMode(true);
      const savedTheme = window.localStorage.getItem("gitamala:theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setCardTheme(savedTheme);
      }
      const localToday = getLocalTodayBucket();
      if (localToday.rounds > 0) {
        setTodayRounds(localToday.rounds);
        setCurrentRound(localToday.rounds + 1);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setRefreshTick((n) => n + 1);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    void (async () => {
      await syncGuestDataToSupabase();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setAuthUser(null);
        return;
      }

      const [rounds, profileRes] = await Promise.all([
        fetchMyTodayRounds(user.id),
        supabase
          .from("profiles")
          .select("display_name, personal_devotional_mode")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      const localToday = getLocalTodayBucket();
      const mergedRounds = Math.max(localToday.rounds, rounds ?? 0);
      setTodayRounds(mergedRounds);
      setCurrentRound(mergedRounds + 1);

      const resolvedName =
        profileRes.data?.display_name ||
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : user.email?.split("@")[0] ?? "Devotee");

      setDisplayName(resolvedName);
      setAuthUser({
        id: user.id,
        email: user.email ?? null,
        displayName: resolvedName,
      });

      if (typeof profileRes.data?.personal_devotional_mode === "boolean") {
        setPrivateMode(profileRes.data.personal_devotional_mode);
      }
    })();
  }, [refreshTick]);

  const presence = useChantRoomPresence({
    roomSlug,
    displayName,
    currentRound,
  });

  const handleRoundComplete = async (
    payload: CompletedRoundPayload,
    localEntryId?: string
  ) => {
    setTodayRounds((r) => r + payload.rounds_chanted);
    setCurrentRound((r) => r + payload.rounds_chanted);
    const res = await recordJapaSession(payload);
    if (res.remoteId && localEntryId) {
      attachRemoteIdToLocalEntry(getLocalDateKey(), localEntryId, res.remoteId);
    }
  };

  const handlePrivateModeChange = async (next: boolean) => {
    setPrivateMode(next);
    try {
      window.localStorage.setItem(PRIVATE_MODE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    await updatePrivateMode(next);
  };

  const formattedRoomTitle = roomSlug
    ? roomSlug
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : undefined;

  return (
    <main className="pt-safe pb-safe min-h-[100dvh] py-2 sm:py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:mb-1 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-temple-gold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>

        <div className="flex items-center gap-2">
          {/* Render presence bar only when genuinely connected to real Realtime presence */}
          {roomSlug && presence.isConnected && presence.devoteeCount > 0 && (
            <div className="surface-plaque flex items-center gap-2 rounded-xl border-temple-brass/60 px-2.5 py-1.5 text-[11px] sm:gap-3 sm:px-3.5 sm:text-xs">
              <span className="tabular-counter inline-flex items-center gap-1 text-temple-emerald">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {presence.devoteeCount}
              </span>
              {presence.uniqueCountries.length > 0 && (
                <span className="hidden sm:inline">
                  {presence.uniqueCountries.map((c) => flagEmoji(c)).join(" ")}
                </span>
              )}
              <button
                type="button"
                onClick={presence.offerPranam}
                className="btn-brass-ghost inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-temple-gold"
              >
                <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
                Praṇām{" "}
                {presence.pranamPulseCount > 0
                  ? `(${presence.pranamPulseCount})`
                  : ""}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            aria-label={authUser ? `Account: ${authUser.displayName}` : "Sign in"}
            title={authUser ? `Signed in as ${authUser.displayName}` : "Sign in with Google or Email"}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 text-ink-primary hover:border-temple-gold"
          >
            {authUser ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-temple-gold/20 font-display text-[11px] font-semibold text-temple-gold">
                {authUser.displayName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User className="h-4 w-4 text-temple-gold" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {presence.lastPranamFrom && (
        <p className="px-4 text-center text-[11px] text-temple-gold">
          {presence.lastPranamFrom}
        </p>
      )}

      <TulsiMalaStudio
        dailySankalpaGoal={16}
        initialTodayRounds={todayRounds}
        roomName={formattedRoomTitle}
        privateMode={privateMode}
        onPrivateModeChange={handlePrivateModeChange}
        onOpenShareCard={() => setShareOpen(true)}
        onOpenSelfEntry={() => setSelfEntryOpen(true)}
        onRoundComplete={handleRoundComplete}
        onStopSession={() => router.push("/")}
      />

      <SelfEntryModal
        open={selfEntryOpen}
        onClose={() => setSelfEntryOpen(false)}
        onManualLog={async (payload) => {
          const res = await recordJapaSession(payload);
          return res.remoteId;
        }}
        onDataChanged={(rounds) => {
          setTodayRounds(rounds);
          setCurrentRound(rounds + 1);
        }}
      />

      <DailySummaryModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        serverTodayRounds={todayRounds}
        extraSessionRounds={todayRounds}
        defaultTheme={cardTheme}
        defaultName={displayName}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={authUser}
        onAuthChanged={() => setRefreshTick((n) => n + 1)}
      />
    </main>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center text-sm text-ink-muted">
          Preparing Tulsi Mala Studio…
        </div>
      }
    >
      <StudioInner />
    </Suspense>
  );
}
