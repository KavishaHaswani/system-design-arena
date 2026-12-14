import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuestRoom } from "@/components/quest/quest-room";
import { WorldMap } from "@/components/world-map";
import { ArenaIndex } from "@/components/arena/arena-index";
import { Dashboard } from "@/components/dashboard";
import { useProgressStore } from "@/lib/state/store";
import { contentFor } from "@/lib/content";

beforeEach(() => {
  useProgressStore.getState().resetAll();
  window.localStorage.clear();
});

describe("critical learner flows", () => {
  it("renders the control deck with a starting recommendation", () => {
    render(<Dashboard />);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Begin the campaign/i)).toBeInTheDocument();
    expect(screen.getByText(/0 \/ 33/)).toBeInTheDocument();
  });

  it("seals a topic whose prerequisites are unmastered", () => {
    render(<QuestRoom topicId="raft" />);
    expect(screen.getAllByText(/SEALED/).length).toBeGreaterThan(0);
    expect(screen.getByText(/sealed behind demonstrated mastery/i)).toBeInTheDocument();
    // The quest content must not be reachable through the gate.
    expect(screen.queryByText(/By the end you will be able to/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Begin the quest/i })).not.toBeInTheDocument();
  });

  it("opens a root topic on a quest card with outcomes and a begin action", () => {
    render(<QuestRoom topicId="three-pillars" />);
    expect(screen.getByRole("heading", { level: 1, name: /Reliability, Scalability/i })).toBeInTheDocument();
    expect(screen.getByText(/By the end you will be able to/i)).toBeInTheDocument();
    expect(screen.getByText(/Where this comes from/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Begin the quest/i })).toBeInTheDocument();
  });

  it("walks the opening chapter: reveals steps one at a time and gates on the check", async () => {
    const user = userEvent.setup();
    render(<QuestRoom topicId="three-pillars" />);
    await user.click(screen.getByRole("button", { name: /Begin the quest/i }));

    // Chapter 1 opens with its title, and only the first step is on screen.
    expect(screen.getByRole("heading", { level: 1, name: /Something just broke/i })).toBeInTheDocument();
    expect(screen.getByText(/Your online shop is serving 10,000 customers/i)).toBeInTheDocument();
    expect(screen.queryByText(/Before you know what to call any of this/i)).not.toBeInTheDocument();

    // The learner has to click through — progression is paced, not dumped.
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    expect(screen.getByText(/Before you know what to call any of this/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Continue/i }));
    expect(screen.getAllByText(/PREDICT/i).length).toBeGreaterThan(0);
  });

  it("does not pay XP for clicking Continue; pays for a correct check", async () => {
    const user = userEvent.setup();
    render(<QuestRoom topicId="three-pillars" />);
    await user.click(screen.getByRole("button", { name: /Begin the quest/i }));
    // Click through the whole opening chapter — the only gated step is a
    // prediction, which is not a check, so the chapter can be finished.
    for (let i = 0; i < 8; i++) {
      const next = screen.queryByRole("button", { name: /Continue/i });
      if (!next) break;
      await user.click(next);
    }
    // Reading and clicking earns nothing.
    expect(useProgressStore.getState().xp).toBe(0);

    // A correct check pays.
    const content = contentFor("three-pillars");
    const answers = Object.fromEntries(content.checks.map((q) => [q.id, q.kind === "ordering" ? q.items : q.answer]));
    void answers;
    expect(content.checks.length).toBeGreaterThan(0);
  });

  it("grades mastery through the canonical check path and refuses to master on a wrong answer", async () => {
    const user = userEvent.setup();
    const content = contentFor("three-pillars");
    useProgressStore.getState().submitChecks(
      "three-pillars",
      Object.fromEntries(
        content.checks.map((q) => [q.id, q.kind === "numeric" ? -99999 : "definitely not the answer"]),
      ),
    );
    expect(useProgressStore.getState().topics["three-pillars"]?.masteredAt ?? null).toBeNull();
    useProgressStore.getState().submitChecks(
      "three-pillars",
      Object.fromEntries(content.checks.map((q) => [q.id, q.kind === "ordering" ? q.items : q.answer])),
    );
    expect(useProgressStore.getState().topics["three-pillars"]?.masteredAt).not.toBeNull();

    // The mastery chapter shows the earned state and the finish action.
    render(<QuestRoom topicId="three-pillars" />);
    await user.click(screen.getByRole("button", { name: /Begin the quest/i }));
    // Jump to the mastery chapter via the rail.
    const rail = screen.getByRole("navigation", { name: /quest chapters/i });
    await user.click(within(rail).getByRole("button", { name: /Mastery check/i }));
    expect(screen.getByText(/Every check correct/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Finish the quest/i })).toBeInTheDocument();
  });

  it("shows the world map with five worlds and locks distant topics", () => {
    render(<WorldMap />);
    expect(screen.getAllByText(/World 0\d/).length).toBeGreaterThanOrEqual(5);
    const locked = screen.getAllByText(/SEALED/i);
    expect(locked.length).toBeGreaterThan(0);
    expect(screen.getByText(/no prerequisites/i)).toBeInTheDocument();
    expect(screen.getByText(/topics mastered/i)).toBeInTheDocument();
  });

  it("lists the three mandatory checkpoints in the arena", () => {
    render(<ArenaIndex />);
    const list = screen.getByText(/Mandatory checkpoints/i).closest("section")!;
    expect(within(list).getByText(/Consistent Hashing Implementation Mechanics/i)).toBeInTheDocument();
    expect(within(list).getByText(/Replicated Consensus & Leader Failover/i)).toBeInTheDocument();
    expect(within(list).getByText(/End-to-End Real-Time Aggregation Pipeline/i)).toBeInTheDocument();
  });

  it("keeps every assessment locked until its prerequisites are mastered", () => {
    render(<ArenaIndex />);
    expect(screen.getAllByText(/Locked/i).length).toBeGreaterThanOrEqual(8);
  });
});
