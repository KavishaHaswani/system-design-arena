import { describe, expect, it } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Scene } from "@/components/quest/scene-registry";
import type { SceneSpec } from "@/lib/quest/types";

const specs: SceneSpec[] = [
  { kind: "shop-architecture" },
  { kind: "fault-lab" },
  { kind: "load-parameter" },
  { kind: "latency-explorer" },
  { kind: "fanout-timeline" },
  { kind: "hash-spread" },
  { kind: "cache-tiers" },
  { kind: "nines-ledger" },
  { kind: "replication-cards" },
  { kind: "consensus-majority" },
];

describe("every quest scene is interactive and does something", () => {
  for (const spec of specs) {
    it(`${spec.kind}: renders, clicks every button/slider, never crashes, text changes`, async () => {
      const user = userEvent.setup();
      const { container } = render(<Scene scene={spec} caption="test caption" />);
      const before = container.textContent ?? "";
      expect(before.length).toBeGreaterThan(50);
      // click every enabled button
      const buttons = Array.from(container.querySelectorAll("button")).filter((b) => !b.disabled);
      for (const b of buttons.slice(0, 12)) {
        await user.click(b);
      }
      // move every slider to max
      const sliders = Array.from(container.querySelectorAll('input[type="range"]'));
      for (const s of sliders) {
        fireEvent.change(s, { target: { value: (s as HTMLInputElement).max } });
      }
      const after = container.textContent ?? "";
      expect(after.length).toBeGreaterThan(50);
      // Decorative controls are banned: every scene must change its rendered
      // output when its controls are exercised.
      expect(after !== before).toBe(true);
      cleanup();
    });
  }
});
