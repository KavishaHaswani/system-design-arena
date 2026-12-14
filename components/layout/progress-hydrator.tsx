"use client";

import { useEffect } from "react";
import { useProgressStore } from "@/lib/state/store";

/**
 * Completes store hydration and keeps an approximate record of focused study
 * time (used on the profile page).
 *
 * Study time only accrues while the tab is visible, the window has focus, and
 * there has been input within the last two minutes — an idle tab left open
 * overnight should not inflate the number.
 */
export function ProgressHydrator() {
  const setHydrated = useProgressStore((s) => s.setHydrated);
  const hydrated = useProgressStore((s) => s.hydrated);

  useEffect(() => {
    if (!useProgressStore.getState().hydrated) setHydrated();
  }, [setHydrated]);

  useEffect(() => {
    if (!hydrated) return;
    let lastInput = Date.now();

    const onInput = () => {
      lastInput = Date.now();
    };
    window.addEventListener("pointerdown", onInput, { passive: true });
    window.addEventListener("keydown", onInput);

    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible" || !document.hasFocus()) return;
      if (Date.now() - lastInput > 120_000) return;
      const state = useProgressStore.getState();
      useProgressStore.setState({ activeSeconds: state.activeSeconds + 15 });
    }, 15_000);

    return () => {
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.clearInterval(interval);
    };
  }, [hydrated]);

  return null;
}

/** Inline storage warning, rendered inside a page rather than globally. */
export function StorageWarning() {
  const warning = useProgressStore((s) => s.storageWarning);
  const clear = useProgressStore((s) => s.setStorageWarning);
  if (!warning) return null;
  return (
    <p className="warning" role="alert">
      {warning}{" "}
      <button type="button" className="text-link" onClick={() => clear(null)}>
        Dismiss
      </button>
    </p>
  );
}
