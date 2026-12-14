import type { PhaseId, TopicDef } from "./types";

/**
 * The full five-phase graph. Ordering follows the syllabus exactly; the only
 * freedom taken is *within* a phase, where topics fan out from a prerequisite.
 *
 * `prereqs` is a hard gate: a topic is available only when every prerequisite is
 * mastered (lesson + checks + simulation objective), not when it is merely read.
 */
export const TOPICS: TopicDef[] = [
  // ───────────────────────────── PHASE 1 ─────────────────────────────
  {
    id: "three-pillars",
    phase: "phase-1",
    title: "Reliability, Scalability & Maintainability",
    summary:
      "Faults versus failures, correlated software bugs, human error, and why load must be described with parameters specific to the system.",
    baseXp: 90,
    prereqs: [],
    simulation: null,
    map: { x: 12, y: 50 },
    readings: ["ddia-1", "sdp"],
  },
  {
    id: "latency-throughput",
    phase: "phase-1",
    title: "Latency, Throughput & Percentiles",
    summary:
      "Response time versus throughput, nearest-rank percentiles, tail amplification under fan-out, and the latency numbers worth memorising.",
    baseXp: 120,
    prereqs: ["three-pillars"],
    simulation: "latency",
    map: { x: 30, y: 24 },
    readings: ["ddia-1", "sdp", "sdi-2"],
  },
  {
    id: "back-of-envelope",
    phase: "phase-1",
    title: "Back-of-the-Envelope Estimation",
    summary:
      "Powers of two, QPS from DAU, peak multipliers, storage with retention and replication, cache sizing, and the nines as downtime budgets.",
    baseXp: 120,
    prereqs: ["latency-throughput"],
    simulation: null,
    map: { x: 47, y: 11 },
    readings: ["sdi-2", "sdp"],
  },
  {
    id: "data-models",
    phase: "phase-1",
    title: "Data Models & Query Languages",
    summary:
      "Relational versus document versus graph, schema-on-write versus schema-on-read, and why declarative querying beat handwritten access paths.",
    baseXp: 110,
    prereqs: ["three-pillars"],
    simulation: null,
    map: { x: 30, y: 74 },
    readings: ["ddia-2"],
  },
  {
    id: "encoding-evolution",
    phase: "phase-1",
    title: "Encoding & Schema Evolution",
    summary:
      "JSON's numeric limits, Protobuf field tags, Avro writer/reader schema resolution, and the two directions of compatibility in three dataflows.",
    baseXp: 115,
    prereqs: ["data-models"],
    simulation: null,
    map: { x: 46, y: 90 },
    readings: ["ddia-4"],
  },
  {
    id: "scaling-models",
    phase: "phase-1",
    title: "Vertical vs Horizontal Scaling",
    summary:
      "Scale-up ceilings, single points of failure, stateless web tiers, shared session stores and auto-scaling.",
    baseXp: 110,
    prereqs: ["latency-throughput"],
    simulation: "traffic",
    map: { x: 47, y: 40 },
    readings: ["sdi-1", "sdp"],
  },
  {
    id: "load-balancing",
    phase: "phase-1",
    title: "Load Balancing: Layer 4 vs Layer 7",
    summary:
      "Transport versus application routing, content-aware dispatch, health checks, and the failover patterns each one enables.",
    baseXp: 120,
    prereqs: ["scaling-models"],
    simulation: "traffic",
    map: { x: 63, y: 29 },
    readings: ["sdi-1", "sdp"],
  },
  {
    id: "caching-strategies",
    phase: "phase-1",
    title: "Caching Strategies",
    summary:
      "Cache-aside, write-through, write-behind and refresh-ahead; LRU/LFU/FIFO; invalidation races and what a TTL actually guarantees.",
    baseXp: 130,
    prereqs: ["scaling-models"],
    simulation: "cache",
    map: { x: 63, y: 57 },
    readings: ["sdi-1", "sdp"],
  },
  {
    id: "availability-patterns",
    phase: "phase-1",
    title: "Availability Patterns & the Nines",
    summary:
      "Active-passive versus active-active, heartbeat failover, sequential and parallel availability math, and downtime budgets.",
    baseXp: 110,
    prereqs: ["scaling-models"],
    simulation: null,
    map: { x: 63, y: 82 },
    readings: ["sdp", "sdi-2"],
  },
  {
    id: "cap-theorem",
    phase: "phase-1",
    title: "CAP Theorem & Consistency Spectrum",
    summary:
      "What CAP actually constrains during a partition, why a quick error is not availability, and how strong, eventual and weak consistency differ.",
    baseXp: 135,
    prereqs: ["load-balancing", "caching-strategies"],
    simulation: null,
    map: { x: 82, y: 43 },
    readings: ["sdp", "ddia-9"],
  },

  // ───────────────────────────── PHASE 2 ─────────────────────────────
  {
    id: "storage-engines",
    phase: "phase-2",
    title: "Storage Engines: B-Trees, LSM-Trees & Columnar",
    summary:
      "In-place page updates versus append-only sorted files, memtables, SSTables, compaction, read/write amplification, and OLTP versus OLAP layout.",
    baseXp: 160,
    prereqs: ["cap-theorem"],
    simulation: "storage",
    map: { x: 16, y: 50 },
    readings: ["ddia-3"],
  },
  {
    id: "gfs",
    phase: "phase-2",
    title: "The Google File System",
    summary:
      "Single master, 64 MB chunks, three-way replication, record append, and why the design targets commodity failure rather than reliability.",
    baseXp: 150,
    prereqs: ["storage-engines"],
    simulation: null,
    map: { x: 35, y: 26 },
    readings: ["gfs"],
  },
  {
    id: "bigtable",
    phase: "phase-2",
    title: "Bigtable: Sparse Distributed Sorted Map",
    summary:
      "The (rowkey, columnkey, timestamp) map, commit log and memtable writes, SSTables over GFS, tablet splitting, and Chubby bootstrap.",
    baseXp: 155,
    prereqs: ["gfs"],
    simulation: null,
    map: { x: 54, y: 15 },
    readings: ["bigtable", "chubby"],
  },
  {
    id: "dynamo",
    phase: "phase-2",
    title: "Dynamo: Availability Over Consistency",
    summary:
      "Consistent hashing with virtual nodes, quorum tuning, vector clocks, sloppy quorum and hinted handoff — write availability as a design choice.",
    baseXp: 170,
    prereqs: ["storage-engines"],
    simulation: "hashing",
    map: { x: 35, y: 76 },
    readings: ["dynamo", "sdi-5"],
    checkpoint: "m1",
  },
  {
    id: "spanner",
    phase: "phase-2",
    title: "Spanner & TrueTime",
    summary:
      "Bounded clock uncertainty, commit-wait, externally consistent transactions, and what it costs to buy consistency with hardware.",
    baseXp: 175,
    prereqs: ["bigtable", "dynamo"],
    simulation: null,
    map: { x: 74, y: 44 },
    readings: ["spanner"],
  },

  // ───────────────────────────── PHASE 3 ─────────────────────────────
  {
    id: "replication",
    phase: "phase-3",
    title: "Replication Topologies & Session Guarantees",
    summary:
      "Single-leader, multi-leader and leaderless; synchronous versus asynchronous acknowledgement; replication lag and the anomalies it creates.",
    baseXp: 160,
    prereqs: ["spanner"],
    simulation: "replication",
    map: { x: 16, y: 50 },
    readings: ["ddia-5"],
  },
  {
    id: "partitioning",
    phase: "phase-3",
    title: "Partitioning & Rebalancing",
    summary:
      "Key-range versus hash sharding, hot keys, routing tiers, and how to move a shard without dropping traffic.",
    baseXp: 150,
    prereqs: ["replication"],
    simulation: "hashing",
    map: { x: 33, y: 24 },
    readings: ["ddia-6", "sdi-5"],
  },
  {
    id: "transactions",
    phase: "phase-3",
    title: "Transactions & Isolation",
    summary:
      "Isolation levels by the anomaly each permits, two-phase commit, and why a dead coordinator blocks its participants.",
    baseXp: 155,
    prereqs: ["replication"],
    simulation: null,
    map: { x: 33, y: 76 },
    readings: ["ddia-7"],
  },
  {
    id: "distributed-trouble",
    phase: "phase-3",
    title: "The Trouble with Distributed Systems",
    summary:
      "Unbounded network delay, process pauses, clock drift and silent corruption — the failure model every consensus argument assumes.",
    baseXp: 155,
    prereqs: ["replication"],
    simulation: null,
    map: { x: 51, y: 50 },
    readings: ["ddia-8"],
  },
  {
    id: "logical-clocks",
    phase: "phase-3",
    title: "Logical Clocks & Happened-Before",
    summary:
      "Lamport's happened-before relation, causal ordering without wall clocks, vector clocks, and total order broadcast.",
    baseXp: 165,
    prereqs: ["distributed-trouble"],
    simulation: null,
    map: { x: 68, y: 28 },
    readings: ["lamport78", "ddia-9"],
  },
  {
    id: "consensus-foundations",
    phase: "phase-3",
    title: "Consensus, Paxos & Chubby",
    summary:
      "Linearizability as an operational property, the majority rule, Paxos as used behind a lock service, and fencing tokens.",
    baseXp: 175,
    prereqs: ["logical-clocks"],
    simulation: null,
    map: { x: 68, y: 73 },
    readings: ["ddia-9", "chubby"],
  },
  {
    id: "raft",
    phase: "phase-3",
    title: "Raft: Elections, Terms & Log Replication",
    summary:
      "Timeout-driven elections, RequestVote and AppendEntries, the current-term commit rule, and leader completeness.",
    baseXp: 200,
    prereqs: ["consensus-foundations"],
    simulation: "raft",
    map: { x: 87, y: 50 },
    readings: ["raft", "ddia-9"],
    checkpoint: "m2",
  },

  // ───────────────────────────── PHASE 4 ─────────────────────────────
  {
    id: "batch-processing",
    phase: "phase-4",
    title: "Batch Processing & MapReduce",
    summary:
      "Map, shuffle and reduce; input locality; task re-execution on replicated splits; stragglers versus failures.",
    baseXp: 150,
    prereqs: ["partitioning"],
    simulation: null,
    map: { x: 14, y: 50 },
    readings: ["mapreduce", "ddia-10"],
  },
  {
    id: "the-log-kafka",
    phase: "phase-4",
    title: "The Log & Kafka",
    summary:
      "The append-only log as a unifying primitive, partitions and keys, client-owned offsets, replay and backpressure.",
    baseXp: 170,
    prereqs: ["batch-processing"],
    simulation: "streams",
    map: { x: 36, y: 29 },
    readings: ["kafka", "the-log", "ddia-11"],
  },
  {
    id: "stream-processing",
    phase: "phase-4",
    title: "Real-Time Stream Processing",
    summary:
      "Stateful operators, event time versus processing time, checkpoints, and Facebook's Puma / Swift / Stylus split.",
    baseXp: 165,
    prereqs: ["the-log-kafka"],
    simulation: "streams",
    map: { x: 58, y: 17 },
    readings: ["facebook-realtime", "ddia-11"],
    checkpoint: "m3",
  },
  {
    id: "tail-latency",
    phase: "phase-4",
    title: "The Tail at Scale",
    summary:
      "Why p99 compounds across fan-out, request hedging and tied requests, micro-partitioning, and the cost of every fix.",
    baseXp: 170,
    prereqs: ["stream-processing"],
    simulation: "latency",
    map: { x: 80, y: 44 },
    readings: ["tail-at-scale", "ddia-12"],
  },

  // ───────────────────────────── PHASE 5 ─────────────────────────────
  {
    id: "interview-framework",
    phase: "phase-5",
    title: "The Four-Step Design Framework",
    summary:
      "Scope, high-level design, deep dive, wrap-up — with a time budget for each and the checklist to self-review against.",
    baseXp: 145,
    prereqs: ["tail-latency"],
    simulation: null,
    map: { x: 14, y: 50 },
    readings: ["sdi-3"],
  },
  {
    id: "rate-limiter",
    phase: "phase-5",
    title: "Design a Rate Limiter",
    summary:
      "Token bucket versus sliding window, distributed counters in Redis, and the failure policy when the limiter's own dependency dies.",
    baseXp: 145,
    prereqs: ["interview-framework"],
    simulation: null,
    map: { x: 33, y: 25 },
    readings: ["sdi-4"],
  },
  {
    id: "consistent-hashing-design",
    phase: "phase-5",
    title: "Consistent Hashing in a Design",
    summary:
      "Applying rings and virtual nodes to cache partitioning, shard routing and online resharding under real skew.",
    baseXp: 150,
    prereqs: ["interview-framework"],
    simulation: "hashing",
    map: { x: 33, y: 76 },
    readings: ["sdi-5", "dynamo"],
  },
  {
    id: "kv-store-design",
    phase: "phase-5",
    title: "Design a Key-Value Store",
    summary:
      "Partitioning, replication and quorum tuning composed into one system, and the read or write path that breaks it.",
    baseXp: 160,
    prereqs: ["consistent-hashing-design"],
    simulation: null,
    map: { x: 54, y: 56 },
    readings: ["sdi-6"],
  },
  {
    id: "youtube-views",
    phase: "phase-5",
    title: "Design the YouTube Views Counter",
    summary:
      "Asynchronous ingestion, in-memory pre-aggregation, periodic durable flushes, and an audit path that reconciles raw events with totals.",
    baseXp: 170,
    prereqs: ["kv-store-design"],
    simulation: "streams",
    map: { x: 73, y: 28 },
    readings: ["sdi-14", "youtube-views"],
  },
  {
    id: "microservices-patterns",
    phase: "phase-5",
    title: "Saga, CQRS & Transactional Outbox",
    summary:
      "Distributed consistency without two-phase commit: compensation, read projections, and atomically publishing an event with a local write.",
    baseXp: 170,
    prereqs: ["interview-framework"],
    simulation: null,
    map: { x: 56, y: 86 },
    readings: ["microservices-io"],
  },
  {
    id: "industry-case-studies",
    phase: "phase-5",
    title: "Uber, Netflix & AWS Architectures",
    summary:
      "H3 geospatial indexing, CDN routing and chaos engineering, the Well-Architected pillars, and observability as a design input.",
    baseXp: 160,
    prereqs: ["microservices-patterns"],
    simulation: null,
    map: { x: 79, y: 70 },
    readings: ["uber", "netflix", "aws"],
  },
];

export const topicById = (id: string): TopicDef => {
  const topic = TOPICS.find((t) => t.id === id);
  if (!topic) throw new Error(`Unknown topic: ${id}`);
  return topic;
};

export const topicsByPhase = (phase: PhaseId): TopicDef[] =>
  TOPICS.filter((t) => t.phase === phase).sort((a, b) => a.map.y - b.map.y || a.map.x - b.map.x);

/** Kahn's algorithm — used by a test to prove the prerequisite graph is acyclic. */
export function topologicalOrder(topics: readonly TopicDef[] = TOPICS): string[] {
  const indegree = new Map(topics.map((t) => [t.id, 0]));
  const edges = new Map<string, string[]>(topics.map((t) => [t.id, []]));
  for (const topic of topics) {
    for (const prereq of topic.prereqs) {
      indegree.set(topic.id, (indegree.get(topic.id) ?? 0) + 1);
      edges.get(prereq)?.push(topic.id);
    }
  }
  const queue = [...indegree.entries()].filter(([, d]) => d === 0).map(([id]) => id);
  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of edges.get(id) ?? []) {
      const remaining = (indegree.get(next) ?? 1) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  return order;
}

/** Every topic reachable from a root, for the skill-tree view. */
export function descendantsOf(id: string, topics: readonly TopicDef[] = TOPICS): string[] {
  const result = new Set<string>();
  const walk = (current: string) => {
    for (const topic of topics) {
      if (topic.prereqs.includes(current) && !result.has(topic.id)) {
        result.add(topic.id);
        walk(topic.id);
      }
    }
  };
  walk(id);
  return [...result];
}
