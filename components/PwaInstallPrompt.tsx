"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { Download, PlusSquare, Share, X } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

const DISMISS_KEY = "gitamala:pwa-install-dismissed-at";
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const AUTO_HIDE_MS = 7000; // Gently auto-dismiss after 7 seconds
const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function isAlreadyInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia?.("(display-mode: standalone)").matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return standaloneMedia || iosStandalone;
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showAndroidBanner, setShowAndroidBanner] = useState(false);
  const [showIosBanner, setShowIosBanner] = useState(false);
  const [installing, setInstalling] = useState(false);
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visible = showAndroidBanner || showIosBanner;

  const clearAutoHide = () => {
    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  };

  // Register lightweight service worker so mobile browsers enable native install prompts
  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Non-fatal: app still works normally without SW
        });
    }
  }, []);

  // Listen for Android / Chrome / Edge beforeinstallprompt, or show tasteful iOS guide
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isAlreadyInstalled() || wasRecentlyDismissed()) return;

    let iosTimer: ReturnType<typeof setTimeout> | null = null;

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setShowAndroidBanner(true);
    };

    const handleAppInstalled = () => {
      clearAutoHide();
      setShowAndroidBanner(false);
      setShowIosBanner(false);
      setDeferredPrompt(null);
      try {
        window.localStorage.removeItem(DISMISS_KEY);
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (isIosSafari()) {
      iosTimer = setTimeout(() => {
        if (!isAlreadyInstalled() && !wasRecentlyDismissed()) {
          setShowIosBanner(true);
        }
      }, 2200);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (iosTimer) clearTimeout(iosTimer);
      clearAutoHide();
    };
  }, []);

  // Auto-hide popup calmly after a few seconds so it never stays stuck on screen
  useEffect(() => {
    if (!visible) {
      clearAutoHide();
      return;
    }

    clearAutoHide();
    autoHideTimerRef.current = setTimeout(() => {
      setShowAndroidBanner(false);
      setShowIosBanner(false);
    }, AUTO_HIDE_MS);

    return clearAutoHide;
  }, [visible]);

  const dismiss = () => {
    clearAutoHide();
    setShowAndroidBanner(false);
    setShowIosBanner(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    clearAutoHide();
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setShowAndroidBanner(false);
      } else {
        dismiss();
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {visible && (
          <motion.aside
            role="dialog"
            aria-label={`Install ${APP_CONFIG.name} app`}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28, ease: MEDITATIVE_EASE }}
            onPointerDown={clearAutoHide}
            className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md md:bottom-5 md:left-auto md:right-5"
          >
            <div className="surface-plaque relative overflow-hidden rounded-2xl border-temple-brass/75 p-4 shadow-2xl">
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192.png"
                  alt=""
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-xl border border-temple-brass/50"
                  aria-hidden="true"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-semibold tracking-[0.03em] text-ink-primary">
                        Install {APP_CONFIG.name}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                        Full-screen daily japa &amp; Gītā study — works offline.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={dismiss}
                      aria-label="Dismiss install prompt"
                      className="inline-flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-temple-elevated hover:text-ink-primary"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {showAndroidBanner ? (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={installing}
                        onClick={() => void handleInstallClick()}
                        className="btn-pitambara inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        {installing ? "Opening…" : "Install App"}
                      </button>
                      <button
                        type="button"
                        onClick={dismiss}
                        className="btn-brass-ghost inline-flex min-h-[42px] items-center justify-center rounded-xl px-3.5 text-xs font-medium text-ink-secondary"
                      >
                        Not now
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-temple-divider bg-temple-walnut/60 px-3 py-2.5 text-[11px] leading-snug text-ink-secondary">
                      <span className="inline-flex items-center gap-1 font-medium text-temple-gold">
                        <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Share
                      </span>
                      <span aria-hidden="true">→</span>
                      <span className="inline-flex items-center gap-1 font-medium text-ink-primary">
                        <PlusSquare className="h-3.5 w-3.5 shrink-0 text-temple-gold" aria-hidden="true" />
                        Add to Home Screen
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Subtle golden auto-dismiss bar */}
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: AUTO_HIDE_MS / 1000, ease: "linear" }}
                style={{ transformOrigin: "left center" }}
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-temple-gold/70"
                aria-hidden="true"
              />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
