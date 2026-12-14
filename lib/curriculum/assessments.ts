import type { AssessmentDef } from "./types";

/**
 * The three mandatory syllabus checkpoints (preserved in substance, with the
 * ambiguity in each scenario made explicit), plus one boss per world.
 */
export const ASSESSMENTS: AssessmentDef[] = [
  // ────────────── Mandatory checkpoints (syllabus §7) ──────────────
  {
    id: "milestone-1-consistent-hashing",
    kind: "milestone",
    phase: "phase-2",
    title: "Milestone 1 · Consistent Hashing Implementation Mechanics",
    scenario:
      "Design a cache partitioning scheme for a high-traffic image serving infrastructure that minimizes key redistribution when cache nodes join or leave the pool.",
    requiredAnalysis: [
      "Compare standard hash mod N partitioning against a consistent hashing ring with virtual nodes.",
      "Calculate the percentage of keys that must move when scaling from N to N+1 servers under both schemes.",
      "Explain how virtual nodes reduce hot spots caused by non-uniform hash distributions — and why they cannot fix an individually hot key.",
    ],
    minPassScore: 0.7,
    requires: ["dynamo"],
    simulation: "hashing",
  },
  {
    id: "milestone-2-raft-failover",
    kind: "milestone",
    phase: "phase-3",
    title: "Milestone 2 · Replicated Consensus & Leader Failover",
    scenario:
      "A five-voter Raft cluster. Two followers lose contact with the leader. Establish what happens next — and note that losing contact with two of four followers is a 3 | 2 split in which the old leader still holds a majority.",
    requiredAnalysis: [
      "Distinguish a 3 | 2 split (leader keeps quorum) from a true 2 | 3 split (leader is in the minority).",
      "Explain why a leader in the minority cannot commit, in terms of vote counting rather than 'the network is down'.",
      "Explain how the majority partition elects a new leader in a higher term, and why the candidate must have an up-to-date log.",
      "Explain what happens to the old leader's uncommitted suffix when the partition heals, and why committed entries cannot be discarded.",
    ],
    minPassScore: 0.7,
    requires: ["raft"],
    simulation: "raft",
  },
  {
    id: "milestone-3-realtime-pipeline",
    kind: "milestone",
    phase: "phase-4",
    title: "Milestone 3 · End-to-End Real-Time Aggregation Pipeline",
    scenario:
      "Architect a real-time analytics engine processing 50,000 ad click events per second with sub-second dashboard updates and zero event loss.",
    requiredAnalysis: [
      "Map the ingestion path: Kafka partitions, a stream processor (Flink or Facebook Puma), and an in-memory key-value cache for the dashboard read path.",
      "Explain how idempotent processing, write-ahead logging and atomic checkpointing achieve effectively-once semantics across worker crashes.",
      "State the exact failure envelope in which 'zero loss' holds — which failures, and what happens outside it.",
    ],
    minPassScore: 0.7,
    requires: ["stream-processing"],
    simulation: "streams",
  },

  // ────────────── World bosses ──────────────
  {
    id: "boss-1-zero-to-millions",
    kind: "boss",
    phase: "phase-1",
    title: "Boss · Zero to Millions of Users",
    scenario:
      "Your monolith on one server just went viral: 10× traffic growth every week, 2,400 req/s at peak (1,800 reads, 600 writes), and a hard requirement that an accepted upload survives an app crash.",
    requiredAnalysis: [
      "Sequence the tiers: separate data tier → load balancer + stateless web tier → cache and read replicas → CDN → message queue → sharding. For each, name the bottleneck removed and the failure mode introduced.",
      "Size the app fleet so that any single node can fail at peak, and compute steady-state database operations per second.",
      "Justify where the /media routing decision is made and when an upload may be acknowledged.",
    ],
    minPassScore: 0.7,
    requires: ["cap-theorem", "encoding-evolution", "back-of-envelope", "availability-patterns"],
    simulation: "traffic",
  },
  {
    id: "boss-2-distributed-store",
    kind: "boss",
    phase: "phase-2",
    title: "Boss · Design a Planet-Scale Datastore",
    scenario:
      "A global shopping-cart service needs 99.99% write availability for cart mutations, but checkout must never sell the same last item twice. Design the storage layer and resolve the tension.",
    requiredAnalysis: [
      "Choose B-tree or LSM on the basis of the measured write path, and justify with read and write amplification rather than reputation.",
      "Resolve the split between cart availability (AP) and inventory correctness (CP) — these are different operations, not different systems.",
      "Specify partitioning with consistent hashing and virtual nodes, and state how a hot product skews the shard.",
    ],
    minPassScore: 0.7,
    requires: ["spanner"],
    simulation: "hashing",
  },
  {
    id: "boss-3-consensus-failover",
    kind: "boss",
    phase: "phase-3",
    title: "Boss · Survive the Partition",
    scenario:
      "Design the coordination layer for a metadata service that must never split-brain, then walk it through a leader partition and a healing event while writes are in flight.",
    requiredAnalysis: [
      "Justify single-leader replication with Raft over multi-leader or leaderless for this workload.",
      "Trace a full election: randomized timeout, term increment, self-vote, RequestVote with a log-freshness check, majority, AppendEntries.",
      "Prove safety: why a committed entry cannot be lost by a later leader, using the election restriction argument.",
    ],
    minPassScore: 0.7,
    requires: ["raft", "partitioning", "transactions"],
    simulation: "raft",
  },
  {
    id: "boss-4-realtime-pipeline",
    kind: "boss",
    phase: "phase-4",
    title: "Boss · Tame the Firehose",
    scenario:
      "A metrics platform ingests one million events per second and serves dashboards at p99 < 2 s. One worker may crash at any moment and may not corrupt an aggregate.",
    requiredAnalysis: [
      "Partition the log, size the consumer group, and explain where offsets are committed relative to the sink write.",
      "Describe the checkpoint contents required to restore stateful operators, and the replay that follows a crash.",
      "Hedge or micro-partition the read path, and state what each fix costs in backend load.",
    ],
    minPassScore: 0.7,
    requires: ["tail-latency"],
    simulation: "streams",
  },
  {
    id: "boss-5-final-architecture",
    kind: "boss",
    phase: "phase-5",
    title: "Final Boss · The Full Interview",
    scenario:
      "A timed four-step session on a production scenario: scope it, size it, design it, then defend it against a 10× traffic change and one arbitrary component failure.",
    requiredAnalysis: [
      "Document functional and non-functional requirements with numbers, then estimate QPS, storage and bandwidth.",
      "Produce an end-to-end architecture: routing, stateless tier, cache, asynchrony, partitioned and replicated data tier.",
      "Identify remaining single points of failure, define the SLO you would page on, and explain how the design absorbs 10× growth.",
    ],
    minPassScore: 0.75,
    requires: ["youtube-views", "industry-case-studies", "rate-limiter"],
    // The final boss combines the pipeline simulator (Milestone 3's model) with
    // the full interview write-up: sizing, design, and a defended failure mode.
    simulation: "streams",
  },
];

export const assessmentById = (id: string): AssessmentDef => {
  const assessment = ASSESSMENTS.find((a) => a.id === id);
  if (!assessment) throw new Error(`Unknown assessment: ${id}`);
  return assessment;
};

export const assessmentsByPhase = (phase: string): AssessmentDef[] =>
  ASSESSMENTS.filter((a) => a.phase === phase);
