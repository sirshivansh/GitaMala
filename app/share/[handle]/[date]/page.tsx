import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft, Flame, Sparkles, Trophy } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import {
  formatChantingDuration,
  formatReadableDate,
  parseLocalDateKey,
} from "@/lib/daily-summary";

export const dynamic = "force-dynamic";

interface SharePageProps {
  params: Promise<{ handle: string; date: string }>;
}

interface PublicDayRow {
  display_name: string;
  public_handle: string;
  day_date: string;
  rounds: number;
  naam_count: number;
  duration_seconds: number;
  current_streak: number;
  longest_streak: number;
  daily_sankalpa_goal: number;
  public_notes: string[] | null;
}

async function fetchPublicDaySnapshot(
  handle: string,
  date: string
): Promise<PublicDayRow | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("get_public_day_share", {
    p_handle: handle,
    p_date: date,
  });

  if (error || !Array.isArray(data) || data.length === 0) return null;
  const row = data[0] as Record<string, unknown>;
  return {
    display_name: String(row.display_name ?? "Devotee"),
    public_handle: String(row.public_handle ?? handle),
    day_date: String(row.day_date ?? date),
    rounds: Number(row.rounds ?? 0),
    naam_count: Number(row.naam_count ?? 0),
    duration_seconds: Number(row.duration_seconds ?? 0),
    current_streak: Number(row.current_streak ?? 0),
    longest_streak: Number(row.longest_streak ?? 0),
    daily_sankalpa_goal: Number(row.daily_sankalpa_goal ?? 16),
    public_notes: Array.isArray(row.public_notes)
      ? (row.public_notes as string[])
      : [],
  };
}

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { handle, date } = await params;
  const snapshot = await fetchPublicDaySnapshot(handle, date);
  if (!snapshot) {
    return {
      title: "Shared Sādhana Day",
      description: `A shared devotional day on ${APP_CONFIG.name}.`,
    };
  }
  return {
    title: `${snapshot.display_name} · ${snapshot.rounds} rounds on ${date}`,
    description: `${snapshot.display_name} chanted ${snapshot.rounds} rounds (${snapshot.naam_count} naam japa) on ${date}.`,
  };
}

export default async function PublicDaySharePage({ params }: SharePageProps) {
  const { handle, date } = await params;
  const snapshot = await fetchPublicDaySnapshot(handle, date);
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? formatReadableDate(parseLocalDateKey(date))
    : date;

  return (
    <main className="pt-safe pb-safe flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <Link
          href="/"
          className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-temple-gold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Visit {APP_CONFIG.name}
        </Link>

        {!snapshot ? (
          <div className="surface-plaque rounded-3xl border-temple-brass/60 p-8 text-center">
            <p className="font-display text-xl font-semibold text-ink-primary">
              This day is private or unavailable
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              The devotee may have enabled Personal Devotional Mode, turned off
              public day links, or not recorded any activity on {formattedDate}.
            </p>
            <Link
              href="/studio"
              className="btn-pitambara mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 text-xs font-semibold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Begin Your Own Japa
            </Link>
          </div>
        ) : (
          <article className="surface-plaque relative overflow-hidden rounded-3xl border-temple-brass/70 p-6 text-center sm:p-8">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-temple-gold/80 to-transparent"
              aria-hidden="true"
            />

            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-temple-gold">
              {formattedDate}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-ink-primary">
              Daily Sādhana
            </h1>
            <p className="mt-1 font-editorial text-lg italic text-ink-secondary">
              Offered by {snapshot.display_name}
            </p>

            <div className="divider-brass my-6" aria-hidden="true" />

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-temple-brass/50 bg-temple-walnut/50 p-4">
                <span className="block text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                  Rounds Chanted
                </span>
                <span className="tabular-counter mt-1 block font-display text-5xl font-semibold text-temple-gold">
                  {snapshot.rounds}
                </span>
                {snapshot.duration_seconds >= 60 && (
                  <span className="mt-1 block text-[11px] text-ink-muted">
                    {formatChantingDuration(snapshot.duration_seconds)}
                  </span>
                )}
              </div>

              <div className="rounded-2xl border border-temple-divider bg-temple-walnut/50 p-4">
                <span className="block text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                  Naam Japa
                </span>
                <span className="tabular-counter mt-1 block font-display text-4xl font-semibold text-ink-primary sm:text-5xl">
                  {new Intl.NumberFormat("en-US").format(snapshot.naam_count)}
                </span>
                <span className="mt-1 block text-[11px] text-ink-muted">
                  on Tulsi beads
                </span>
              </div>
            </div>

            {(snapshot.current_streak > 0 || snapshot.longest_streak > 0) && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
                {snapshot.current_streak > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 rounded-full border border-temple-vermilion/50 bg-temple-vermilion/15 px-3 py-1 font-medium text-ink-primary">
                    <Flame className="h-3.5 w-3.5 text-temple-vermilion" aria-hidden="true" />
                    {snapshot.current_streak}d streak
                  </span>
                )}
                {snapshot.longest_streak > 0 && (
                  <span className="tabular-counter inline-flex items-center gap-1.5 rounded-full border border-temple-gold/50 bg-temple-gold/10 px-3 py-1 font-medium text-temple-gold">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    {snapshot.longest_streak}d best
                  </span>
                )}
              </div>
            )}

            {snapshot.public_notes && snapshot.public_notes.length > 0 && (
              <div className="mt-6 space-y-2 rounded-2xl border border-temple-divider/70 bg-temple-walnut/40 p-4">
                {snapshot.public_notes.map((n, i) => (
                  <p
                    key={i}
                    className="font-editorial text-lg italic leading-relaxed text-ink-primary"
                  >
                    “{n}”
                  </p>
                ))}
              </div>
            )}

            <div className="divider-brass my-6" aria-hidden="true" />
            <p className="font-sanskrit text-sm text-temple-gold/85">
              हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥
            </p>
            <Link
              href="/studio"
              className="btn-pitambara mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs font-semibold"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Chant on {APP_CONFIG.name}
            </Link>
          </article>
        )}
      </div>
    </main>
  );
}
