"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { SadhanaCalendar } from "@/components/SadhanaCalendar";
import { fetchPublicMemberCalendar } from "@/lib/sync-service";

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface MemberCalendarModalProps {
  member: {
    displayName: string;
    publicHandle: string;
    currentStreak: number;
  } | null;
  onClose: () => void;
}

export function MemberCalendarModal({
  member,
  onClose,
}: MemberCalendarModalProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [cells, setCells] = useState<
    Record<string, { rounds: number; naamCount: number }>
  >({});
  const [streaks, setStreaks] = useState({ current: 0, longest: 0, goal: 16 });
  const [emptyNotice, setEmptyNotice] = useState(false);

  useEffect(() => {
    if (!member) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    setLoading(true);
    setEmptyNotice(false);
    const now = new Date();
    void (async () => {
      const data = await fetchPublicMemberCalendar(
        member.publicHandle,
        now.getFullYear(),
        now.getMonth() + 1
      );
      if (!data) {
        setCells({});
        setEmptyNotice(true);
      } else {
        const map: Record<string, { rounds: number; naamCount: number }> = {};
        for (const d of data.days) {
          map[d.day_date] = { rounds: d.rounds, naamCount: d.naam_count };
        }
        setCells(map);
        setStreaks({
          current: data.current_streak,
          longest: data.longest_streak,
          goal: data.daily_sankalpa_goal || 16,
        });
      }
      setLoading(false);
    })();

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [member, onClose]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {member && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="member-cal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={onClose}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.24, ease: MEDITATIVE_EASE }}
              className="surface-plaque pb-safe relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-y-contain rounded-t-3xl border-temple-brass/70 p-5 sm:rounded-2xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-temple-gold">
                    Public Sangha Calendar
                  </p>
                  <h3
                    id="member-cal-title"
                    className="mt-0.5 font-display text-xl font-semibold text-ink-primary"
                  >
                    {member.displayName}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close member calendar"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4">
                {loading ? (
                  <p className="py-10 text-center text-xs text-ink-muted">
                    Loading calendar…
                  </p>
                ) : emptyNotice ? (
                  <p className="rounded-xl border border-temple-divider bg-temple-walnut/40 p-6 text-center text-xs text-ink-secondary">
                    No public entries available for this devotee this month.
                  </p>
                ) : (
                  <>
                    <SadhanaCalendar
                      readOnlyCells={cells}
                      dailySankalpaGoal={streaks.goal}
                      serverCurrentStreak={streaks.current || member.currentStreak}
                      serverLongestStreak={streaks.longest}
                      onSelectDate={(dateKey) => {
                        if (cells[dateKey]) {
                          onClose();
                          router.push(
                            `/share/${encodeURIComponent(member.publicHandle)}/${dateKey}`
                          );
                        }
                      }}
                    />
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
                      <ExternalLink className="h-3 w-3 text-temple-gold" aria-hidden="true" />
                      Tap any active day to view its public share page.
                    </p>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
