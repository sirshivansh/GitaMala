"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { syncGuestDataToSupabase } from "@/lib/sync-service";

const MEDITATIVE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface AuthUserInfo {
  id: string;
  email: string | null;
  displayName: string;
}

export interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUserInfo | null;
  onAuthChanged?: () => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.04l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.02H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.79-5.72-4.2H2.87v2.64A10 10 0 0 0 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.28 13.74A6.01 6.01 0 0 1 5.97 12c0-.6.11-1.18.31-1.74V7.62H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.38l3.21-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.06c1.5 0 2.84.52 3.9 1.52l2.92-2.92C17.06 2.99 14.76 2 12 2A10 10 0 0 0 2.87 7.62l3.41 2.64c.81-2.41 3.06-4.2 5.72-4.2z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  onClose,
  user,
  onAuthChanged,
}: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"magic" | "signin" | "signup">("magic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const supabase = getSupabaseBrowserClient();

  useEffect(() => {
    if (!open) return;
    setError(null);
    setMessage(null);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError("Supabase is not configured yet.");
      return;
    }
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}${window.location.pathname}`,
        },
      });
      if (oauthErr) {
        setError(
          oauthErr.message.toLowerCase().includes("provider")
            ? "Google login isn't enabled yet in Supabase Auth → Providers. Use Email login below for now, or turn on Google in Supabase."
            : oauthErr.message
        );
      }
    } catch {
      setError("Could not start Google sign-in.");
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured yet.");
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      if (authMode === "magic") {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: {
            emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
          },
        });
        if (otpErr) setError(otpErr.message);
        else {
          setMessage(
            `Sign-in link sent to ${cleanEmail}. Check your inbox (and spam folder) and tap the link.`
          );
        }
      } else if (authMode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${window.location.pathname}`,
          },
        });
        if (signUpErr) setError(signUpErr.message);
        else if (data.session) {
          await syncGuestDataToSupabase();
          onAuthChanged?.();
          setMessage("Account created and your saved progress is synced.");
        } else {
          setMessage(
            `Confirmation link sent to ${cleanEmail}. Confirm your email to finish signing in.`
          );
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) setError(signInErr.message);
        else {
          await syncGuestDataToSupabase();
          onAuthChanged?.();
          onClose();
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await syncGuestDataToSupabase();
      onAuthChanged?.();
      setMessage(
        res.syncedSessions > 0 || res.syncedVerses > 0
          ? `Synced ${res.syncedSessions} session(s) and ${res.syncedVerses} Gītā verse(s).`
          : "All local progress is already synced."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setBusy(true);
    try {
      await supabase.auth.signOut();
      onAuthChanged?.();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
              onClick={onClose}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.24, ease: MEDITATIVE_EASE }}
              className="surface-plaque pb-safe relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-y-contain rounded-t-3xl border-temple-brass/70 p-5 sm:rounded-2xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-temple-gold">
                    {APP_CONFIG.name} Account
                  </p>
                  <h2
                    id="auth-modal-title"
                    className="mt-0.5 font-display text-xl font-semibold text-ink-primary"
                  >
                    {user ? "Cloud Sync Active" : "Sign In to Save Forever"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sign in dialog"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider text-ink-secondary hover:border-temple-gold hover:text-ink-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {user ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl border border-temple-emerald/50 bg-temple-emerald/10 p-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-temple-emerald"
                        aria-hidden="true"
                      />
                      <span className="truncate">{user.displayName}</span>
                    </div>
                    {user.email && (
                      <p className="mt-1 truncate text-xs text-ink-secondary">
                        {user.email}
                      </p>
                    )}
                    <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                      Your rounds, naam japa, and Gītā notes stay saved on this
                      device and sync to your account.
                    </p>
                  </div>

                  {message && (
                    <p className="flex items-center gap-1.5 text-xs text-temple-emerald">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {message}
                    </p>
                  )}

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleManualSync()}
                      className="btn-pitambara inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${busy ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      />
                      Sync Local Data Now
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSignOut()}
                      className="btn-brass-ghost inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-medium text-ink-secondary disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : !supabase ? (
                <p className="mt-4 rounded-xl border border-temple-divider bg-temple-walnut/50 p-4 text-xs leading-relaxed text-ink-secondary">
                  Cloud login is not configured in this environment. Your
                  chanting and Gītā progress still save automatically on this
                  device.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Sign in with Google (Gmail) or Email so your chanting
                    history and Gītā study progress stay synced across devices.
                  </p>

                  {/* Primary Gmail / Google OAuth Button */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleSignIn()}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-temple-brass/70 bg-ink-primary px-4 text-xs font-semibold text-[#1A140F] transition-transform hover:-translate-y-[1px] disabled:opacity-60"
                  >
                    <GoogleIcon />
                    Continue with Google (Gmail)
                  </button>

                  <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                    <span className="h-px flex-1 bg-temple-divider" />
                    or with email
                    <span className="h-px flex-1 bg-temple-divider" />
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-temple-divider bg-temple-walnut/60 p-1">
                    {(
                      [
                        { key: "magic", label: "Magic Link" },
                        { key: "signin", label: "Password" },
                        { key: "signup", label: "Sign Up" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => {
                          setAuthMode(m.key);
                          setError(null);
                          setMessage(null);
                        }}
                        className={`min-h-[34px] rounded-lg px-2 text-xs font-medium transition-colors ${
                          authMode === m.key
                            ? "bg-temple-saffron text-temple-saffronInk"
                            : "text-ink-secondary hover:text-ink-primary"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleEmailSubmit} className="space-y-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-ink-secondary">
                        Email address
                      </span>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@gmail.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                      />
                    </label>

                    {authMode !== "magic" && (
                      <label className="block">
                        <span className="mb-1 block text-xs font-medium text-ink-secondary">
                          Password
                        </span>
                        <input
                          type="password"
                          required
                          minLength={6}
                          autoComplete={
                            authMode === "signup"
                              ? "new-password"
                              : "current-password"
                          }
                          placeholder="Minimum 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="min-h-[44px] w-full rounded-xl border border-temple-divider bg-temple-walnut/80 px-3 text-base text-ink-primary placeholder:text-ink-muted/60 focus:border-temple-gold focus:outline-none sm:text-sm"
                        />
                      </label>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="btn-pitambara inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      {busy
                        ? "Please wait…"
                        : authMode === "magic"
                        ? "Send One-Click Sign-In Link"
                        : authMode === "signup"
                        ? "Create Account"
                        : "Sign In"}
                    </button>
                  </form>

                  {error && (
                    <p className="rounded-xl border border-temple-vermilion/60 bg-temple-vermilion/15 p-3 text-xs leading-relaxed text-ink-primary">
                      {error}
                    </p>
                  )}

                  {message && (
                    <p className="rounded-xl border border-temple-emerald/60 bg-temple-emerald/15 p-3 text-xs leading-relaxed text-ink-primary">
                      {message}
                    </p>
                  )}

                  <p className="text-center text-[11px] leading-relaxed text-ink-muted">
                    By signing in, you agree to our{" "}
                    <Link
                      href="/terms"
                      onClick={onClose}
                      className="text-temple-gold hover:underline"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      href="/privacy"
                      onClick={onClose}
                      className="text-temple-gold hover:underline"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </p>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
