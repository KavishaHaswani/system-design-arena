"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useProgressStore } from "@/lib/state/store";

/**
 * Shows the most recent mastery award, then clears itself.
 *
 * The toast is driven by `lastAward` in the store, which is only ever set on a
 * real mastery transition or a first assessment pass. It cannot be triggered by
 * navigation.
 */
export function AwardToast() {
  const award = useProgressStore((s) => s.lastAward);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!award) return;
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 4200);
    return () => window.clearTimeout(timer);
  }, [award?.at, award]);

  if (!award || !visible) return null;

  return (
    <div className="toast" role="status" aria-live="polite">
      <Sparkles size={18} style={{ color: "var(--mint)" }} aria-hidden="true" />
      <div>
        <strong>+{award.xp} XP</strong>
        <small>{award.label}</small>
      </div>
    </div>
  );
}
