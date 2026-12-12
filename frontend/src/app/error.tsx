"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg space-y-5 p-8 text-center" role="alert">
      <h1 className="text-2xl">Couldn’t open this page</h1>
      <p className="text-muted">Check your connection and try again.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button className="hb-button" onClick={reset}>
          Try again
        </button>
        <Link className="hb-secondary" href="/">
          Return to HeartBox
        </Link>
      </div>
    </div>
  );
}
