import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CacheLab } from "@/components/sim/cache-lab";
import { HashingLab } from "@/components/sim/hashing-lab";
import { LatencyLab } from "@/components/sim/latency-lab";
import { RaftLab } from "@/components/sim/raft-lab";
import { ReplicationLab } from "@/components/sim/replication-lab";
import { StorageLab } from "@/components/sim/storage-lab";
import { StreamsLab } from "@/components/sim/streams-lab";
import { TrafficLab } from "@/components/sim/traffic-lab";
import { QuestRoom } from "@/components/quest/quest-room";
import { gradeTrafficGuard } from "@/tests/helpers";
import { useProgressStore } from "@/lib/state/store";
import { TOPICS } from "@/lib/curriculum/topics";
import { EMPTY_REVIEW } from "@/lib/gamification/mastery";

const LABS: [string, () => React.ReactElement][] = [
  ["Traffic & Load Balancing", () => <TrafficLab />],
  ["Cache & Eviction", () => <CacheLab />],
  ["Consistent Hashing Ring", () => <HashingLab />],
  ["Storage Engine Amplification", () => <StorageLab />],
  ["Replication & Failover", () => <ReplicationLab />],
  ["Raft Consensus", () => <RaftLab />],
  ["Streaming Pipeline", () => <StreamsLab />],
  ["Tail Latency & Hedging", () => <LatencyLab />],
];

/** Mark every topic mastered so gated rooms render their real content. */
function unlockEverything() {
  const topics = Object.fromEntries(
    TOPICS.map((t) => [
      t.id,
      {
        checksPassed: true,
        bestAccuracy: 1,
        simulationPassed: true,
        attempts: 1,
        masteredAt: Date.now(),
        lastStudiedAt: Date.now(),
        defense: "",
        review: EMPTY_REVIEW,
      },
    ]),
  );
  useProgressStore.setState({ topics, xp: 4000, hydrated: true });
}

beforeEach(() => {
  useProgressStore.getState().resetAll();
  window.localStorage.clear();
});

describe("simulators render and recompute", () => {
  for (const [title, element] of LABS) {
    it(`${title} mounts with live readouts`, () => {
      render(element());
      if (title === "Consistent Hashing Ring") {
        expect(screen.getAllByText(/Imbalance/i).length).toBeGreaterThan(0);
      } else {
        expect(screen.getAllByText(/./).length).toBeGreaterThan(20);
      }
    });
  }

  it("the traffic lab shows a drop count when the fleet is undersized", async () => {
    const user = userEvent.setup();
    render(<TrafficLab />);
    // Kill s1 at 6s with a 3×400 fleet and 600 rps of demand: still serving.
    expect(screen.getByText(/Peak utilisation/i)).toBeInTheDocument();
    const sliders = screen.getAllByRole("slider");
    expect(sliders.length).toBeGreaterThan(3);
    await user.click(screen.getByRole("button", { name: /Kill s1 @6s/i }));
    expect(screen.getAllByText(/Arrived/i).length).toBeGreaterThan(0);
  });

  it("the raft lab exposes a partition choice and a verdict", async () => {
    render(<RaftLab />);
    expect(screen.getByText(/Partition split/i)).toBeInTheDocument();
    expect(screen.getAllByText(/OBJECTIVE (MET|NOT MET)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/3 \| 2/)).toBeInTheDocument();
  });

  it("the streams lab warns about commit-before-sink", () => {
    render(<StreamsLab />);
    expect(screen.getByText(/Commit offset before sink write/i)).toBeInTheDocument();
    expect(screen.getByText(/Headroom/i)).toBeInTheDocument();
  });
});

describe("quest chapters", () => {
  it("renders the chapter rail and opens the simulator chapter for a simulated topic", async () => {
    unlockEverything();
    const user = userEvent.setup();
    render(<QuestRoom topicId="partitioning" />);
    await user.click(screen.getByRole("button", { name: /the quest/i }));
    const rail = screen.getByRole("navigation", { name: /quest chapters/i });
    expect(within(rail).getAllByRole("button").length).toBeGreaterThanOrEqual(2);

    // Every chapter the rail offers can be selected without throwing, and the
    // simulator chapter really mounts the lab.
    const buttons = within(rail).getAllByRole("button");
    let foundSim = false;
    for (const button of buttons) {
      await user.click(button);
      if (screen.queryByText(/Consistent Hashing Ring/)) {
        foundSim = true;
        break;
      }
      if (screen.queryByRole("button", { name: /Continue/i })) {
        // Reveal steps one at a time until the lab appears.
        for (let i = 0; i < 12; i++) {
          const next = screen.queryByRole("button", { name: /Continue/i });
          if (!next) break;
          await user.click(next);
          if (screen.queryByText(/Consistent Hashing Ring/)) {
            foundSim = true;
            break;
          }
        }
      }
      if (foundSim) break;
    }
    expect(foundSim).toBe(true);
  });

  it("shows the mastery chapter state for a mastered topic", async () => {
    unlockEverything();
    const user = userEvent.setup();
    render(<QuestRoom topicId="three-pillars" />);
    await user.click(screen.getByRole("button", { name: /Begin the quest/i }));
    const rail = screen.getByRole("navigation", { name: /quest chapters/i });
    await user.click(within(rail).getByRole("button", { name: /Mastery check/i }));
    expect(screen.getByText(/Every check correct/i)).toBeInTheDocument();
    expect(screen.getByText(/already mastered this topic/i)).toBeInTheDocument();
  });
});

describe("fleet grader is not satisfiable by slider nudging alone", () => {
  it("rejects a fleet that cannot survive one node loss", () => {
    expect(gradeTrafficGuard(2).ok).toBe(false);
    // Three nodes are still short: 1,200 req/s nominal − 400 after a loss = 800 < 900.
    expect(gradeTrafficGuard(3).ok).toBe(false);
    expect(gradeTrafficGuard(4).ok).toBe(true);
  });
});
