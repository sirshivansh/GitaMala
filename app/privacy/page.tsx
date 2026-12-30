import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `Privacy Policy for ${APP_CONFIG.name} — how your account, japa counts, and Bhagavad-gita study data are handled.`,
};

export default function PrivacyPage() {
  return (
    <main className="pt-safe pb-safe min-h-[100dvh] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-temple-gold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {APP_CONFIG.name}
        </Link>

        <article className="surface-plaque mt-4 rounded-2xl border-temple-brass/60 p-6 sm:p-8">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-temple-gold">
            Legal &amp; Privacy
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink-primary">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-ink-muted">
            Last updated: December 30, 2026
          </p>

          <div className="divider-brass my-6" aria-hidden="true" />

          <div className="space-y-6 text-sm leading-relaxed text-ink-secondary">
            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                1. Overview
              </h2>
              <p className="mt-2">
                {APP_CONFIG.name} is a devotional companion for daily{" "}
                <em>japa</em>, <em>Bhagavad-gītā As It Is</em> study tracking,
                and shareable daily progress cards. We respect your privacy and
                collect only the minimum information needed for the features you
                choose to use.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                2. Information We Collect
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  <strong className="text-ink-primary">Guest / Offline Use:</strong>{" "}
                  You can use {APP_CONFIG.name} without creating an account.
                  Your chanting counts, preferences, bookmarks, and notes are
                  stored solely in your browser&apos;s local storage on your
                  device.
                </li>
                <li>
                  <strong className="text-ink-primary">
                    Account Sign-In (Google / Email):
                  </strong>{" "}
                  If you sign in using Google OAuth or Email, we receive your
                  email address, basic display name, and optional profile photo
                  URL solely to authenticate you and sync your progress across
                  devices.
                </li>
                <li>
                  <strong className="text-ink-primary">Practice Data:</strong>{" "}
                  When signed in, rounds chanted, study statuses, bookmarks,
                  personal verse notes, and optional session notes are stored in
                  your private account records.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                3. How Your Information Is Used
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>To save and restore your japa rounds and Gītā progress.</li>
                <li>
                  To generate your daily summary card locally in your browser
                  (images are generated client-side and are not uploaded to our
                  servers).
                </li>
                <li>
                  To show community totals or Sangha Boards only if you do not
                  enable <strong>Personal Devotional Mode</strong>.
                </li>
                <li>
                  We never sell, rent, or trade your personal information or use
                  it for advertising.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                4. Privacy Controls &amp; Your Notes
              </h2>
              <p className="mt-2">
                Your personal Gītā reflection notes are strictly private to your
                account via database Row Level Security (RLS). Enabling{" "}
                <strong>Personal Devotional Mode</strong> inside the Japa Studio
                hides your name and rank from public leaderboards.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                5. Third-Party Services &amp; Links
              </h2>
              <p className="mt-2">
                {APP_CONFIG.name} uses <strong>Supabase</strong> for optional
                authentication and database storage, <strong>Google OAuth</strong>{" "}
                if you choose to sign in with Google, and{" "}
                <strong>Vercel</strong> for hosting. Verse reference links open
                externally on{" "}
                <a
                  href="https://vedabase.io/en/library/bg/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-temple-gold hover:underline"
                >
                  vedabase.io
                </a>
                , which has its own privacy policy.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                6. Data Retention &amp; Deletion
              </h2>
              <p className="mt-2">
                You may delete individual chanting entries directly inside the
                Log Your Chanting dialog, clear browser storage to remove local
                data, or sign out at any time. To request deletion of your
                cloud account and all associated records, please open an issue
                on our{" "}
                <a
                  href="https://github.com/sirshivansh/GitaMala"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-temple-gold hover:underline"
                >
                  GitHub repository
                </a>
                .
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                7. Updates to This Policy
              </h2>
              <p className="mt-2">
                We may update this Privacy Policy as {APP_CONFIG.name} evolves.
                Changes will be posted on this page with an updated date.
              </p>
            </section>
          </div>

          <div className="divider-brass my-6" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
            <Link href="/terms" className="text-temple-gold hover:underline">
              Read Terms of Service →
            </Link>
            <span>{APP_CONFIG.name}</span>
          </div>
        </article>
      </div>
    </main>
  );
}
