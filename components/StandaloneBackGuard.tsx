"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function isStandaloneApp(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia =
    window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return standaloneMedia || iosStandalone;
}

/**
 * Installed-app (PWA) back-button guard.
 *
 * - Regular browser website: completely inactive (normal browser back works).
 * - Installed standalone app:
 *   - Sub-pages (/studio, etc.) navigate back to the previous page normally.
 *   - On the home screen (/), pressing hardware/gesture Back asks
 *     "Exit GitaMala?" instead of closing the app abruptly.
 */
export function StandaloneBackGuard() {
  const pathname = usePathname();
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const guardArmedRef = useRef(false);
  const allowingExitRef = useRef(false);

  useEffect(() => {
    if (!isStandaloneApp()) return;
    if (pathname !== "/") {
      guardArmedRef.current = false;
      setShowExitConfirm(false);
      return;
    }

    const armGuard = () => {
      if (guardArmedRef.current) return;
      try {
        window.history.pushState(
          { gitamalaExitGuard: true },
          "",
          window.location.href
        );
        guardArmedRef.current = true;
      } catch {
        // Ignore History API restrictions
      }
    };

    armGuard();

    const handlePopState = () => {
      if (allowingExitRef.current) return;
      if (window.location.pathname !== "/") return;

      // User pressed Back while on the app home screen — show confirmation
      guardArmedRef.current = false;
      setShowExitConfirm(true);
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [pathname]);

  const handleStay = () => {
    setShowExitConfirm(false);
    try {
      window.history.pushState(
        { gitamalaExitGuard: true },
        "",
        window.location.href
      );
      guardArmedRef.current = true;
    } catch {
      // Ignore
    }
  };

  const handleExit = () => {
    allowingExitRef.current = true;
    setShowExitConfirm(false);
    try {
      window.close();
    } catch {
      // Some mobile WebViews ignore window.close(); fall through to history.back()
    }
    setTimeout(() => {
      window.history.back();
    }, 60);
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {showExitConfirm && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-5"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="exit-app-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
              onClick={handleStay}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.22, ease: MEDITATIVE_EASE }}
              className="surface-plaque relative z-10 w-full max-w-xs rounded-2xl border-temple-brass/70 p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-temple-brass/60 bg-temple-walnut/60 text-temple-gold">
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2
                id="exit-app-title"
                className="font-display text-lg font-semibold text-ink-primary"
              >
                Exit {APP_CONFIG.name}?
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                Your japa counts and Gītā progress are saved safely.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleStay}
                  className="btn-pitambara min-h-[44px] rounded-xl px-4 text-xs font-semibold"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="btn-brass-ghost min-h-[44px] rounded-xl px-4 text-xs font-medium text-ink-secondary"
                >
                  Exit
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
