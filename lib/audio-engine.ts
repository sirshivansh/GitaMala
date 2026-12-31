/**
 * GitaMala — Audio & Haptic Helpers (Web Audio Temple Bell + Pitch Preservation)
 * Avoids bundling copyrighted binaries; synthesizes a clear brass temple bell chime
 * for laptops/desktops when no external licensed bell URL is configured.
 */

export interface PitchPreservingAudioElement extends HTMLAudioElement {
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
}

/**
 * Distinct multi-pulse haptic pattern fired when a full round completes.
 */
export const ROUND_COMPLETE_HAPTIC_PATTERN: number[] = [180, 70, 180, 70, 280];

/**
 * Applies playback rate while preserving natural vocal pitch across browsers.
 */
export function applyPitchPreservedRate(
  element: HTMLAudioElement | null,
  rate: number
): void {
  if (!element) return;
  const clamped = Math.max(0.5, Math.min(2.0, Number(rate.toFixed(2))));
  const audio = element as PitchPreservingAudioElement;

  audio.preservesPitch = true;
  if ("mozPreservesPitch" in audio) audio.mozPreservesPitch = true;
  if ("webkitPreservesPitch" in audio) audio.webkitPreservesPitch = true;

  // Keep defaultPlaybackRate aligned so track restarts preserve speed
  audio.defaultPlaybackRate = clamped;
  audio.playbackRate = clamped;
}

let sharedAudioCtx: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

/**
 * Call inside a click/tap/keydown handler to unlock Web Audio on laptops,
 * iOS Safari & Chrome so round-completion bells never get blocked.
 */
export function unlockAudioContext(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Ignore autoplay errors silently; next gesture retries
    });
  }
}

/**
 * Plays a clear, warm antique brass temple bell chime.
 * Uses `customUrl` when provided and reachable; otherwise synthesizes harmonics
 * tuned to be clearly audible on laptop speakers as well as phones.
 */
export async function playTempleBell(
  volume = 0.85,
  customUrl?: string
): Promise<void> {
  if (typeof window === "undefined") return;
  const safeVol = Math.max(0, Math.min(1, volume));
  if (safeVol <= 0.001) return;

  if (customUrl && customUrl.trim().length > 0) {
    try {
      const audio = new Audio(customUrl.trim());
      audio.volume = safeVol;
      await audio.play();
      return;
    } catch {
      // Fall through cleanly to synthesized brass bell
    }
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(0.45 * safeVol, now + 0.014);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.6);
  masterGain.connect(ctx.destination);

  // Brass temple bell partial ratios tuned near warm G4 (~392 Hz) for clear laptop audibility
  const fundamental = 392.0;
  const partials: ReadonlyArray<{ ratio: number; gain: number; decay: number }> = [
    { ratio: 1.0, gain: 0.78, decay: 4.3 },
    { ratio: 2.0, gain: 0.48, decay: 3.1 },
    { ratio: 2.756, gain: 0.28, decay: 2.2 },
    { ratio: 4.07, gain: 0.16, decay: 1.5 },
    { ratio: 5.4, gain: 0.09, decay: 1.0 },
  ];

  for (const partial of partials) {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(fundamental * partial.ratio, now);

    oscGain.gain.setValueAtTime(partial.gain, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);

    osc.connect(oscGain);
    oscGain.connect(masterGain);

    osc.start(now);
    osc.stop(now + partial.decay + 0.1);
  }
}

/**
 * Optional ultra-subtle wooden Tulsi bead tap tick (soft filtered impulse).
 */
export function playWoodBeadTick(volume = 0.25): void {
  if (typeof window === "undefined") return;
  const ctx = getOrCreateAudioContext();
  if (!ctx || ctx.state !== "running") return;

  const safeVol = Math.max(0, Math.min(1, volume));
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(210, now + 0.032);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.14 * safeVol, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.05);
}

/**
 * Safe mobile haptic pulse helper.
 */
export function triggerHaptic(pattern: number | number[]): void {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.vibrate !== "function"
  ) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Unsupported browser/device policy — ignore silently
  }
}

/**
 * Combined round-completion feedback: distinct vibration on supported phones
 * and a clear temple bell chime on laptops/desktops/phones.
 */
export function triggerRoundCompleteFeedback(options: {
  bellEnabled: boolean;
  hapticsEnabled: boolean;
  volume?: number;
  customBellUrl?: string;
}): void {
  if (options.bellEnabled) {
    void playTempleBell(options.volume ?? 0.85, options.customBellUrl);
  }
  if (options.hapticsEnabled) {
    triggerHaptic(ROUND_COMPLETE_HAPTIC_PATTERN);
  }
}
