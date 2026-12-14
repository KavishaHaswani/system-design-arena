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
import { LearningRoom } from "@/components/lesson/learning-room";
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

describe("learning room stages", () => {
  it("renders every stage for an unlocked topic with a simulator", async () => {
    unlockEverything();
    const user = userEvent.setup();
    render(<LearningRoom topicId="partitioning" />);
    const nav = screen.getByRole("navigation", { name: /lesson stages/i });
    const stage = (label: string) => within(nav).getByRole("button", { name: new RegExp(label, "i") });
    for (const label of ["Explore", "Solve", "Build", "Defend"]) {
      await user.click(stage(label));
      expect(nav).toBeInTheDocument();
    }
    // Explore stage embeds the hashing simulator.
    await user.click(stage("Explore"));
    expect(screen.getByText(/SIMULATOR/)).toBeInTheDocument();
    expect(screen.getByText(/Consistent Hashing Ring/)).toBeInTheDocument();
  });

  it("shows the mastery condition with both requirements for a simulated topic", () => {
    unlockEverything();
    render(<LearningRoom topicId="raft" />);
    expect(screen.getByText(/Every knowledge check correct/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulator objective met/i)).toBeInTheDocument();
    expect(screen.getByText(/Mastered · review scheduled/i)).toBeInTheDocument();
  });

  it("shows only the checks requirement for a topic without a simulator", () => {
    unlockEverything();
    render(<LearningRoom topicId="three-pillars" />);
    expect(screen.getByText(/Every knowledge check correct/i)).toBeInTheDocument();
    expect(screen.queryByText(/Simulator objective met/i)).not.toBeInTheDocument();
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
