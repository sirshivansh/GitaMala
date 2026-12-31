"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  Calendar,
  Home,
  Moon,
  Share2,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";
import { AuthModal } from "@/components/AuthModal";
import { DailySummaryModal } from "@/components/DailySummaryModal";
import type { VerseProgressMap } from "@/components/GitaTrackerGrid";
import type { GitaMalaAccountState } from "@/hooks/useGitaMalaSession";

function PeacockCrestIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="rgb(var(--accent-teal) / 0.25)"
        stroke="rgb(var(--accent-gold))"
        strokeWidth="1.4"
      />
      <ellipse cx="16" cy="15" rx="6.5" ry="8.5" fill="rgb(var(--accent-cobalt))" />
      <ellipse cx="16" cy="16" rx="3" ry="4" fill="#0B132B" />
      <circle cx="14.7" cy="14.4" r="0.9" fill="#FFF3D6" />
    </svg>
  );
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/rooms", label: "Rooms" },
  { href: "/gita", label: "Gītā" },
  { href: "/calendar", label: "Calendar" },
  { href: "/sangha", label: "Sangha" },
] as const;

const MOBILE_NAV_ITEMS = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/studio", label: "Japa", Icon: Sparkles },
  { href: "/gita", label: "Gītā", Icon: BookOpen },
  { href: "/calendar", label: "Calendar", Icon: Calendar },
  { href: "/sangha", label: "Sangha", Icon: Award },
] as const;

export interface AppShellProps {
  session: GitaMalaAccountState;
  gitaProgress?: VerseProgressMap;
  externalShareOpen?: boolean;
  externalShareDate?: string;
  onCloseExternalShare?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  session,
  gitaProgress,
  externalShareOpen = false,
  externalShareDate,
  onCloseExternalShare,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [authOpen, setAuthOpen] = useState(false);
  const [localShareOpen, setLocalShareOpen] = useState(false);

  const shareOpen = externalShareOpen || localShareOpen;
  const closeShare = () => {
    setLocalShareOpen(false);
    onCloseExternalShare?.();
  };

  return (
    <div className="flex min-h-screen flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0">
      {/* Shared Top Navbar */}
      <header className="pt-safe sticky top-0 z-40 border-b border-temple-divider/80 bg-temple-walnut/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-3 sm:px-6 2xl:max-w-7xl">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <PeacockCrestIcon />
            <span className="font-display text-base font-semibold tracking-[0.04em] text-ink-primary sm:text-lg">
              {APP_CONFIG.name}
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 text-sm md:flex lg:gap-2"
            aria-label="Primary"
          >
            {DESKTOP_NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 transition-colors ${
                    isActive
                      ? "bg-temple-gold/15 font-medium text-temple-gold"
                      : "text-ink-secondary hover:text-temple-gold"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              aria-label={
                session.authUser
                  ? `Account: ${session.authUser.displayName}`
                  : "Sign in"
              }
              title={
                session.authUser
                  ? `Signed in as ${session.authUser.displayName}`
                  : "Sign in with Google or Email"
              }
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 px-2.5 text-xs font-medium text-ink-primary hover:border-temple-gold"
            >
              {session.authUser ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-temple-gold/20 font-display text-[11px] font-semibold text-temple-gold">
                  {session.authUser.displayName.charAt(0).toUpperCase()}
                </span>
              ) : (
                <User className="h-4 w-4 text-temple-gold" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLocalShareOpen(true)}
              aria-label="Share daily progress card"
              title="Share today's summary card"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 text-temple-gold hover:border-temple-gold"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={session.toggleTheme}
              aria-label={`Switch to ${
                session.theme === "dark"
                  ? "Sacred Parchment light"
                  : "Vrindavan Sandhya dark"
              } theme`}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-temple-divider bg-temple-rosewood/70 text-temple-gold hover:border-temple-gold"
            >
              {session.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link
              href="/studio"
              className="btn-pitambara hidden min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Chant Now
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-10 border-t border-temple-divider/70 px-4 py-7 text-center text-xs text-ink-muted">
        <p className="font-display tracking-[0.06em] text-ink-secondary">
          {APP_CONFIG.name}
        </p>
        <p className="mt-1">
          Verse references link to{" "}
          <a
            href="https://vedabase.io/en/library/bg/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-temple-gold hover:underline"
          >
            vedabase.io
          </a>
          .
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px]">
          <Link href="/rooms" className="transition-colors hover:text-temple-gold">
            Practice Rooms
          </Link>
          <span aria-hidden="true" className="text-temple-divider">
            ·
          </span>
          <Link href="/privacy" className="transition-colors hover:text-temple-gold">
            Privacy Policy
          </Link>
          <span aria-hidden="true" className="text-temple-divider">
            ·
          </span>
          <Link href="/terms" className="transition-colors hover:text-temple-gold">
            Terms of Service
          </Link>
        </div>
      </footer>

      {/* Mobile Bottom Tab Navigation — 5 balanced thumb targets + active state */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-temple-divider bg-temple-walnut/95 backdrop-blur-md md:hidden"
      >
        {MOBILE_NAV_ITEMS.map(({ href, label, Icon }) => {
          const isActive =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors active:bg-temple-elevated/60 ${
                isActive ? "text-temple-gold" : "text-ink-secondary"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </nav>

      <DailySummaryModal
        open={shareOpen}
        onClose={closeShare}
        initialDate={externalShareDate}
        serverTodayRounds={session.myTodayRounds}
        gitaProgress={gitaProgress}
        defaultTheme={session.theme}
        defaultName={session.myDisplayName}
        publicHandle={session.publicHandle}
        canSharePublicLink={!session.privateMode && session.publicCalendarEnabled}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={session.authUser}
        onAuthChanged={session.bumpRefresh}
      />
    </div>
  );
}
