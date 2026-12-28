"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export interface RoomParticipant {
  presenceKey: string;
  displayName: string;
  countryCode: string | null;
  currentRound: number;
  joinedAt: string;
}

export interface UseChantRoomPresenceOptions {
  roomSlug: string | null;
  displayName?: string;
  countryCode?: string | null;
  currentRound?: number;
}

export interface ChantRoomPresenceState {
  isConnected: boolean;
  participants: RoomParticipant[];
  devoteeCount: number;
  uniqueCountries: string[];
  pranamPulseCount: number;
  lastPranamFrom: string | null;
  offerPranam: () => void;
}

export function useChantRoomPresence({
  roomSlug,
  displayName = "Devotee",
  countryCode = null,
  currentRound = 1,
}: UseChantRoomPresenceOptions): ChantRoomPresenceState {
  const [isConnected, setIsConnected] = useState(false);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [pranamPulseCount, setPranamPulseCount] = useState(0);
  const [lastPranamFrom, setLastPranamFrom] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const currentRoundRef = useRef<number>(currentRound);
  const presenceKeyRef = useRef<string>("");
  const joinedAtRef = useRef<string>("");

  useEffect(() => {
    currentRoundRef.current = currentRound;
  }, [currentRound]);

  useEffect(() => {
    if (!presenceKeyRef.current) {
      presenceKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `client-${Date.now().toString(36)}`;
    }
    if (!joinedAtRef.current) {
      joinedAtRef.current = new Date().toISOString();
    }

    if (!roomSlug) {
      setParticipants([]);
      setIsConnected(false);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setParticipants([]);
      setIsConnected(false);
      return;
    }

    const channel = supabase.channel(`chant_room:${roomSlug}`, {
      config: { presence: { key: presenceKeyRef.current } },
    });
    channelRef.current = channel;

    const syncState = () => {
      const state = channel.presenceState<RoomParticipant>();
      const list: RoomParticipant[] = [];
      for (const key of Object.keys(state)) {
        const latest = state[key]?.[0];
        if (latest) list.push(latest);
      }
      setParticipants(list);
    };

    channel
      .on("presence", { event: "sync" }, syncState)
      .on("broadcast", { event: "pranam" }, (msg) => {
        const sender =
          (msg.payload as { from?: string } | undefined)?.from ??
          "A fellow devotee";
        setPranamPulseCount((n) => n + 1);
        setLastPranamFrom(sender);
        setTimeout(() => {
          setLastPranamFrom((cur) => (cur === sender ? null : cur));
        }, 3800);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          setIsConnected(true);
          await channel.track({
            presenceKey: presenceKeyRef.current,
            displayName,
            countryCode,
            currentRound: currentRoundRef.current,
            joinedAt: joinedAtRef.current,
          });
        } else {
          setIsConnected(false);
        }
      });

    return () => {
      channelRef.current = null;
      setIsConnected(false);
      setParticipants([]);
      void supabase.removeChannel(channel);
    };
  }, [roomSlug, displayName, countryCode]);

  // Update tracked round gently when the devotee completes a Sumeru bead
  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !isConnected || !roomSlug || !presenceKeyRef.current) return;
    void channel.track({
      presenceKey: presenceKeyRef.current,
      displayName,
      countryCode,
      currentRound,
      joinedAt: joinedAtRef.current,
    });
  }, [currentRound, isConnected, roomSlug, displayName, countryCode]);

  const offerPranam = useCallback(() => {
    const channel = channelRef.current;
    if (!channel || !isConnected) return;

    setPranamPulseCount((n) => n + 1);
    setLastPranamFrom("You offered a silent praṇām");
    setTimeout(() => {
      setLastPranamFrom((cur) =>
        cur === "You offered a silent praṇām" ? null : cur
      );
    }, 3200);

    void channel.send({
      type: "broadcast",
      event: "pranam",
      payload: { from: displayName },
    });
  }, [displayName, isConnected]);

  const uniqueCountries = Array.from(
    new Set(
      participants
        .map((p) => p.countryCode)
        .filter((c): c is string => Boolean(c))
    )
  );

  return {
    isConnected,
    participants,
    devoteeCount: participants.length,
    uniqueCountries,
    pranamPulseCount,
    lastPranamFrom,
    offerPranam,
  };
}
