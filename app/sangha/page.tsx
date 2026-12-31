"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  SanghaLeaderboard,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type SanghaGroupEntry,
} from "@/components/SanghaLeaderboard";
import { useGitaMalaSession } from "@/hooks/useGitaMalaSession";
import {
  fetchLeaderboard,
  fetchSanghaGroups,
  recordJapaSession,
} from "@/lib/sync-service";

export default function SanghaPage() {
  const session = useGitaMalaSession();
  const [boardEntries, setBoardEntries] = useState<LeaderboardEntry[]>([]);
  const [groupEntries, setGroupEntries] = useState<SanghaGroupEntry[]>([]);
  const [period, setPeriod] = useState<LeaderboardPeriod>("daily");

  useEffect(() => {
    let active = true;
    void (async () => {
      const [devs, groups] = await Promise.all([
        fetchLeaderboard(period),
        fetchSanghaGroups(period),
      ]);
      if (!active) return;
      if (devs) setBoardEntries(devs);
      if (groups) setGroupEntries(groups);
    })();
    return () => {
      active = false;
    };
  }, [period, session.refreshTick]);

  return (
    <AppShell session={session}>
      <SanghaLeaderboard
        entries={boardEntries}
        groupEntries={groupEntries}
        onPeriodChange={setPeriod}
        onManualLog={async (payload) => {
          const res = await recordJapaSession(payload);
          session.bumpRefresh();
          return res.remoteId;
        }}
        onLocalDataChanged={(todayRounds) => {
          session.setMyTodayRounds(todayRounds);
          session.bumpRefresh();
        }}
      />
    </AppShell>
  );
}
