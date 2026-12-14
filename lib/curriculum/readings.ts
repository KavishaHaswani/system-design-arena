import type { ReadingRef } from "./types";

/**
 * The 24-source reading list named by the syllabus, encoded once with the
 * objective the syllabus assigns to it. Topics cite these by id.
 */
export const READINGS: ReadingRef[] = [
  {
    id: "ddia-1",
    title: "Reliable, Scalable, and Maintainable Applications",
    author: "Kleppmann — DDIA, Ch. 1",
    kind: "book",
    objective:
      "Separate faults from failures, name a load parameter other than request rate, and argue why averages hide the user experience.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-2",
    title: "Data Models and Query Languages",
    author: "Kleppmann — DDIA, Ch. 2",
    kind: "book",
    objective:
      "Compare relational, document and graph models on a stated access pattern, and explain why the relational model won on the query optimizer rather than on joins.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-3",
    title: "Storage and Retrieval",
    author: "Kleppmann — DDIA, Ch. 3",
    kind: "book",
    objective:
      "Derive read and write amplification for a B-tree and an LSM-tree, and choose between row and column layout for an analytical query.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-4",
    title: "Encoding and Evolution",
    author: "Kleppmann — DDIA, Ch. 4",
    kind: "book",
    objective:
      "Test both directions of compatibility across databases, services and message brokers, and identify the update path that silently drops new fields.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-5",
    title: "Replication",
    author: "Kleppmann — DDIA, Ch. 5",
    kind: "book",
    objective:
      "Choose a replication topology and name the anomaly each session guarantee repairs: read-your-writes, monotonic reads, consistent prefix.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-6",
    title: "Partitioning",
    author: "Kleppmann — DDIA, Ch. 6",
    kind: "book",
    objective:
      "Compare key-range and hash partitioning on range queries and hot spots, and explain how a rebalance can be done online.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-7",
    title: "Transactions",
    author: "Kleppmann — DDIA, Ch. 7",
    kind: "book",
    objective:
      "Distinguish isolation levels by the anomaly each permits, and explain why two-phase commit blocks when its coordinator dies.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-8",
    title: "The Trouble with Distributed Systems",
    author: "Kleppmann — DDIA, Ch. 8",
    kind: "book",
    objective:
      "Explain how a process pause turns a correct algorithm into data corruption, and why you cannot distinguish a slow node from a dead one.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-9",
    title: "Consistency and Consensus",
    author: "Kleppmann — DDIA, Ch. 9",
    kind: "book",
    objective:
      "Define linearizability operationally, and relate total order broadcast to consensus.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-10",
    title: "Batch Processing",
    author: "Kleppmann — DDIA, Ch. 10",
    kind: "book",
    objective:
      "Explain why re-running a deterministic batch job on immutable input is a legitimate fault-tolerance strategy.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-11",
    title: "Stream Processing",
    author: "Kleppmann — DDIA, Ch. 11",
    kind: "book",
    objective:
      "Separate event time from processing time, and explain what a checkpoint has to contain to restore a stateful operator.",
    url: "https://dataintensive.net/",
  },
  {
    id: "ddia-12",
    title: "The Future of Data Systems",
    author: "Kleppmann — DDIA, Ch. 12",
    kind: "book",
    objective:
      "Argue for or against treating derived views as disposable projections of a log of truth.",
    url: "https://dataintensive.net/",
  },
  {
    id: "sdp",
    title: "System Design Primer — scalability, latency vs throughput, availability patterns",
    author: "Donnemartin",
    kind: "reference",
    objective:
      "Use the sequential and parallel availability formulas without looking them up, and distinguish a performance problem from a scalability problem.",
    url: "https://github.com/donnemartin/system-design-primer",
  },
  {
    id: "sdi-1",
    title: "Scale From Zero to Millions of Users",
    author: "Xu — System Design Interview, Ch. 1",
    kind: "book",
    objective:
      "Sequence the scaling tiers and, for each, name the bottleneck it removes and the new failure mode it introduces.",
  },
  {
    id: "sdi-2",
    title: "Back-of-the-Envelope Estimation",
    author: "Xu — System Design Interview, Ch. 2",
    kind: "book",
    objective:
      "Estimate QPS, storage, bandwidth and downtime allowance with labelled units and stated assumptions.",
  },
  {
    id: "sdi-3",
    title: "A Framework for System Design Interviews",
    author: "Xu — System Design Interview, Ch. 3",
    kind: "book",
    objective:
      "Run the four-step framework inside a time budget, and know which step you are skipping when you run out of time.",
  },
  {
    id: "sdi-4",
    title: "Design a Rate Limiter",
    author: "Xu — System Design Interview, Ch. 4",
    kind: "book",
    objective:
      "Compare token bucket and sliding window, then decide what the limiter does when its own Redis is unreachable.",
  },
  {
    id: "sdi-5",
    title: "Design Consistent Hashing",
    author: "Xu — System Design Interview, Ch. 5",
    kind: "book",
    objective:
      "Size a ring with virtual nodes for a stated load skew, and explain the rebalancing cost of adding a node.",
  },
  {
    id: "sdi-6",
    title: "Design a Key-Value Store",
    author: "Xu — System Design Interview, Ch. 6",
    kind: "book",
    objective:
      "Combine partitioning, replication and quorum tuning into one design, and name the read or write path that breaks it.",
  },
  {
    id: "sdi-14",
    title: "Design YouTube",
    author: "Xu — System Design Interview, Ch. 14",
    kind: "book",
    objective:
      "Separate upload durability from encoding throughput, and explain where a view count can be lost or double-counted.",
  },
  {
    id: "youtube-views",
    title: "Systems Design Interview — Count YouTube Views",
    author: "Mikhail (syllabus transcript reference)",
    kind: "reference",
    objective:
      "Trace the ingestion → pre-aggregation → durable totals path, and describe how an audit worker reconciles raw events against aggregates.",
  },
  {
    id: "microservices-io",
    title: "Microservice Architecture Patterns",
    author: "Chris Richardson",
    kind: "reference",
    objective:
      "Apply Saga, CQRS and Transactional Outbox to the same failing request and explain what each one does and does not guarantee.",
    url: "https://microservices.io/",
  },
  {
    id: "uber",
    title: "Uber Engineering — geospatial and gateway architecture",
    author: "Uber Engineering Blog",
    kind: "reference",
    objective:
      "Explain H3 cell indexing as a workload-specific partitioning choice, not a universal index.",
    url: "https://www.uber.com/blog/engineering/",
  },
  {
    id: "netflix",
    title: "Netflix Tech Blog — CDN routing and chaos engineering",
    author: "Netflix Tech Blog",
    kind: "reference",
    objective:
      "Explain how controlled fault injection turns an untested failover path into a measured one.",
    url: "https://netflixtechblog.com/",
  },
  {
    id: "aws",
    title: "AWS Architecture Center & Well-Architected Framework",
    author: "Amazon Web Services",
    kind: "reference",
    objective:
      "Evaluate a design against the six pillars and identify which pillar you are knowingly trading away.",
    url: "https://aws.amazon.com/architecture/",
  },
  {
    id: "gfs",
    title: "The Google File System",
    author: "Ghemawat, Gobioff, Leung (2003)",
    kind: "paper",
    objective:
      "Separate the metadata control path from the chunk data path, and explain why 64 MB chunks and record append exist.",
    url: "https://research.google/pubs/the-google-file-system/",
  },
  {
    id: "bigtable",
    title: "Bigtable: A Distributed Storage System for Structured Data",
    author: "Chang et al. (2006)",
    kind: "paper",
    objective:
      "Trace a write through the commit log, memtable and SSTable, and explain what Chubby is doing in the bootstrapping path.",
    url: "https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/",
  },
  {
    id: "dynamo",
    title: "Dynamo: Amazon's Highly Available Key-Value Store",
    author: "DeCandia et al. (2007)",
    kind: "paper",
    objective:
      "Trace a write during a node failure using virtual nodes, vector clocks, sloppy quorum and hinted handoff.",
  },
  {
    id: "spanner",
    title: "Spanner: Google's Globally Distributed Database",
    author: "Corbett et al. (2012)",
    kind: "paper",
    objective:
      "Use the TrueTime uncertainty interval to explain commit-wait and externally consistent read-only transactions.",
    url: "https://research.google/pubs/spanner-googles-globally-distributed-database/",
  },
  {
    id: "lamport78",
    title: "Time, Clocks, and the Ordering of Events in a Distributed System",
    author: "Leslie Lamport (1978)",
    kind: "paper",
    objective:
      "Define happened-before, show what a Lamport timestamp does not prove, and relate it to total order broadcast.",
    url: "https://lamport.azurewebsites.net/pubs/time-clocks.pdf",
  },
  {
    id: "raft",
    title: "In Search of an Understandable Consensus Algorithm",
    author: "Ongaro & Ousterhout (2014)",
    kind: "paper",
    objective:
      "Trace election, log matching and the current-term commit rule, and explain leader completeness.",
    url: "https://raft.github.io/raft.pdf",
  },
  {
    id: "chubby",
    title: "The Chubby Lock Service for Loosely-Coupled Distributed Systems",
    author: "Mike Burrows (2006)",
    kind: "paper",
    objective:
      "Explain why coarse-grained advisory locks with sessions and fencing tokens are enough for master election.",
    url: "https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/",
  },
  {
    id: "mapreduce",
    title: "MapReduce: Simplified Data Processing on Large Clusters",
    author: "Dean & Ghemawat (2004)",
    kind: "paper",
    objective:
      "Trace shuffle, task re-execution and input locality, and explain why a slow task is more dangerous than a failed one.",
    url: "https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/",
  },
  {
    id: "kafka",
    title: "Kafka: A Distributed Messaging System for Log Processing",
    author: "Kreps, Narkhede, Rao (2011)",
    kind: "paper",
    objective:
      "Explain partitioned logs and client-owned offsets, and why the broker holds no per-consumer state.",
  },
  {
    id: "the-log",
    title: "The Log: What Every Software Engineer Should Know About Real-Time Data",
    author: "Jay Kreps (2013)",
    kind: "paper",
    objective:
      "Derive tables as projections of an ordered history, and explain what replay buys you that a queue does not.",
  },
  {
    id: "facebook-realtime",
    title: "Realtime Data Processing at Facebook",
    author: "Abraham et al. (2016)",
    kind: "paper",
    objective:
      "Distinguish Puma's SQL-like metric layer from Stylus's stateful C++ processing, and say which one to reach for when.",
  },
  {
    id: "tail-at-scale",
    title: "The Tail at Scale",
    author: "Dean & Barroso (2013)",
    kind: "paper",
    objective:
      "Quantify fan-out tail amplification, then compare hedging, tied requests and micro-partitioning on cost and complexity.",
    url: "https://research.google/pubs/the-tail-at-scale/",
  },
];

export const readingById = (id: string): ReadingRef => {
  const reading = READINGS.find((r) => r.id === id);
  if (!reading) throw new Error(`Unknown reading: ${id}`);
  return reading;
};
