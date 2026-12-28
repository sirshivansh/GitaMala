/**
 * GitaMala — Audio Helpers (Web Audio Temple Bell + Pitch Preservation)
 * Avoids bundling copyrighted binaries; synthesizes a gentle brass bell chime
 * when no external licensed bell URL is configured.
 */

export interface PitchPreservingAudioElement extends HTMLAudioElement {
  mozPreservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
}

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
 * Call inside a click/tap handler to unlock Web Audio on iOS Safari & Chrome.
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
 * Plays a gentle antique brass temple bell chime.
 * Uses `customUrl` when provided and reachable; otherwise synthesizes harmonics.
 */
export async function playTempleBell(
  volume = 0.65,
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
  masterGain.gain.exponentialRampToValueAtTime(0.28 * safeVol, now + 0.018);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);
  masterGain.connect(ctx.destination);

  // Brass temple bell partial ratios tuned near warm F4 (~349 Hz)
  const fundamental = 349.23;
  const partials: ReadonlyArray<{ ratio: number; gain: number; decay: number }> = [
    { ratio: 1.0, gain: 0.72, decay: 4.2 },
    { ratio: 2.0, gain: 0.42, decay: 3.1 },
    { ratio: 2.756, gain: 0.24, decay: 2.3 },
    { ratio: 4.07, gain: 0.14, decay: 1.6 },
    { ratio: 5.4, gain: 0.07, decay: 1.1 },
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
