"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gauge } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface ChantRoomPreset {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  settings: {
    beads_per_round?: number;
    playback_speed?: number;
    auto_pace_seconds?: number | null;
  };
}

const DEFAULT_PACE_PRESETS: ChantRoomPreset[] = [
  {
    id: "preset-mangala",
    name: "Maṅgala Ārati Pace",
    slug: "mangala-arati-global",
    description:
      "Quiet early-morning practice at a steady traditional pace.",
    settings: {
      beads_per_round: 108,
      playback_speed: 1.0,
      auto_pace_seconds: 5.5,
    },
  },
  {
    id: "preset-16",
    name: "16-Round Steady Saṅkalpa",
    slug: "16-round-sankalpa",
    description:
      "Focused cadence designed for completing a daily 16-round vow.",
    settings: {
      beads_per_round: 108,
      playback_speed: 1.05,
      auto_pace_seconds: 4.8,
    },
  },
  {
    id: "preset-slow",
    name: "Slow Beginner Pace (0.8×)",
    slug: "slow-beginner-pace",
    description:
      "Unrushed, attentive pronunciation pace ideal for learning or meditative rounds.",
    settings: {
      beads_per_round: 108,
      playback_speed: 0.8,
      auto_pace_seconds: 7.2,
    },
  },
];

export function LiveChantRooms() {
  const [rooms, setRooms] = useState<ChantRoomPreset[]>(DEFAULT_PACE_PRESETS);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    void (async () => {
      const { data, error } = await supabase
        .from("chant_rooms")
        .select("id, name, slug, description, settings")
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(6);

      if (!error && data && data.length > 0) {
        setRooms(data as ChantRoomPreset[]);
      }
    })();
  }, []);

  return (
    <section
      id="chant-rooms"
      aria-label="Practice Rooms and Guided Pace Presets"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            Guided Pace Presets
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-[0.03em] text-ink-primary sm:text-3xl">
            Practice Rooms
          </h2>
        </div>
        <Link
          href="/studio"
          className="text-xs font-medium text-temple-gold hover:underline"
        >
          Open solo studio →
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((room) => {
          const speed = room.settings?.playback_speed ?? 1.0;

          return (
            <div
              key={room.id}
              className="surface-plaque flex flex-col justify-between rounded-2xl border-temple-brass/50 p-5 transition-transform duration-hover ease-meditative hover:-translate-y-0.5 hover:border-temple-gold"
            >
              <div>
                <div className="flex items-center justify-end text-xs">
                  <span className="tabular-counter rounded-full border border-temple-divider bg-temple-walnut/50 px-2.5 py-0.5 text-ink-secondary">
                    {speed.toFixed(1)}× pace
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-medium text-ink-primary">
                  {room.name}
                </h3>
                {room.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    {room.description}
                  </p>
                )}
              </div>

              <div className="mt-5 flex justify-end border-t border-temple-divider/60 pt-3.5">
                <Link
                  href={`/studio?room=${encodeURIComponent(room.slug)}`}
                  className="btn-brass-ghost inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-temple-gold"
                >
                  Open Room
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
