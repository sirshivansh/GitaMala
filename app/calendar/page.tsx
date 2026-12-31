"use client";

import React, { useEffect, useState } from "react";
import { Plus, Share2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DayPreviewDrawer } from "@/components/DayPreviewDrawer";
import type { VerseProgressMap } from "@/components/GitaTrackerGrid";
import { SadhanaCalendar } from "@/components/SadhanaCalendar";
import { SelfEntryModal } from "@/components/SelfEntryModal";
import { useGitaMalaSession } from "@/hooks/useGitaMalaSession";
import { fetchGitaProgress, recordJapaSession } from "@/lib/sync-service";

export default function CalendarPage() {
  const session = useGitaMalaSession();
  const [gitaProgress, setGitaProgress] = useState<VerseProgressMap | undefined>();
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryDate, setEntryDate] = useState<string | undefined>(undefined);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareDate, setShareDate] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void (async () => {
      const gita = await fetchGitaProgress();
      if (active && gita) setGitaProgress(gita);
    })();
    return () => {
      active = false;
    };
  }, [session.refreshTick]);

  return (
    <AppShell
      session={session}
      gitaProgress={gitaProgress}
      externalShareOpen={shareOpen}
      externalShareDate={shareDate}
      onCloseExternalShare={() => setShareOpen(false)}
    >
      <div className="mx-auto flex w-full max-w-[460px] flex-wrap items-center justify-center gap-2 px-4 pt-6 sm:px-0">
        <button
          type="button"
          onClick={() => {
            setEntryDate(undefined);
            setEntryOpen(true);
          }}
          className="btn-pitambara inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Log Rounds / Naam
        </button>
        <button
          type="button"
          onClick={() => {
            setShareDate(undefined);
            setShareOpen(true);
          }}
          className="btn-brass-ghost inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-medium text-temple-gold"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share Day Card
        </button>
      </div>

      <SadhanaCalendar
        userId={session.authUser?.id ?? null}
        gitaProgress={gitaProgress}
        dailySankalpaGoal={session.serverStreaks.goal}
        privateMode={session.privateMode}
        publicCalendarEnabled={session.publicCalendarEnabled}
        onPublicCalendarToggle={session.togglePublicCalendar}
        serverCurrentStreak={session.serverStreaks.current}
        serverLongestStreak={session.serverStreaks.longest}
        selectedDateKey={selectedDayKey}
        onSelectDate={(dateKey) => setSelectedDayKey(dateKey)}
        revision={session.refreshTick}
      />

      <DayPreviewDrawer
        dateKey={selectedDayKey}
        onClose={() => setSelectedDayKey(null)}
        gitaProgress={gitaProgress}
        currentStreak={session.serverStreaks.current ?? session.localStreakCount}
        dailySankalpaGoal={session.serverStreaks.goal}
        isSignedIn={Boolean(session.authUser)}
        revision={session.refreshTick}
        onOpenShareCard={(dk) => {
          setSelectedDayKey(null);
          setShareDate(dk);
          setShareOpen(true);
        }}
        onOpenSelfEntry={(dk) => {
          setEntryDate(dk);
          setEntryOpen(true);
        }}
        onDataChanged={session.bumpRefresh}
      />

      <SelfEntryModal
        open={entryOpen}
        onClose={() => setEntryOpen(false)}
        initialDate={entryDate}
        onManualLog={async (payload) => {
          const res = await recordJapaSession(payload);
          session.bumpRefresh();
          return res.remoteId;
        }}
        onDataChanged={(todayRounds) => {
          session.setMyTodayRounds(todayRounds);
          session.bumpRefresh();
        }}
      />
    </AppShell>
  );
}
