import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { APP_CONFIG } from "@/lib/app-config";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Terms of Service for ${APP_CONFIG.name}.`,
};

export default function TermsPage() {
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
            Legal &amp; Guidelines
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink-primary">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs text-ink-muted">
            Last updated: December 30, 2026
          </p>

          <div className="divider-brass my-6" aria-hidden="true" />

          <div className="space-y-6 text-sm leading-relaxed text-ink-secondary">
            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                1. Acceptance of Terms
              </h2>
              <p className="mt-2">
                By accessing or using {APP_CONFIG.name} (as a website or
                installed web app), you agree to these simple Terms of Service.
                If you do not agree, please discontinue use.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                2. Devotional Purpose &amp; Honest Use
              </h2>
              <p className="mt-2">
                {APP_CONFIG.name} is offered freely for personal{" "}
                <em>sādhana</em>, study, and respectful community encouragement.
                Please record chanting rounds honestly, avoid automated abuse
                or spam, and treat shared spaces with reverence. Unusually large
                bulk entries may be held privately for review before appearing
                on public Sangha Boards.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                3. Accounts &amp; Security
              </h2>
              <p className="mt-2">
                If you sign in with Google or Email, you are responsible for
                keeping access to your account secure. You may stop using your
                account or sign out at any time.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                4. Intellectual Property &amp; External Scripture Links
              </h2>
              <p className="mt-2">
                {APP_CONFIG.name} does not host copyrighted translations,
                purports, or audio recordings. All{" "}
                <em>Bhagavad-gītā As It Is</em> verse links point directly to{" "}
                <a
                  href="https://vedabase.io/en/library/bg/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-temple-gold hover:underline"
                >
                  vedabase.io
                </a>
                . Your personal study notes remain yours.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                5. Availability &amp; Disclaimer
              </h2>
              <p className="mt-2">
                {APP_CONFIG.name} is provided &ldquo;as is&rdquo; without
                warranties of uninterrupted availability or error-free
                operation. We recommend keeping your own backups of irreplaceable
                personal notes.
              </p>
            </section>

            <section>
              <h2 className="font-display text-lg font-medium text-ink-primary">
                6. Contact &amp; Updates
              </h2>
              <p className="mt-2">
                We may update these terms as features evolve. Questions or
                requests can be shared via our{" "}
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
          </div>

          <div className="divider-brass my-6" aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
            <Link href="/privacy" className="text-temple-gold hover:underline">
              ← Read Privacy Policy
            </Link>
            <span>{APP_CONFIG.name}</span>
          </div>
        </article>
      </div>
    </main>
  );
}
