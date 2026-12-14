import type { PhaseDef } from "./types";

export const PHASES: PhaseDef[] = [
  {
    id: "phase-1",
    order: 1,
    title: "Foundations of Scalability & System Trade-offs",
    subtitle:
      "Vocabulary, quantitative reasoning, and the architectural patterns that every later world assumes you can defend.",
    accent: "#4fe0c0",
    outcome:
      "You can take a single-server application, measure it honestly, and justify every tier you add to it.",
    bossId: "boss-1-zero-to-millions",
  },
  {
    id: "phase-2",
    order: 2,
    title: "Storage Engine Mechanics & Distributed Storage",
    subtitle:
      "How bytes actually reach disk, and how four landmark papers partitioned petabytes across commodity machines.",
    accent: "#a99bff",
    outcome:
      "You can choose a storage engine and a partition layout from a workload description, and say what it will cost.",
    bossId: "boss-2-distributed-store",
  },
  {
    id: "phase-3",
    order: 3,
    title: "Replication, Partitioning & Consensus Protocols",
    subtitle:
      "Replica topologies, causal ordering without wall clocks, and the algorithms that prevent split brain.",
    accent: "#6fb7f5",
    outcome:
      "You can trace a leader failure through Raft and explain, step by step, why committed data survives.",
    bossId: "boss-3-consensus-failover",
  },
  {
    id: "phase-4",
    order: 4,
    title: "Batch Processing, Real-Time Streams & Tail Latency",
    subtitle:
      "Bounded and unbounded data, the append-only log as a unifying primitive, and why p99 destroys fan-out architectures.",
    accent: "#f5b76a",
    outcome:
      "You can design a pipeline that loses no acknowledged event and state exactly where its guarantee ends.",
    bossId: "boss-4-realtime-pipeline",
  },
  {
    id: "phase-5",
    order: 5,
    title: "Interview Framework & Production Case Studies",
    subtitle:
      "Turning primitives into a timed design narrative, plus the microservice patterns real systems use to stay consistent.",
    accent: "#f0819c",
    outcome:
      "You can scope, size, design and defend a production system under time pressure and a failure scenario.",
    bossId: "boss-5-final-architecture",
  },
];

export const phaseById = (id: string): PhaseDef => {
  const phase = PHASES.find((p) => p.id === id);
  if (!phase) throw new Error(`Unknown phase: ${id}`);
  return phase;
};
