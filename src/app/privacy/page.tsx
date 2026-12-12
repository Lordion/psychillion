import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Psychillion stores, and what it does not.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-10 sm:px-6">
      <Link
        href="/"
        className="text-xs uppercase tracking-[0.28em] text-slate-400 transition hover:text-cyan-200"
      >
        ← Psychillion
      </Link>

      <h1 className="mt-6 text-3xl font-semibold text-slate-50">Privacy</h1>

      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-300">
        <p>
          Psychillion has no accounts, no cookies and no third-party analytics.
          Nothing you type is sent to a server: answers are matched in your
          browser against the compiled pool.
        </p>
        <p>
          Your streaks, best depth and today&apos;s result are stored in your
          browser&apos;s <code className="text-cyan-200">localStorage</code>.
          Clearing site data erases them; they do not follow you to another
          device, and no one else can see them.
        </p>
        <p>
          The only network requests are for this site&apos;s own static files —
          the page, the pool and the icons. There is no leaderboard and no
          telemetry.
        </p>
        <p>
          Roster and pageview data come from Wikidata and Wikimedia, released
          under CC0. Psychillion is not affiliated with the Wikimedia
          Foundation.
        </p>
      </div>
    </main>
  );
}
