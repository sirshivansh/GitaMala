"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertCircle,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  Keyboard,
  Link2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  Undo2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import {
  ROUND_COMPLETE_HAPTIC_PATTERN,
  applyPitchPreservedRate,
  playTempleBell,
  playWoodBeadTick,
  triggerHaptic,
  triggerRoundCompleteFeedback,
  unlockAudioContext,
} from "@/lib/audio-engine";
import { recordLocalDailyRound } from "@/lib/daily-summary";

// ============================================================
// Types & Constants
// ============================================================

export type MantraScriptMode = "both" | "devanagari" | "iast";
export type AudioSourceKey = "prabhupada" | "kirtan" | "custom" | "silent";

export interface CompletedRoundPayload {
  mode: "live_mala";
  rounds_chanted: 1;
  beads_per_round: number;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  integrity_flag: boolean;
  integrity_reason: string | null;
  used_auto_pace: boolean;
  playback_speed: number;
}

export interface TulsiMalaStudioProps {
  /** Optional persistence callback (receives localEntryId for linking synced remoteId) */
  onRoundComplete?: (
    payload: CompletedRoundPayload,
    localEntryId?: string
  ) => void | Promise<void>;
  /** Initial daily sankalpa target for the compact progress pill */
  dailySankalpaGoal?: number;
  /** Rounds already logged today before this studio session */
  initialTodayRounds?: number;
  /** Optional room label when rendered inside a practice pace room */
  roomName?: string;
  /** Optional Personal Devotional Mode state synced from profile */
  privateMode?: boolean;
  onPrivateModeChange?: (isPrivate: boolean) => void | Promise<void>;
  /** Optional callback to open the daily summary share card modal */
  onOpenShareCard?: () => void;
  /** Optional callback to open manual Rounds / Naam Japa self-entry modal */
  onOpenSelfEntry?: () => void;
  /** Optional callback fired when user confirms Stop Session */
  onStopSession?: () => void;
}

interface PersistedPreferences {
  beadsPerRound: number;
  playbackSpeed: number;
  autoPaceSeconds: number;
  scriptMode: MantraScriptMode;
  bellEnabled: boolean;
  hapticsEnabled: boolean;
  beadClickSound: boolean;
  keyboardEnabled: boolean;
  customAudioUrl: string;
  audioSource: AudioSourceKey;
  guidedVolume: number;
  ambientVolume: number;
  completedBeads: number;
  sessionRounds: number;
}

const STORAGE_KEY = "gitamala:tulsi-mala-studio:v1";
const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// Strict 16-word Hare Kṛṣṇa Mahā-mantra (Devanagari + IAST)
const MAHA_MANTRA_LINES: ReadonlyArray<{
  lineIndex: number;
  words: ReadonlyArray<{ index: number; devanagari: string; iast: string }>;
  danda: string;
}> = [
  {
    lineIndex: 0,
    words: [
      { index: 0, devanagari: "हरे", iast: "Hare" },
      { index: 1, devanagari: "कृष्ण", iast: "Kṛṣṇa" },
      { index: 2, devanagari: "हरे", iast: "Hare" },
      { index: 3, devanagari: "कृष्ण", iast: "Kṛṣṇa" },
      { index: 4, devanagari: "कृष्ण", iast: "Kṛṣṇa" },
      { index: 5, devanagari: "कृष्ण", iast: "Kṛṣṇa" },
      { index: 6, devanagari: "हरे", iast: "Hare" },
      { index: 7, devanagari: "हरे", iast: "Hare" },
    ],
    danda: "।",
  },
  {
    lineIndex: 1,
    words: [
      { index: 8, devanagari: "हरे", iast: "Hare" },
      { index: 9, devanagari: "राम", iast: "Rāma" },
      { index: 10, devanagari: "हरे", iast: "Hare" },
      { index: 11, devanagari: "राम", iast: "Rāma" },
      { index: 12, devanagari: "राम", iast: "Rāma" },
      { index: 13, devanagari: "राम", iast: "Rāma" },
      { index: 14, devanagari: "हरे", iast: "Hare" },
      { index: 15, devanagari: "हरे", iast: "Hare" },
    ],
    danda: "॥",
  },
];

// SVG Geometry
const SVG_SIZE = 420;
const SVG_CENTER = SVG_SIZE / 2;
const RING_RADIUS = 166;
const SUMERU_GAP_DEG = 15; // Clear breathing room for cylindrical head bead
const MEDALLION_RADIUS = 88; // Leaves calm vertical margin below silk tassel tip

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${hrs}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

function computeBeadCoordinates(count: number) {
  const safeCount = clamp(
    Math.round(count),
    APP_CONFIG.minBeadsPerRound,
    APP_CONFIG.maxBeadsPerRound
  );
  const startAngleDeg = -90 + SUMERU_GAP_DEG / 2;
  const endAngleDeg = 270 - SUMERU_GAP_DEG / 2;

  const arcLength = ((360 - SUMERU_GAP_DEG) / 360) * 2 * Math.PI * RING_RADIUS;
  const stepSpacing = arcLength / Math.max(1, safeCount);
  const beadRadius = clamp(stepSpacing * 0.43, 2.05, 8.2);

  const beads = Array.from({ length: safeCount }, (_, idx) => {
    const t = safeCount === 1 ? 0.5 : idx / (safeCount - 1);
    const angleDeg = startAngleDeg + t * (endAngleDeg - startAngleDeg);
    const angleRad = (angleDeg * Math.PI) / 180;
    return {
      beadNumber: idx + 1,
      x: SVG_CENTER + RING_RADIUS * Math.cos(angleRad),
      y: SVG_CENTER + RING_RADIUS * Math.sin(angleRad),
      angleDeg,
    };
  });

  return { beads, beadRadius };
}

function getDefaultPreferences(): PersistedPreferences {
  const hasPrabhupada = Boolean(APP_CONFIG.audioTracks.prabhupadaJapa);
  const hasKirtan = Boolean(APP_CONFIG.audioTracks.kirtanLoop);

  return {
    beadsPerRound: APP_CONFIG.defaultBeadsPerRound,
    playbackSpeed: 1.0,
    autoPaceSeconds: 5.5,
    scriptMode: "both",
    bellEnabled: true,
    hapticsEnabled: true,
    beadClickSound: false,
    keyboardEnabled: true,
    customAudioUrl: "",
    audioSource: hasPrabhupada ? "prabhupada" : hasKirtan ? "kirtan" : "silent",
    guidedVolume: 0.85,
    ambientVolume: 0.35,
    completedBeads: 0,
    sessionRounds: 0,
  };
}

// ============================================================
// Component
// ============================================================

export function TulsiMalaStudio({
  onRoundComplete,
  dailySankalpaGoal = 16,
  initialTodayRounds = 0,
  roomName,
  privateMode = false,
  onPrivateModeChange,
  onOpenShareCard,
  onOpenSelfEntry,
  onStopSession,
}: TulsiMalaStudioProps) {
  // Hydration flag so localStorage never causes SSR mismatch
  const [hydrated, setHydrated] = useState(false);

  // Core Mala State
  const [beadsPerRound, setBeadsPerRound] = useState<number>(
    APP_CONFIG.defaultBeadsPerRound
  );
  const [customBeadInput, setCustomBeadInput] = useState<string>(
    String(APP_CONFIG.defaultBeadsPerRound)
  );
  const [completedBeads, setCompletedBeads] = useState<number>(0);
  const [sessionRounds, setSessionRounds] = useState<number>(0);

  // Pacing & Timing State
  const [isAutoPaceRunning, setIsAutoPaceRunning] = useState<boolean>(false);
  const [autoPaceSeconds, setAutoPaceSeconds] = useState<number>(5.5);
  const [beadIntervalProgress, setBeadIntervalProgress] = useState<number>(0);
  const [activeWordIndex, setActiveWordIndex] = useState<number | null>(null);
  const [roundElapsedSeconds, setRoundElapsedSeconds] = useState<number>(0);
  const [sessionElapsedSeconds, setSessionElapsedSeconds] = useState<number>(0);

  // Feedback & Visual States
  const [bloomKey, setBloomKey] = useState<number>(0);
  const [showBloom, setShowBloom] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [paceNotice, setPaceNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [stopModalOpen, setStopModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [scriptMode, setScriptMode] = useState<MantraScriptMode>("both");
  const [bellEnabled, setBellEnabled] = useState<boolean>(true);
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [beadClickSound, setBeadClickSound] = useState<boolean>(false);
  const [keyboardEnabled, setKeyboardEnabled] = useState<boolean>(true);

  // Audio Deck State
  const [audioSource, setAudioSource] = useState<AudioSourceKey>("silent");
  const [customAudioUrl, setCustomAudioUrl] = useState<string>("");
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [guidedVolume, setGuidedVolume] = useState<number>(0.85);
  const [ambientVolume, setAmbientVolume] = useState<number>(0.35);
  const [isAmbientMuted, setIsAmbientMuted] = useState<boolean>(false);

  // Refs for stable timing & media control
  const guidedAudioRef = useRef<HTMLAudioElement | null>(null);
  const ambientAudioRef = useRef<HTMLAudioElement | null>(null);
  const sessionStartedAtRef = useRef<number>(0);
  const roundStartedAtRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const autoBeadStartRef = useRef<number>(0);
  const manualSweepRafRef = useRef<number | null>(null);
  const bloomTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetConfirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Resolved active guided audio URL
  const resolvedGuidedUrl = useMemo(() => {
    switch (audioSource) {
      case "prabhupada":
        return APP_CONFIG.audioTracks.prabhupadaJapa || "";
      case "kirtan":
        return APP_CONFIG.audioTracks.kirtanLoop || "";
      case "custom":
        return customAudioUrl.trim();
      case "silent":
      default:
        return "";
    }
  }, [audioSource, customAudioUrl]);

  const ambientUrl = APP_CONFIG.audioTracks.tanpuraDrone || "";

  // Precomputed bead geometry
  const { beads, beadRadius } = useMemo(
    () => computeBeadCoordinates(beadsPerRound),
    [beadsPerRound]
  );

  // Effective rounds & estimated round duration (avoid double-counting initialTodayRounds + sessionRounds)
  const todayTotalRounds = Math.max(initialTodayRounds, sessionRounds);
  const sankalpaProgressPct = clamp(
    Math.round((todayTotalRounds / Math.max(1, dailySankalpaGoal)) * 100),
    0,
    100
  );
  const effectiveMinutesPerRound = (beadsPerRound * autoPaceSeconds) / 60;
  const scaledMinRoundSeconds = Math.max(
    15,
    Math.round((beadsPerRound / 108) * APP_CONFIG.minPaceSecondsPerRound)
  );
  const progressArcCircumference = 2 * Math.PI * (MEDALLION_RADIUS + 7);
  const roundArcRatio = beadsPerRound > 0 ? completedBeads / beadsPerRound : 0;

  // ============================================================
  // Hydrate & Persist Preferences (SSR-Safe)
  // ============================================================
  useEffect(() => {
    const defaults = getDefaultPreferences();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
        const safeBeads = clamp(
          typeof parsed.beadsPerRound === "number"
            ? parsed.beadsPerRound
            : defaults.beadsPerRound,
          APP_CONFIG.minBeadsPerRound,
          APP_CONFIG.maxBeadsPerRound
        );
        setBeadsPerRound(safeBeads);
        setCustomBeadInput(String(safeBeads));
        setPlaybackSpeed(
          typeof parsed.playbackSpeed === "number"
            ? clamp(parsed.playbackSpeed, 0.6, 1.5)
            : defaults.playbackSpeed
        );
        setAutoPaceSeconds(
          typeof parsed.autoPaceSeconds === "number"
            ? clamp(parsed.autoPaceSeconds, 2.5, 12)
            : defaults.autoPaceSeconds
        );
        if (
          parsed.scriptMode === "both" ||
          parsed.scriptMode === "devanagari" ||
          parsed.scriptMode === "iast"
        ) {
          setScriptMode(parsed.scriptMode);
        }
        if (typeof parsed.bellEnabled === "boolean")
          setBellEnabled(parsed.bellEnabled);
        if (typeof parsed.hapticsEnabled === "boolean")
          setHapticsEnabled(parsed.hapticsEnabled);
        if (typeof parsed.beadClickSound === "boolean")
          setBeadClickSound(parsed.beadClickSound);
        if (typeof parsed.keyboardEnabled === "boolean")
          setKeyboardEnabled(parsed.keyboardEnabled);
        if (typeof parsed.customAudioUrl === "string")
          setCustomAudioUrl(parsed.customAudioUrl);
        if (
          parsed.audioSource === "prabhupada" ||
          parsed.audioSource === "kirtan" ||
          parsed.audioSource === "custom" ||
          parsed.audioSource === "silent"
        ) {
          setAudioSource(parsed.audioSource);
        }
        if (typeof parsed.guidedVolume === "number") {
          setGuidedVolume(clamp(parsed.guidedVolume, 0, 1));
        }
        if (typeof parsed.ambientVolume === "number") {
          setAmbientVolume(clamp(parsed.ambientVolume, 0, 1));
        }
        if (typeof parsed.completedBeads === "number") {
          setCompletedBeads(clamp(parsed.completedBeads, 0, safeBeads - 1));
        }
        // Reset sessionRounds each new session so Today reflects the real persistent total
        setSessionRounds(0);
      } else {
        setAudioSource(defaults.audioSource);
      }
    } catch {
      // Ignore corrupt storage silently
    } finally {
      const now = Date.now();
      sessionStartedAtRef.current = now;
      roundStartedAtRef.current = now;
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedPreferences = {
      beadsPerRound,
      playbackSpeed,
      autoPaceSeconds,
      scriptMode,
      bellEnabled,
      hapticsEnabled,
      beadClickSound,
      keyboardEnabled,
      customAudioUrl,
      audioSource,
      guidedVolume,
      ambientVolume,
      completedBeads,
      sessionRounds,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Quota exceeded or private browsing — skip silently
    }
  }, [
    hydrated,
    beadsPerRound,
    playbackSpeed,
    autoPaceSeconds,
    scriptMode,
    bellEnabled,
    hapticsEnabled,
    beadClickSound,
    keyboardEnabled,
    customAudioUrl,
    audioSource,
    guidedVolume,
    ambientVolume,
    completedBeads,
    sessionRounds,
  ]);

  // ============================================================
  // Audio Sync (Pitch-Preserved Rate & Layered Volume)
  // ============================================================
  useEffect(() => {
    applyPitchPreservedRate(guidedAudioRef.current, playbackSpeed);
  }, [playbackSpeed, resolvedGuidedUrl]);

  useEffect(() => {
    if (guidedAudioRef.current) {
      guidedAudioRef.current.volume = clamp(guidedVolume, 0, 1);
    }
  }, [guidedVolume]);

  useEffect(() => {
    if (ambientAudioRef.current) {
      ambientAudioRef.current.volume = isAmbientMuted
        ? 0
        : clamp(ambientVolume, 0, 1);
    }
  }, [ambientVolume, isAmbientMuted]);

  // Stop playback gracefully when switching to silent or clearing URL
  useEffect(() => {
    if (!resolvedGuidedUrl) {
      guidedAudioRef.current?.pause();
      setIsAudioPlaying(false);
      setAudioError(null);
    }
  }, [resolvedGuidedUrl]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (manualSweepRafRef.current)
        cancelAnimationFrame(manualSweepRafRef.current);
      if (bloomTimerRef.current) clearTimeout(bloomTimerRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
      if (resetConfirmTimerRef.current)
        clearTimeout(resetConfirmTimerRef.current);
    };
  }, []);

  // ============================================================
  // Live Session & Round Clock (1s tick)
  // ============================================================
  useEffect(() => {
    if (!hydrated) return;
    const id = setInterval(() => {
      const now = Date.now();
      setSessionElapsedSeconds(
        Math.floor((now - sessionStartedAtRef.current) / 1000)
      );
      setRoundElapsedSeconds(
        Math.floor((now - roundStartedAtRef.current) / 1000)
      );
    }, 1000);
    return () => clearInterval(id);
  }, [hydrated]);

  // ============================================================
  // Status Toast Helper
  // ============================================================
  const flashStatus = useCallback((msg: string, ms = 4200) => {
    setStatusMessage(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setStatusMessage(null), ms);
  }, []);

  // ============================================================
  // Manual Word-by-Word Sweep (calm visual accompaniment on tap)
  // ============================================================
  const triggerManualWordSweep = useCallback(() => {
    if (manualSweepRafRef.current) {
      cancelAnimationFrame(manualSweepRafRef.current);
      manualSweepRafRef.current = null;
    }
    const durationMs = clamp(autoPaceSeconds * 1000, 2600, 6800);
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = now - start;
      const ratio = elapsed / durationMs;
      if (ratio >= 1) {
        setActiveWordIndex(null);
        manualSweepRafRef.current = null;
        return;
      }
      setActiveWordIndex(Math.min(15, Math.floor(ratio * 16)));
      manualSweepRafRef.current = requestAnimationFrame(step);
    };

    manualSweepRafRef.current = requestAnimationFrame(step);
  }, [autoPaceSeconds]);

  // ============================================================
  // Core Advance Bead / Complete Round Handler
  // ============================================================
  const advanceBead = useCallback(
    (origin: "manual" | "auto_pace" = "manual") => {
      unlockAudioContext();

      if (completedBeads + 1 >= beadsPerRound) {
        const endedMs = Date.now();
        const startedMs = roundStartedAtRef.current || endedMs - 1000;
        const elapsedSec = Math.max(1, Math.round((endedMs - startedMs) / 1000));
        const flagged = elapsedSec < scaledMinRoundSeconds;

        // Reset round cleanly at the Sumeru head bead
        setCompletedBeads(0);
        setSessionRounds((r) => r + 1);
        setBeadIntervalProgress(0);
        roundStartedAtRef.current = endedMs;
        setRoundElapsedSeconds(0);

        // Trigger meditative temple lamp bloom
        setBloomKey((k) => k + 1);
        setShowBloom(true);
        if (bloomTimerRef.current) clearTimeout(bloomTimerRef.current);
        bloomTimerRef.current = setTimeout(() => setShowBloom(false), 1250);

        if (bellEnabled || hapticsEnabled) {
          triggerRoundCompleteFeedback({
            bellEnabled,
            hapticsEnabled,
            volume: 0.9,
            customBellUrl: APP_CONFIG.audioTracks.templeBell,
          });
        }

        if (flagged) {
          setPaceNotice(
            `Round saved privately for review (completed in ${formatDuration(
              elapsedSec
            )} — under the gentle ${formatDuration(
              scaledMinRoundSeconds
            )} community pace threshold).`
          );
        } else {
          setPaceNotice(null);
        }

        flashStatus(
          "Sumeru bead reached — 1 round offered. Turn back to continue."
        );

        const created = recordLocalDailyRound(1, elapsedSec);

        if (onRoundComplete) {
          void onRoundComplete(
            {
              mode: "live_mala",
              rounds_chanted: 1,
              beads_per_round: beadsPerRound,
              started_at: new Date(startedMs).toISOString(),
              ended_at: new Date(endedMs).toISOString(),
              duration_seconds: elapsedSec,
              integrity_flag: flagged,
              integrity_reason: flagged
                ? `pace_below_threshold_${elapsedSec}s_min_${scaledMinRoundSeconds}s`
                : null,
              used_auto_pace: origin === "auto_pace",
              playback_speed: playbackSpeed,
            },
            created?.id
          );
        }
        return;
      }

      // Advance one Tulsi bead
      if (completedBeads === 0) {
        roundStartedAtRef.current = Date.now();
        setRoundElapsedSeconds(0);
      }
      setCompletedBeads((prev) => prev + 1);
      if (beadClickSound) playWoodBeadTick(0.28);
      if (hapticsEnabled) triggerHaptic(14);
      if (origin === "manual") {
        triggerManualWordSweep();
      }
    },
    [
      completedBeads,
      beadsPerRound,
      scaledMinRoundSeconds,
      bellEnabled,
      hapticsEnabled,
      beadClickSound,
      playbackSpeed,
      onRoundComplete,
      flashStatus,
      triggerManualWordSweep,
    ]
  );

  // Ref keeps latest advanceBead inside requestAnimationFrame without restarting loop
  const advanceBeadRef = useRef(advanceBead);
  useEffect(() => {
    advanceBeadRef.current = advanceBead;
  }, [advanceBead]);

  // ============================================================
  // Auto-Pace Visual Loop (requestAnimationFrame, zero drift)
  // ============================================================
  useEffect(() => {
    if (!isAutoPaceRunning) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setBeadIntervalProgress(0);
      return;
    }

    if (manualSweepRafRef.current) {
      cancelAnimationFrame(manualSweepRafRef.current);
      manualSweepRafRef.current = null;
    }

    autoBeadStartRef.current = performance.now();

    const tick = (now: number) => {
      const intervalMs = autoPaceSeconds * 1000;
      const elapsed = now - autoBeadStartRef.current;
      const ratio = elapsed / intervalMs;

      if (ratio >= 1) {
        autoBeadStartRef.current = now;
        setBeadIntervalProgress(0);
        setActiveWordIndex(0);
        advanceBeadRef.current("auto_pace");
      } else {
        setBeadIntervalProgress(ratio);
        setActiveWordIndex(Math.min(15, Math.floor(ratio * 16)));
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [isAutoPaceRunning, autoPaceSeconds]);

  // ============================================================
  // Unlock Web Audio on first user interaction anywhere on the page
  // so laptop browsers never block the round-completion temple bell.
  useEffect(() => {
    const unlock = () => unlockAudioContext();
    window.addEventListener("pointerdown", unlock, { passive: true, once: true });
    window.addEventListener("keydown", unlock, { passive: true, once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Keyboard Shortcuts (Space / Enter / Backspace)
  // ============================================================
  useEffect(() => {
    if (!keyboardEnabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isFormOrControl =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        tag === "button" ||
        tag === "a" ||
        target?.isContentEditable;

      if (isFormOrControl) return;

      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        advanceBead("manual");
      } else if (e.code === "Backspace") {
        e.preventDefault();
        setCompletedBeads((prev) => Math.max(0, prev - 1));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [keyboardEnabled, advanceBead]);

  // ============================================================
  // Handlers
  // ============================================================
  const toggleAudioPlay = async () => {
    unlockAudioContext();
    setAudioError(null);

    const guided = guidedAudioRef.current;
    const ambient = ambientAudioRef.current;

    if (!resolvedGuidedUrl && !ambientUrl) {
      setAudioError(
        "No guided stream URL configured yet — paste a licensed audio URL below, or use Silent Auto-Pace mode."
      );
      setSettingsOpen(true);
      return;
    }

    if (isAudioPlaying) {
      guided?.pause();
      ambient?.pause();
      setIsAudioPlaying(false);
      return;
    }

    try {
      if (guided && resolvedGuidedUrl) {
        applyPitchPreservedRate(guided, playbackSpeed);
        guided.volume = guidedVolume;
        await guided.play();
      }
      if (ambient && ambientUrl && !isAmbientMuted && ambientVolume > 0) {
        ambient.volume = ambientVolume;
        await ambient.play().catch(() => {
          // Ambient bed is optional; don't block main guided audio
        });
      }
      setIsAudioPlaying(true);
    } catch {
      setAudioError(
        "Could not start this audio stream. Verify the URL allows browser playback (HTTPS & CORS)."
      );
      setIsAudioPlaying(false);
    }
  };

  const applyBeadPreset = (count: number) => {
    const safe = clamp(
      Math.round(count),
      APP_CONFIG.minBeadsPerRound,
      APP_CONFIG.maxBeadsPerRound
    );
    setBeadsPerRound(safe);
    setCustomBeadInput(String(safe));
    if (completedBeads >= safe) {
      setCompletedBeads(0);
    }
    flashStatus(`Mala set to ${safe} beads per round.`);
  };

  const handleResetRound = () => {
    if (completedBeads === 0) return;
    if (!confirmReset) {
      setConfirmReset(true);
      if (resetConfirmTimerRef.current)
        clearTimeout(resetConfirmTimerRef.current);
      resetConfirmTimerRef.current = setTimeout(
        () => setConfirmReset(false),
        3500
      );
      return;
    }
    setCompletedBeads(0);
    setBeadIntervalProgress(0);
    setIsAutoPaceRunning(false);
    setConfirmReset(false);
    roundStartedAtRef.current = Date.now();
    setRoundElapsedSeconds(0);
    flashStatus("Current round reset to Sumeru.");
  };

  const handleUndoBead = () => {
    if (completedBeads <= 0) return;
    setCompletedBeads((prev) => Math.max(0, prev - 1));
    if (hapticsEnabled) triggerHaptic(8);
  };

  const pauseAllPlayback = useCallback(() => {
    setIsAutoPaceRunning(false);
    guidedAudioRef.current?.pause();
    ambientAudioRef.current?.pause();
    setIsAudioPlaying(false);
  }, []);

  const handleOpenStopSession = () => {
    pauseAllPlayback();
    setStopModalOpen(true);
  };

  const handleConfirmStopSession = (resetActiveBeads: boolean) => {
    pauseAllPlayback();
    if (resetActiveBeads) {
      setCompletedBeads(0);
    }
    setSessionRounds(0);
    setBeadIntervalProgress(0);
    setActiveWordIndex(null);
    const now = Date.now();
    sessionStartedAtRef.current = now;
    roundStartedAtRef.current = now;
    setSessionElapsedSeconds(0);
    setRoundElapsedSeconds(0);
    setStopModalOpen(false);
    flashStatus(
      resetActiveBeads
        ? "Session ended and current round cleared."
        : "Session ended. Your progress is saved."
    );
    onStopSession?.();
  };

  const activeBeadCoord = completedBeads > 0 ? beads[completedBeads - 1] : null;

  // ============================================================
  // Render
  // ============================================================
  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label={`${APP_CONFIG.name} Chant Together Mala Studio`}
        className="relative mx-auto w-full max-w-6xl px-3 pb-8 pt-2 sm:px-6 sm:py-6"
      >
        {/* Hidden pitch-preserved audio elements */}
        <audio
          ref={guidedAudioRef}
          src={resolvedGuidedUrl || undefined}
          loop
          preload="none"
          onLoadedMetadata={(e) =>
            applyPitchPreservedRate(e.currentTarget, playbackSpeed)
          }
          onEnded={() => setIsAudioPlaying(false)}
          onError={() => {
            if (resolvedGuidedUrl) {
              setIsAudioPlaying(false);
              setAudioError("Unable to load audio stream from this URL.");
            }
          }}
        />
        <audio
          ref={ambientAudioRef}
          src={ambientUrl || undefined}
          loop
          preload="none"
        />

        {/* Compact Studio Header Strip — keeps Tulsi Mala immediately in focus */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
          <div className="min-w-0">
            <p className="font-body text-[10px] font-medium uppercase tracking-[0.18em] text-temple-gold sm:text-xs">
              {roomName ? `Practice Pace · ${roomName}` : "Japa Studio"}
            </p>
            <h1 className="font-display text-lg font-semibold tracking-[0.03em] text-ink-primary sm:text-2xl">
              Sacred Tulsi Mala
            </h1>
          </div>

          {/* Compact Daily Sankalpa Pill */}
          <div className="surface-plaque flex items-center gap-2.5 rounded-xl px-3 py-1.5 sm:gap-3.5 sm:px-4 sm:py-2">
            <div>
              <span className="block text-[9px] uppercase tracking-[0.14em] text-ink-muted sm:text-[10px]">
                Today
              </span>
              <span className="tabular-counter text-xs font-semibold text-ink-primary sm:text-sm">
                {todayTotalRounds}
                <span className="font-normal text-ink-muted">
                  /{dailySankalpaGoal}
                </span>
              </span>
            </div>
            <div className="h-6 w-px bg-temple-divider" aria-hidden="true" />
            <div>
              <span className="block text-[9px] uppercase tracking-[0.14em] text-ink-muted sm:text-[10px]">
                Time
              </span>
              <span className="tabular-counter flex items-center gap-1 text-xs font-semibold text-temple-gold sm:text-sm">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatDuration(sessionElapsedSeconds)}
              </span>
            </div>
            <div
              className="hidden h-2 w-16 overflow-hidden rounded-full bg-temple-divider/60 sm:block"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-temple-emerald transition-all duration-bead ease-meditative"
                style={{ width: `${sankalpaProgressPct}%` }}
              />
            </div>
            {onOpenShareCard && (
              <button
                type="button"
                onClick={onOpenShareCard}
                aria-label="Share daily progress card"
                title="Share today's summary card"
                className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-temple-divider bg-temple-walnut/50 text-temple-gold transition-colors hover:border-temple-gold hover:bg-temple-elevated"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Main Studio Grid — Mala & Mantra sit immediately at top center */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
          {/* LEFT: Synchronized Mantra + Circular Interactive Tulsi Mala Ring */}
          <div className="surface-plaque relative flex flex-col items-center overflow-hidden rounded-3xl px-3 py-4 sm:px-6 sm:py-6 lg:col-span-7">
            {/* Compact Mahā-mantra Banner nestled right above the Mala */}
            <div className="relative z-10 mb-2 w-full space-y-1 text-center sm:mb-3">
              {MAHA_MANTRA_LINES.map((line) => (
                <div key={line.lineIndex} className="space-y-0.5">
                  {(scriptMode === "both" || scriptMode === "devanagari") && (
                    <p className="font-sanskrit text-[15px] leading-snug tracking-wide text-ink-primary sm:text-xl">
                      {line.words.map((word) => {
                        const isLit = activeWordIndex === word.index;
                        return (
                          <span
                            key={`dev-${word.index}`}
                            className={`inline-block rounded px-0.5 transition-all duration-bead ease-meditative sm:px-1 ${
                              isLit
                                ? "scale-[1.05] bg-temple-gold/[0.18] text-temple-tulsiActive shadow-lamp-glow"
                                : activeWordIndex !== null
                                ? "text-ink-secondary/75"
                                : "text-ink-primary"
                            }`}
                          >
                            {word.devanagari}
                          </span>
                        );
                      })}
                      <span className="ml-0.5 text-temple-gold/80">
                        {line.danda}
                      </span>
                    </p>
                  )}

                  {(scriptMode === "both" || scriptMode === "iast") && (
                    <p className="font-iast text-xs tracking-[0.02em] text-ink-secondary sm:text-base">
                      {line.words.map((word) => {
                        const isLit = activeWordIndex === word.index;
                        return (
                          <span
                            key={`iast-${word.index}`}
                            className={`inline-block rounded px-0.5 transition-all duration-bead ease-meditative ${
                              isLit
                                ? "font-semibold text-temple-gold"
                                : "text-ink-secondary/85"
                            }`}
                          >
                            {word.iast}
                          </span>
                        );
                      })}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Subtle Stippled Golden Halo */}
            <div
              className="halo-stippled animate-halo-spin pointer-events-none absolute left-1/2 top-1/2 h-[390px] w-[390px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              aria-hidden="true"
            />

            {/* Screen-reader live announcement only for round completions / key milestones */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
              {statusMessage ?? ""}
            </div>

            {/* Interactive SVG Mala Ring — mathematically proportional across every screen size */}
            <div className="relative flex aspect-square w-full max-w-[min(88vw,350px)] select-none items-center justify-center sm:max-w-[400px] xl:max-w-[430px]">
              {/* Completion Lamp Bloom Ring */}
              <AnimatePresence>
                {showBloom && (
                  <motion.div
                    key={bloomKey}
                    initial={{ scale: 0.78, opacity: 0.8 }}
                    animate={{ scale: 1.06, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2, ease: MEDITATIVE_EASE }}
                    className="pointer-events-none absolute inset-4 rounded-full border-2 border-temple-gold/70 shadow-lamp-glow"
                    aria-hidden="true"
                  />
                )}
              </AnimatePresence>

              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="relative z-10 h-auto w-full touch-manipulation"
                role="img"
                aria-label={`Tulsi Mala with ${beadsPerRound} beads. Currently on bead ${completedBeads} of ${beadsPerRound}.`}
              >
                <defs>
                  {/* Resting Matte Natural Tulsi Wood Bead */}
                  <radialGradient id="tulsiBeadResting" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#F1E4CE" />
                    <stop offset="55%" stopColor="#DFCAA8" />
                    <stop offset="100%" stopColor="#A98C64" />
                  </radialGradient>

                  {/* Passed Bead: subtle warm emerald-gold tint */}
                  <radialGradient id="tulsiBeadPassed" cx="35%" cy="30%" r="72%">
                    <stop offset="0%" stopColor="#72B594" />
                    <stop offset="60%" stopColor="#3B8765" />
                    <stop offset="100%" stopColor="#21543D" />
                  </radialGradient>

                  {/* Active Illuminated Tulsi Bead */}
                  <radialGradient id="tulsiBeadActive" cx="38%" cy="32%" r="70%">
                    <stop offset="0%" stopColor="#FFFDF5" />
                    <stop offset="55%" stopColor="#FFF0C2" />
                    <stop offset="100%" stopColor="#E6B23C" />
                  </radialGradient>

                  {/* Sumeru / Guru Cylindrical Carved Wood */}
                  <linearGradient id="sumeruWoodGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#A88B63" />
                    <stop offset="28%" stopColor="#E8D5B8" />
                    <stop offset="58%" stopColor="#D7BE96" />
                    <stop offset="100%" stopColor="#8F714B" />
                  </linearGradient>

                  {/* Bright Marigold-Saffron Silk Tassel */}
                  <linearGradient id="saffronTasselGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFD23F" />
                    <stop offset="55%" stopColor="#F2B705" />
                    <stop offset="100%" stopColor="#C98904" />
                  </linearGradient>

                  {/* Antique Brass Collar */}
                  <linearGradient id="brassCollarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#8A6420" />
                    <stop offset="50%" stopColor="#F0C764" />
                    <stop offset="100%" stopColor="#8A6420" />
                  </linearGradient>

                  {/* Soft Lamp Glow Filter */}
                  <filter id="beadGlowFilter" x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur stdDeviation="4.2" result="coloredBlur" />
                    <feMerge>
                      <feMergeNode in="coloredBlur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Underlying Woven Mala Cord */}
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="rgb(var(--border-brass) / 0.45)"
                  strokeWidth={2}
                />

                {/* Subtle Outer Carved Gold Filigree Ring */}
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={RING_RADIUS + 18}
                  fill="none"
                  stroke="rgb(var(--border-divider) / 0.55)"
                  strokeWidth={1}
                  strokeDasharray="2 7"
                />

                {/* 108 / 54 / 27 / Custom Tulsi Beads */}
                <g>
                  {beads.map((bead) => {
                    const isPassed = bead.beadNumber < completedBeads;
                    const isActive = bead.beadNumber === completedBeads;
                    const r = isActive ? beadRadius * 1.48 : beadRadius;

                    return (
                      <circle
                        key={bead.beadNumber}
                        cx={bead.x}
                        cy={bead.y}
                        r={r}
                        fill={
                          isActive
                            ? "url(#tulsiBeadActive)"
                            : isPassed
                            ? "url(#tulsiBeadPassed)"
                            : "url(#tulsiBeadResting)"
                        }
                        stroke={
                          isActive
                            ? "#F2B705"
                            : isPassed
                            ? "rgb(var(--accent-emerald) / 0.65)"
                            : "rgb(var(--border-divider) / 0.72)"
                        }
                        strokeWidth={isActive ? 1.5 : 0.75}
                        filter={isActive ? "url(#beadGlowFilter)" : undefined}
                        style={{
                          transition:
                            "r 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease",
                        }}
                      />
                    );
                  })}
                </g>

                {/* Active Bead Halo Ring */}
                {activeBeadCoord && (
                  <motion.circle
                    key={`ring-${completedBeads}`}
                    cx={activeBeadCoord.x}
                    cy={activeBeadCoord.y}
                    r={beadRadius * 2.15}
                    fill="none"
                    stroke="#F2B705"
                    strokeWidth={1.25}
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: 1.28, opacity: 0 }}
                    transition={{ duration: 0.65, ease: MEDITATIVE_EASE }}
                  />
                )}

                {/* Sumeru / Guru Cylindrical Carved Head Bead + Silk Saffron Tassel */}
                <g aria-label="Sumeru Guru Bead and Saffron Tassel">
                  {/* Small knot tie above Sumeru */}
                  <circle
                    cx={SVG_CENTER}
                    cy={SVG_CENTER - RING_RADIUS - 14}
                    r={3.5}
                    fill="#F2B705"
                    stroke="#8F5D04"
                    strokeWidth={0.8}
                  />

                  {/* Cylindrical carved Tulsi Sumeru bead */}
                  <rect
                    x={SVG_CENTER - 9.5}
                    y={SVG_CENTER - RING_RADIUS - 11}
                    width={19}
                    height={23}
                    rx={4.5}
                    fill="url(#sumeruWoodGrad)"
                    stroke={
                      completedBeads === 0
                        ? "#E6B84D"
                        : "rgb(var(--border-divider))"
                    }
                    strokeWidth={completedBeads === 0 ? 1.6 : 1}
                    filter={
                      completedBeads === 0 ? "url(#beadGlowFilter)" : undefined
                    }
                  />
                  {/* Subtle carved wood rings matching natural Tulsi Sumeru */}
                  <line
                    x1={SVG_CENTER - 8.5}
                    y1={SVG_CENTER - RING_RADIUS - 3}
                    x2={SVG_CENTER + 8.5}
                    y2={SVG_CENTER - RING_RADIUS - 3}
                    stroke="#8F714B"
                    strokeWidth={0.7}
                    strokeOpacity={0.55}
                  />
                  <line
                    x1={SVG_CENTER - 8.5}
                    y1={SVG_CENTER - RING_RADIUS + 4}
                    x2={SVG_CENTER + 8.5}
                    y2={SVG_CENTER - RING_RADIUS + 4}
                    stroke="#8F714B"
                    strokeWidth={0.7}
                    strokeOpacity={0.55}
                  />

                  {/* Saffron binding collar beneath Sumeru */}
                  <rect
                    x={SVG_CENTER - 6}
                    y={SVG_CENTER - RING_RADIUS + 12}
                    width={12}
                    height={4.5}
                    rx={2}
                    fill="url(#brassCollarGrad)"
                  />

                  {/* Flowing Golden-Saffron Silk Tassel */}
                  <g
                    className="animate-tassel-sway"
                    style={{
                      transformOrigin: `${SVG_CENTER}px ${
                        SVG_CENTER - RING_RADIUS + 16
                      }px`,
                    }}
                  >
                    <polygon
                      points={`${SVG_CENTER - 4.5},${
                        SVG_CENTER - RING_RADIUS + 16
                      } ${SVG_CENTER + 4.5},${SVG_CENTER - RING_RADIUS + 16} ${
                        SVG_CENTER + 14
                      },${SVG_CENTER - RING_RADIUS + 60} ${SVG_CENTER - 14},${
                        SVG_CENTER - RING_RADIUS + 60
                      }`}
                      fill="url(#saffronTasselGrad)"
                      stroke="#B87A04"
                      strokeWidth={0.5}
                    />
                    {/* Fine silk thread striations */}
                    {[-9, -6, -3, 0, 3, 6, 9].map((offset) => (
                      <line
                        key={offset}
                        x1={SVG_CENTER + offset * 0.35}
                        y1={SVG_CENTER - RING_RADIUS + 17}
                        x2={SVG_CENTER + offset * 1.15}
                        y2={SVG_CENTER - RING_RADIUS + 59}
                        stroke={offset === 0 ? "#FFF1A8" : "#C98904"}
                        strokeWidth={0.6}
                        strokeOpacity={offset === 0 ? 0.6 : 0.45}
                      />
                    ))}
                  </g>
                </g>

                {/* Round Completion Track Ring around Center Medallion */}
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={MEDALLION_RADIUS + 7}
                  fill="none"
                  stroke="rgb(var(--border-divider) / 0.45)"
                  strokeWidth={2.5}
                />
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={MEDALLION_RADIUS + 7}
                  fill="none"
                  stroke="rgb(var(--accent-emerald))"
                  strokeWidth={2.8}
                  strokeLinecap="round"
                  strokeDasharray={progressArcCircumference}
                  strokeDashoffset={
                    progressArcCircumference * (1 - roundArcRatio)
                  }
                  transform={`rotate(-90 ${SVG_CENTER} ${SVG_CENTER})`}
                  style={{
                    transition:
                      "stroke-dashoffset 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                />

                {/* Real-time Auto-Pace Pacing Arc (inner subtle gold fill ring) */}
                {isAutoPaceRunning && (
                  <circle
                    cx={SVG_CENTER}
                    cy={SVG_CENTER}
                    r={MEDALLION_RADIUS - 3}
                    fill="none"
                    stroke="rgb(var(--accent-marigold))"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * (MEDALLION_RADIUS - 3)}
                    strokeDashoffset={
                      2 *
                      Math.PI *
                      (MEDALLION_RADIUS - 3) *
                      (1 - beadIntervalProgress)
                    }
                    transform={`rotate(-90 ${SVG_CENTER} ${SVG_CENTER})`}
                  />
                )}
              </svg>

              {/* Center Interactive Tap Medallion — percentage-sized for perfect centering at 320px–2560px */}
              <button
                type="button"
                onClick={() => advanceBead("manual")}
                aria-label={`Count next bead (${completedBeads} of ${beadsPerRound} completed)`}
                className="group absolute left-1/2 top-1/2 z-20 flex h-[41%] w-[41%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-temple-brass/75 bg-temple-elevated/95 text-center shadow-temple-card transition-all duration-hover ease-meditative hover:border-temple-gold focus-visible:outline-2 focus-visible:outline-temple-gold active:scale-[0.97]"
              >
                <span className="font-body text-[clamp(0.56rem,1.8vw,0.65rem)] font-medium uppercase tracking-[0.2em] text-temple-gold">
                  {completedBeads === 0 ? "Sumeru" : `Round ${sessionRounds + 1}`}
                </span>
                <span className="tabular-counter mt-0.5 font-display text-[clamp(2rem,8vw,3.15rem)] font-semibold leading-none text-ink-primary">
                  {completedBeads}
                </span>
                <span className="tabular-counter mt-1 text-[clamp(0.62rem,2.2vw,0.75rem)] text-ink-muted">
                  of {beadsPerRound} beads
                </span>
                <span className="mt-1.5 text-[clamp(0.56rem,2vw,0.69rem)] font-medium text-ink-secondary transition-colors group-hover:text-temple-gold sm:mt-2">
                  {isAutoPaceRunning ? "Tap to advance" : "Tap · or Space"}
                </span>
              </button>
            </div>

            {/* Quiet quick toggles for round-complete bell sound & vibration */}
            <div className="relative z-10 mt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  setBellEnabled((prev) => {
                    const next = !prev;
                    if (next) {
                      void playTempleBell(0.75, APP_CONFIG.audioTracks.templeBell);
                    }
                    return next;
                  });
                }}
                aria-pressed={bellEnabled}
                title="Toggle temple bell sound on each completed round"
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                  bellEnabled
                    ? "border-temple-gold/70 bg-temple-gold/15 text-temple-gold"
                    : "border-temple-divider bg-temple-walnut/40 text-ink-muted hover:text-ink-primary"
                }`}
              >
                {bellEnabled ? (
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {bellEnabled ? "Bell On" : "Bell Off"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setHapticsEnabled((prev) => {
                    const next = !prev;
                    if (next) triggerHaptic(ROUND_COMPLETE_HAPTIC_PATTERN);
                    return next;
                  });
                }}
                aria-pressed={hapticsEnabled}
                title="Toggle phone vibration on each completed round"
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                  hapticsEnabled
                    ? "border-temple-emerald/70 bg-temple-emerald/15 text-temple-emerald"
                    : "border-temple-divider bg-temple-walnut/40 text-ink-muted hover:text-ink-primary"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                {hapticsEnabled ? "Vibrate On" : "Vibrate Off"}
              </button>
            </div>

            {/* Action Buttons Below Ring */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  setIsAutoPaceRunning((r) => !r);
                }}
                className={`inline-flex min-h-[46px] items-center gap-2 rounded-xl px-4 text-sm font-semibold sm:px-5 ${
                  isAutoPaceRunning
                    ? "btn-brass-ghost border-temple-gold"
                    : "btn-pitambara"
                }`}
              >
                {isAutoPaceRunning ? (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Auto-Pace
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenStopSession}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-temple-vermilion/65 bg-temple-vermilion/15 px-3.5 text-sm font-medium text-ink-primary transition-colors hover:border-temple-vermilion hover:bg-temple-vermilion/25"
                title="Stop session and review summary"
              >
                <Square className="h-3.5 w-3.5 fill-current text-temple-vermilion" aria-hidden="true" />
                Stop Session
              </button>

              <button
                type="button"
                onClick={handleUndoBead}
                disabled={completedBeads === 0}
                className="btn-brass-ghost inline-flex min-h-[46px] min-w-[46px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                title="Undo last bead (Backspace)"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Undo</span>
              </button>

              <button
                type="button"
                onClick={handleResetRound}
                disabled={completedBeads === 0}
                className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border px-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  confirmReset
                    ? "border-temple-vermilion bg-temple-vermilion/20 text-ink-primary"
                    : "border-temple-divider bg-temple-rosewood/50 text-ink-secondary hover:border-temple-brass hover:text-ink-primary"
                }`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {confirmReset ? "Tap again" : "Reset"}
              </button>

              {onOpenSelfEntry && (
                <button
                  type="button"
                  onClick={onOpenSelfEntry}
                  className="btn-brass-ghost inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-temple-gold"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Log Rounds / Naam
                </button>
              )}
            </div>

            {/* Quiet Status & Integrity Notices */}
            <div className="mt-3 min-h-[24px] text-center">
              {statusMessage && (
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-temple-gold">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {statusMessage}
                </p>
              )}
              {!statusMessage && paceNotice && (
                <p className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                  <AlertCircle
                    className="h-3.5 w-3.5 text-temple-marigold"
                    aria-hidden="true"
                  />
                  {paceNotice}
                </p>
              )}
            </div>

            {/* Round Timing Footer */}
            <div
              className="divider-brass my-3 w-full max-w-md"
              aria-hidden="true"
            />
            <div className="flex w-full max-w-md items-center justify-between text-xs text-ink-muted">
              <span className="tabular-counter">
                Current round:{" "}
                <strong className="text-ink-secondary">
                  {formatDuration(roundElapsedSeconds)}
                </strong>
              </span>
              <span className="tabular-counter">
                Session completed:{" "}
                <strong className="text-temple-emerald">{sessionRounds}</strong>
              </span>
            </div>
          </div>

          {/* RIGHT: Chant Together Audio Deck + Mala & Pacing Settings */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Guided Audio Player Card */}
            <div className="surface-plaque rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-medium tracking-[0.03em] text-ink-primary">
                    Chant Together Audio
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Pitch-preserved playback for guided japa & kīrtana
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleAudioPlay()}
                  aria-label={
                    isAudioPlaying ? "Pause guided audio" : "Play guided audio"
                  }
                  className="btn-pitambara inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full"
                >
                  {isAudioPlaying ? (
                    <Pause className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Play
                      className="h-5 w-5 translate-x-[1px]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>

              {/* Audio Track Source Chips */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "prabhupada", label: "Prabhupāda Japa" },
                    { key: "kirtan", label: "Kīrtana Loop" },
                    { key: "custom", label: "Custom Stream URL" },
                    { key: "silent", label: "Silent / Own Voice" },
                  ] as const
                ).map((item) => {
                  const selected = audioSource === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setAudioSource(item.key);
                        setAudioError(null);
                      }}
                      className={`min-h-[42px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                        selected
                          ? "border-temple-gold bg-temple-gold/15 text-ink-primary"
                          : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Licensed Audio Stream Input */}
              {audioSource === "custom" && (
                <div className="mt-3">
                  <label
                    htmlFor="custom-audio-url"
                    className="mb-1 flex items-center gap-1.5 text-xs text-ink-muted"
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Direct HTTPS audio URL (MP3 / OGG / M4A)
                  </label>
                  <input
                    id="custom-audio-url"
                    type="url"
                    inputMode="url"
                    placeholder="https://your-licensed-stream.example/japa.mp3"
                    value={customAudioUrl}
                    onChange={(e) => {
                      setCustomAudioUrl(e.target.value);
                      setAudioError(null);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/70 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              {audioError && (
                <p className="mt-3 rounded-lg border border-temple-vermilion/50 bg-temple-vermilion/10 px-3 py-2 text-xs text-ink-primary">
                  {audioError}
                </p>
              )}

              {/* Playback Speed Dial (0.6× to 1.5×, Pitch-Preserved) */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-secondary">
                    Playback Speed
                  </span>
                  <span className="tabular-counter font-semibold text-temple-gold">
                    {playbackSpeed.toFixed(2).replace(/\.00$/, ".0")}×
                  </span>
                </div>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {APP_CONFIG.speedOptions.map((step) => {
                    const active = Math.abs(playbackSpeed - step) < 0.01;
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setPlaybackSpeed(step)}
                        className={`tabular-counter min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-temple-gold bg-temple-saffron text-temple-saffronInk"
                            : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                        }`}
                      >
                        {step}×
                      </button>
                    );
                  })}
                </div>
                <input
                  type="range"
                  aria-label="Fine playback speed slider"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                  className="w-full accent-temple-saffron"
                />
              </div>

              {/* Volume Sliders (Guided Voice + Ambient Tanpura/Flute Bed) */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 flex items-center justify-between text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Guided Voice
                    </span>
                    <span className="tabular-counter">
                      {Math.round(guidedVolume * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={guidedVolume}
                    onChange={(e) => setGuidedVolume(Number(e.target.value))}
                    className="w-full accent-temple-gold"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 flex items-center justify-between text-xs text-ink-muted">
                    <button
                      type="button"
                      onClick={() => setIsAmbientMuted((m) => !m)}
                      className="inline-flex items-center gap-1 hover:text-ink-primary"
                    >
                      {isAmbientMuted || ambientVolume === 0 ? (
                        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Tanpura / Flute
                    </button>
                    <span className="tabular-counter">
                      {isAmbientMuted
                        ? "Muted"
                        : `${Math.round(ambientVolume * 100)}%`}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isAmbientMuted ? 0 : ambientVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAmbientVolume(val);
                      if (val > 0 && isAmbientMuted) setIsAmbientMuted(false);
                    }}
                    className="w-full accent-temple-teal"
                  />
                </label>
              </div>
            </div>

            {/* Auto-Pace Visual Timer & Mala Bead Presets Card */}
            <div className="surface-plaque rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-medium tracking-[0.03em] text-ink-primary">
                    Mala & Pacing
                  </h2>
                  <p className="tabular-counter mt-0.5 text-xs text-ink-muted">
                    ~{effectiveMinutesPerRound.toFixed(1)} min per{" "}
                    {beadsPerRound}-bead round
                  </p>
                </div>
                <span className="tabular-counter rounded-lg border border-temple-brass/60 bg-temple-elevated px-2.5 py-1 text-xs font-semibold text-temple-gold">
                  {autoPaceSeconds.toFixed(1)}s / bead
                </span>
              </div>

              {/* Bead Count Presets (108 / 54 / 27 / Custom) */}
              <div className="mt-4">
                <span className="mb-2 block text-xs font-medium text-ink-secondary">
                  Beads per Round
                </span>
                <div className="flex flex-wrap gap-2">
                  {([108, 54, 27] as const).map((preset) => {
                    const active = beadsPerRound === preset;
                    const label =
                      preset === 108
                        ? "108 (Full)"
                        : preset === 54
                        ? "54 (Half)"
                        : "27 (Quarter)";
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyBeadPreset(preset)}
                        className={`tabular-counter min-h-[42px] rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-temple-gold bg-temple-gold/[0.18] text-ink-primary"
                            : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = Number(customBeadInput);
                      if (Number.isFinite(n)) applyBeadPreset(n);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="number"
                      aria-label="Custom beads per round"
                      min={APP_CONFIG.minBeadsPerRound}
                      max={APP_CONFIG.maxBeadsPerRound}
                      value={customBeadInput}
                      onChange={(e) => setCustomBeadInput(e.target.value)}
                      className="tabular-counter min-h-[42px] w-20 rounded-xl border border-temple-divider bg-temple-walnut/60 px-2.5 text-center text-base text-ink-primary focus:border-temple-gold focus:outline-none sm:text-xs"
                    />
                    <button
                      type="submit"
                      className="btn-brass-ghost min-h-[42px] rounded-xl px-2.5 text-xs font-medium"
                      title="Apply custom bead count (9–216)"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                </div>
              </div>

              {/* Silent Visual Auto-Pace Slider */}
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-xs text-ink-muted">
                  <span>Auto-Pace Bead Interval</span>
                  <span className="tabular-counter">
                    2.5s (brisk) — 12.0s (contemplative)
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Auto-pace seconds per bead"
                  min={2.5}
                  max={12}
                  step={0.1}
                  value={autoPaceSeconds}
                  onChange={(e) => setAutoPaceSeconds(Number(e.target.value))}
                  className="w-full accent-temple-saffron"
                />
              </div>

              {/* Mantra Script Mode Switch */}
              <div className="mt-4">
                <span className="mb-2 block text-xs font-medium text-ink-secondary">
                  Mantra Display
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: "both", label: "Both" },
                      { key: "devanagari", label: "देवनागरी" },
                      { key: "iast", label: "IAST" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.key}
                      type="button"
                      onClick={() => setScriptMode(mode.key)}
                      className={`min-h-[40px] rounded-xl border px-2 text-xs font-medium transition-colors ${
                        scriptMode === mode.key
                          ? "border-temple-gold bg-temple-gold/[0.18] text-ink-primary"
                          : "border-temple-divider bg-temple-walnut/40 text-ink-secondary hover:border-temple-brass"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Expandable Tactile & Sound Preferences */}
              <div className="divider-brass my-4" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                className="flex min-h-[40px] w-full items-center justify-between text-xs font-medium text-ink-secondary hover:text-ink-primary"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 text-temple-gold"
                    aria-hidden="true"
                  />
                  Bell, Haptics & Keyboard Controls
                </span>
                {settingsOpen ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <AnimatePresence initial={false}>
                {settingsOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: MEDITATIVE_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 space-y-2.5 pt-1">
                      {/* Temple Bell Chime */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-temple-divider/70 bg-temple-walnut/35 px-3 py-2.5">
                        <span className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                          {bellEnabled ? (
                            <Bell
                              className="h-4 w-4 text-temple-gold"
                              aria-hidden="true"
                            />
                          ) : (
                            <BellOff
                              className="h-4 w-4 text-ink-muted"
                              aria-hidden="true"
                            />
                          )}
                          Temple bell at Sumeru bead
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              unlockAudioContext();
                              void playTempleBell(
                                0.65,
                                APP_CONFIG.audioTracks.templeBell
                              );
                            }}
                            className="rounded-lg border border-temple-divider px-2 py-1 text-[11px] text-ink-secondary hover:border-temple-brass hover:text-ink-primary"
                          >
                            Test
                          </button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={bellEnabled}
                            onClick={() => setBellEnabled((v) => !v)}
                            className={`h-6 w-11 rounded-full transition-colors ${
                              bellEnabled
                                ? "bg-temple-emerald"
                                : "bg-temple-divider"
                            }`}
                          >
                            <span
                              className={`block h-5 w-5 rounded-full bg-ink-primary transition-transform ${
                                bellEnabled
                                  ? "translate-x-[22px]"
                                  : "translate-x-[2px]"
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Mobile Haptic Feedback */}
                      <div className="flex items-center justify-between rounded-xl border border-temple-divider/70 bg-temple-walnut/35 px-3 py-2.5">
                        <span className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                          <Smartphone
                            className="h-4 w-4 text-temple-teal"
                            aria-hidden="true"
                          />
                          Haptic bead vibration
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={hapticsEnabled}
                          onClick={() => setHapticsEnabled((v) => !v)}
                          className={`h-6 w-11 rounded-full transition-colors ${
                            hapticsEnabled
                              ? "bg-temple-emerald"
                              : "bg-temple-divider"
                          }`}
                        >
                          <span
                            className={`block h-5 w-5 rounded-full bg-ink-primary transition-transform ${
                              hapticsEnabled
                                ? "translate-x-[22px]"
                                : "translate-x-[2px]"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Subtle Wooden Bead Click Sound */}
                      <div className="flex items-center justify-between rounded-xl border border-temple-divider/70 bg-temple-walnut/35 px-3 py-2.5">
                        <span className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                          <Volume2
                            className="h-4 w-4 text-temple-tulsi"
                            aria-hidden="true"
                          />
                          Soft wooden bead tap sound
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={beadClickSound}
                          onClick={() => setBeadClickSound((v) => !v)}
                          className={`h-6 w-11 rounded-full transition-colors ${
                            beadClickSound
                              ? "bg-temple-emerald"
                              : "bg-temple-divider"
                          }`}
                        >
                          <span
                            className={`block h-5 w-5 rounded-full bg-ink-primary transition-transform ${
                              beadClickSound
                                ? "translate-x-[22px]"
                                : "translate-x-[2px]"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Space / Enter / Backspace Keyboard Control */}
                      <div className="flex items-center justify-between rounded-xl border border-temple-divider/70 bg-temple-walnut/35 px-3 py-2.5">
                        <span className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                          <Keyboard
                            className="h-4 w-4 text-temple-celestial"
                            aria-hidden="true"
                          />
                          Keyboard Space / Enter / Backspace
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={keyboardEnabled}
                          onClick={() => setKeyboardEnabled((v) => !v)}
                          className={`h-6 w-11 rounded-full transition-colors ${
                            keyboardEnabled
                              ? "bg-temple-emerald"
                              : "bg-temple-divider"
                          }`}
                        >
                          <span
                            className={`block h-5 w-5 rounded-full bg-ink-primary transition-transform ${
                              keyboardEnabled
                                ? "translate-x-[22px]"
                                : "translate-x-[2px]"
                            }`}
                          />
                        </button>
                      </div>

                      {/* Personal Devotional Mode (moved from Sangha Boards header) */}
                      {onPrivateModeChange && (
                        <div className="flex items-center justify-between rounded-xl border border-temple-divider/70 bg-temple-walnut/35 px-3 py-2.5">
                          <span className="inline-flex items-center gap-2 text-xs text-ink-secondary">
                            <EyeOff
                              className="h-4 w-4 text-temple-gold"
                              aria-hidden="true"
                            />
                            Personal Devotional Mode (hide public rank)
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={privateMode}
                            onClick={() => void onPrivateModeChange(!privateMode)}
                            className={`h-6 w-11 rounded-full transition-colors ${
                              privateMode
                                ? "bg-temple-emerald"
                                : "bg-temple-divider"
                            }`}
                          >
                            <span
                              className={`block h-5 w-5 rounded-full bg-ink-primary transition-transform ${
                                privateMode
                                  ? "translate-x-[22px]"
                                  : "translate-x-[2px]"
                              }`}
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Stop Session Summary Modal */}
        <AnimatePresence>
          {stopModalOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="stop-session-title"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
                onClick={() => setStopModalOpen(false)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                transition={{ duration: 0.22, ease: MEDITATIVE_EASE }}
                className="surface-plaque relative z-10 w-full max-w-sm rounded-2xl border-temple-brass/70 p-6 shadow-2xl"
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-temple-gold">
                  End Japa Session
                </p>
                <h2
                  id="stop-session-title"
                  className="mt-1 font-display text-xl font-semibold text-ink-primary"
                >
                  Stop chanting session?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  All completed rounds are saved automatically. You can resume
                  anytime.
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-temple-divider bg-temple-walnut/45 p-3 text-center">
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                      Session
                    </span>
                    <span className="tabular-counter mt-0.5 block font-display text-lg font-semibold text-temple-emerald">
                      {sessionRounds}r
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                      Bead
                    </span>
                    <span className="tabular-counter mt-0.5 block font-display text-lg font-semibold text-ink-primary">
                      {completedBeads}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                      Time
                    </span>
                    <span className="tabular-counter mt-0.5 block font-display text-lg font-semibold text-temple-gold">
                      {formatDuration(sessionElapsedSeconds)}
                    </span>
                  </div>
                </div>

                {todayTotalRounds > 0 && (
                  <p className="mt-3 text-center text-xs text-ink-secondary">
                    Today&apos;s total:{" "}
                    <strong className="tabular-counter text-temple-gold">
                      {todayTotalRounds} / {dailySankalpaGoal} rounds
                    </strong>
                  </p>
                )}

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleConfirmStopSession(false)}
                    className="btn-pitambara inline-flex min-h-[46px] w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
                  >
                    Save &amp; End Session
                  </button>

                  {completedBeads > 0 && (
                    <button
                      type="button"
                      onClick={() => handleConfirmStopSession(true)}
                      className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-temple-vermilion/55 bg-temple-vermilion/10 px-4 text-xs font-medium text-ink-primary hover:bg-temple-vermilion/20"
                    >
                      Reset {completedBeads} partial beads &amp; end
                    </button>
                  )}

                  {onOpenShareCard && todayTotalRounds > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setStopModalOpen(false);
                        onOpenShareCard();
                      }}
                      className="btn-brass-ghost inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium text-temple-gold"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Share Today&apos;s Card
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setStopModalOpen(false)}
                    className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl text-xs font-medium text-ink-secondary hover:text-ink-primary"
                  >
                    Continue Chanting
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
