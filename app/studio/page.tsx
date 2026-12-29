"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, HandHeart, Users } from "lucide-react";
import {
  TulsiMalaStudio,
  type CompletedRoundPayload,
} from "@/components/TulsiMalaStudio";
import { DailySummaryModal } from "@/components/DailySummaryModal";
import { useChantRoomPresence } from "@/hooks/useChantRoomPresence";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  fetchMyTodayRounds,
  recordJapaSession,
  updatePrivateMode,
} from "@/lib/sync-service";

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
  const searchParams = useSearchParams();
  const roomSlug = searchParams.get("room");
  const [todayRounds, setTodayRounds] = useState(0);
  const [displayName, setDisplayName] = useState("Devotee");
  const [currentRound, setCurrentRound] = useState(1);
  const [privateMode, setPrivateMode] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [cardTheme, setCardTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PRIVATE_MODE_KEY);
      if (saved === "true") setPrivateMode(true);
      const savedTheme = window.localStorage.getItem("gitamala:theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setCardTheme(savedTheme);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [rounds, profileRes] = await Promise.all([
        fetchMyTodayRounds(user.id),
        supabase
          .from("profiles")
          .select("display_name, personal_devotional_mode")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      if (rounds !== null) {
        setTodayRounds(rounds);
        setCurrentRound(rounds + 1);
      }
      if (profileRes.data?.display_name) {
        setDisplayName(profileRes.data.display_name);
      }
      if (typeof profileRes.data?.personal_devotional_mode === "boolean") {
        setPrivateMode(profileRes.data.personal_devotional_mode);
      }
    })();
  }, []);

  const presence = useChantRoomPresence({
    roomSlug,
    displayName,
    currentRound,
  });

  const handleRoundComplete = async (payload: CompletedRoundPayload) => {
    setTodayRounds((r) => r + payload.rounds_chanted);
    setCurrentRound((r) => r + payload.rounds_chanted);
    await recordJapaSession(payload);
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
    <main className="pt-safe pb-safe min-h-[100dvh] py-4">
      <div className="mx-auto mb-2 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-temple-gold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Sanctuary
        </Link>

        {/* Render presence bar only when genuinely connected to real Realtime presence */}
        {roomSlug && presence.isConnected && presence.devoteeCount > 0 && (
          <div className="surface-plaque flex flex-wrap items-center gap-3 rounded-xl border-temple-brass/60 px-3.5 py-2 text-xs">
            <span className="tabular-counter inline-flex items-center gap-1.5 text-temple-emerald">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {presence.devoteeCount} chanting
            </span>
            {presence.uniqueCountries.length > 0 && (
              <span>
                {presence.uniqueCountries.map((c) => flagEmoji(c)).join(" ")}
              </span>
            )}
            <button
              type="button"
              onClick={presence.offerPranam}
              className="btn-brass-ghost inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-temple-gold"
            >
              <HandHeart className="h-3.5 w-3.5" aria-hidden="true" />
              Offer Praṇām{" "}
              {presence.pranamPulseCount > 0
                ? `(${presence.pranamPulseCount})`
                : ""}
            </button>
            {presence.lastPranamFrom && (
              <span className="text-[11px] text-temple-gold">
                {presence.lastPranamFrom}
              </span>
            )}
          </div>
        )}
      </div>

      <TulsiMalaStudio
        dailySankalpaGoal={16}
        initialTodayRounds={todayRounds}
        roomName={formattedRoomTitle}
        privateMode={privateMode}
        onPrivateModeChange={handlePrivateModeChange}
        onOpenShareCard={() => setShareOpen(true)}
        onRoundComplete={handleRoundComplete}
      />

      <DailySummaryModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        serverTodayRounds={todayRounds}
        extraSessionRounds={todayRounds}
        defaultTheme={cardTheme}
        defaultName={displayName}
      />
    </main>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-ink-muted">
          Preparing Tulsi Mala Studio…
        </div>
      }
    >
      <StudioInner />
    </Suspense>
  );
}
