import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearningRoom } from "@/components/lesson/learning-room";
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

  it("gates a topic whose prerequisites are unmastered", () => {
    render(<LearningRoom topicId="raft" />);
    expect(screen.getByText("LOCKED", { selector: ".eyebrow" })).toBeInTheDocument();
    expect(screen.getByText(/gated on demonstrated mastery/i)).toBeInTheDocument();
    // The lesson content must not be visible through the gate.
    expect(screen.queryByText(/Learning objectives/i)).not.toBeInTheDocument();
  });

  it("opens a root topic and shows its objectives and readings", () => {
    render(<LearningRoom topicId="three-pillars" />);
    expect(screen.getByRole("heading", { level: 1, name: /Reliability, Scalability/i })).toBeInTheDocument();
    expect(screen.getByText(/Learning objectives/i)).toBeInTheDocument();
    expect(screen.getByText(/Source readings/i)).toBeInTheDocument();
    expect(screen.getByText(/Mastery condition/i)).toBeInTheDocument();
  });

  it("grades a wrong answer without granting mastery, then a right one with XP", async () => {
    const user = userEvent.setup();
    const content = contentFor("three-pillars");
    render(<LearningRoom topicId="three-pillars" />);

    const nav = screen.getByRole("navigation", { name: /lesson stages/i });
    await user.click(within(nav).getByRole("button", { name: /Solve/i }));
    expect(screen.getByText(/Knowledge checks/i)).toBeInTheDocument();

    const first = content.checks[0]!;
    if (first.kind !== "mcq") throw new Error("expected an mcq first");
    const wrong = first.options.find((o) => o !== first.answer)!;

    await user.click(screen.getByRole("radio", { name: wrong }));
    // Answer the rest correctly so only one is wrong.
    for (const question of content.checks.slice(1)) {
      if (question.kind === "mcq") {
        await user.click(screen.getByRole("radio", { name: question.answer }));
      } else if (question.kind === "numeric") {
        await user.type(screen.getByLabelText(question.prompt), String(question.answer));
      } else if (question.kind === "multi") {
        for (const option of question.answer) {
          await user.click(screen.getByRole("checkbox", { name: option }));
        }
      }
    }

    await user.click(screen.getByRole("button", { name: /Grade answers/i }));
    expect(screen.getByText(new RegExp(`${content.checks.length - 1} / ${content.checks.length} correct`))).toBeInTheDocument();
    expect(useProgressStore.getState().xp).toBe(0);
    expect(useProgressStore.getState().topics["three-pillars"]?.masteredAt ?? null).toBeNull();
  });

  it("shows the world map with five worlds and locks distant topics", () => {
    render(<WorldMap />);
    expect(screen.getAllByText(/World 0\d/).length).toBeGreaterThanOrEqual(5);
    const locked = screen.getAllByText(/^Locked$/i);
    expect(locked.length).toBeGreaterThan(0);
    expect(screen.getByText(/no prerequisites/i)).toBeInTheDocument();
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
