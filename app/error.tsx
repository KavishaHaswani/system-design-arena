"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surfaced to the console rather than swallowed: a silent failure in a
    // learning tool is a correctness bug.
    console.error("Route error:", error);
  }, [error]);

  return (
    <div className="panel stack">
      <span className="eyebrow">RUNTIME ERROR</span>
      <h1 className="page-title">This view failed to render</h1>
      <p>
        Your saved progress is untouched — it lives in local storage and is read defensively, so a rendering fault cannot
        corrupt it. Retry the view; if it fails again, the message below is the detail.
      </p>
      <p className="warning">{error.message}</p>
      <div className="row">
        <button type="button" className="button" onClick={reset}>
          Retry
        </button>
        <Link href="/" className="button secondary">
          Back to the control deck
        </Link>
      </div>
    </div>
  );
}
