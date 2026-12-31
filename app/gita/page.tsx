"use client";

import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  GitaTrackerGrid,
  type VerseProgressMap,
} from "@/components/GitaTrackerGrid";
import { useGitaMalaSession } from "@/hooks/useGitaMalaSession";
import {
  bulkUpsertGitaVerses,
  fetchGitaProgress,
  upsertGitaVerse,
} from "@/lib/sync-service";

export default function GitaPage() {
  const session = useGitaMalaSession();
  const [gitaProgress, setGitaProgress] = useState<VerseProgressMap | undefined>();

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
    <AppShell session={session} gitaProgress={gitaProgress}>
      <GitaTrackerGrid
        initialProgress={gitaProgress}
        onVerseUpdate={(entry) => {
          setGitaProgress((prev) =>
            prev ? { ...prev, [entry.verse_id]: entry } : prev
          );
          void upsertGitaVerse(entry);
        }}
        onBulkChapterUpdate={(entries) => {
          setGitaProgress((prev) => {
            if (!prev) return prev;
            const next = { ...prev };
            for (const entry of entries) next[entry.verse_id] = entry;
            return next;
          });
          void bulkUpsertGitaVerses(entries);
        }}
      />
    </AppShell>
  );
}
