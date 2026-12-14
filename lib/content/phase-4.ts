import type { TopicContent } from "@/lib/curriculum/types";

export const PHASE_4_CONTENT: TopicContent[] = [
  {
    topicId: "batch-processing",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Trace a MapReduce job through map, shuffle and reduce.",
        "Explain why re-executing a task is a valid fault-tolerance strategy for batch work.",
        "Distinguish a straggler from a failure and explain why stragglers dominate completion time.",
      ],
      sources: ["mapreduce", "ddia-10"],
      blocks: [
        {
          kind: "prose",
          text: "Batch processing operates on bounded input: a dataset that has a beginning and an end. That boundedness is what makes the fault-tolerance story so clean — if a task fails, you re-run it. There is no half-applied state to reconcile because nothing is observable until the job finishes.",
        },
        {
          kind: "flow",
          title: "A MapReduce job",
          steps: ["Input splits (GFS/HDFS)", "Map tasks (local to data)", "Shuffle and sort", "Reduce tasks", "Output files"],
        },
        {
          kind: "prose",
          text: "The mapper turns each record into key-value pairs. The framework then groups all values by key and sorts them — the shuffle — which is the expensive part: it moves intermediate data across the network. The reducer receives one key with all its values and produces output. The programmer writes two functions; the framework handles partitioning, sorting, movement and retry.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why re-execution is legitimate here",
          text: "A failed map task is simply re-run on another node holding a replica of the same input split. Determinism makes this safe: the same input produces the same output, so a re-run is indistinguishable from the original completing. In a transactional system, re-running a half-completed operation would be catastrophe; in batch it is routine.",
        },
        { kind: "heading", text: "Stragglers are the real problem" },
        {
          kind: "prose",
          text: "A job finishes when its slowest task finishes. With thousands of tasks, one machine with a bad disk or a noisy neighbour can extend total completion time by a large factor even though nothing failed. MapReduce's answer is speculative execution: when a task is behind, launch a duplicate on another node and take whichever finishes first.",
        },
        {
          kind: "table",
          caption: "Failure versus straggler",
          columns: ["Situation", "Detection", "Response"],
          rows: [
            ["Task process crashes", "Heartbeat loss to coordinator", "Re-run the task elsewhere"],
            ["Machine dies", "Heartbeat loss, lost outputs", "Re-run all its tasks"],
            ["Task is alive but slow", "Progress reports lag behind peers", "Speculative duplicate execution"],
            ["Deterministic bug in the code", "Task fails repeatedly", "Job eventually fails — retry does not help"],
          ],
        },
        {
          kind: "prose",
          text: "Speculative execution is the batch-processing ancestor of request hedging, which appears again in the tail latency topic. Same idea, different time scale: duplicate work when the cost of waiting exceeds the cost of redundancy.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Shuffle is where the network bill lands",
          text: "Mapper output must reach the reducers that need it. If the partitioning key is skewed, one reducer receives a disproportionate share and becomes the straggler that defines job duration. Salting a hot key or using a combiner to pre-aggregate are the standard mitigations.",
        },
      ],
    },
    checks: [
      {
        id: "p4-batch-1",
        kind: "mcq",
        prompt: "What does the shuffle phase actually do?",
        options: [
          "Reads input splits from disk",
          "Groups and sorts intermediate key-value pairs, moving them across the network to reducers",
          "Writes the final output",
          "Compresses the input",
        ],
        answer: "Groups and sorts intermediate key-value pairs, moving them across the network to reducers",
        hint: "It sits between map output and reduce input.",
        explanation:
          "The shuffle is the all-to-all data movement that guarantees every value for a key reaches the same reducer. It is typically the dominant cost of a job.",
      },
      {
        id: "p4-batch-2",
        kind: "mcq",
        prompt: "Why can a failed MapReduce task simply be re-executed?",
        options: [
          "Because the framework locks the output",
          "Because input is immutable and processing is deterministic, so a re-run yields identical output",
          "Because tasks commit transactions",
          "Because mappers are stateless by definition",
        ],
        answer: "Because input is immutable and processing is deterministic, so a re-run yields identical output",
        hint: "What would break if the mapper had side effects?",
        explanation:
          "Determinism plus immutable input makes a re-run indistinguishable from the original. Side effects, or non-deterministic functions, would make this unsafe.",
      },
      {
        id: "p4-batch-3",
        kind: "mcq",
        prompt: "A single reducer takes 4× longer than the others on a 500-task job. What is the most likely cause?",
        options: [
          "A network partition",
          "Key skew: one partition key has far more values than the others",
          "The reducer crashed",
          "Disk failure",
        ],
        answer: "Key skew: one partition key has far more values than the others",
        hint: "One specific reducer, not a random subset.",
        explanation:
          "Skewed partitioning concentrates all values for a hot key on one reducer. Salting the key or adding a combiner reduces the imbalance.",
      },
    ],
    review: [
      {
        id: "p4-batch-r1",
        kind: "mcq",
        prompt: "Speculative execution in MapReduce is closest to which later technique?",
        options: ["Circuit breaking", "Request hedging", "Rate limiting", "Two-phase commit"],
        answer: "Request hedging",
        hint: "Both duplicate work to avoid waiting on the slowest copy.",
        explanation:
          "Both fire a redundant copy when the original is slower than a threshold, and take the first to finish. The cost is the same: extra work in exchange for a bounded tail.",
      },
    ],
    defense: {
      prompt:
        "Your nightly batch job's completion time is 6 hours, and 40% of that is one reducer. Propose a fix and quantify the expected improvement.",
      rubric: [
        "Identifies key skew rather than hardware as the likely cause.",
        "Proposes a concrete mitigation (salting, combiner, two-stage aggregation).",
        "Estimates the new completion time and states the added cost.",
      ],
    },
  },

  {
    topicId: "the-log-kafka",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Explain why an append-only log with client-owned offsets scales linearly with consumers.",
        "Explain the ordering guarantee Kafka provides and what it does not.",
        "Distinguish at-least-once, at-most-once and effectively-once delivery.",
        "Explain replay and why it is a capability a queue does not offer.",
      ],
      sources: ["kafka", "the-log", "ddia-11"],
      blocks: [
        {
          kind: "prose",
          text: "The log is the simplest data structure that can be durable and ordered at the same time: append records at the end, read from a position. Everything interesting about Kafka follows from that one structure plus a decision about who tracks the read position.",
        },
        {
          kind: "compare",
          leftTitle: "Traditional message queue",
          rightTitle: "Partitioned log (Kafka)",
          rows: [
            ["Broker deletes a message once acknowledged by a consumer", "Broker retains records for a configured period regardless of consumption", "A log supports replay; a queue does not"],
            ["Broker tracks delivery state per consumer", "Consumer tracks its own offset", "The broker has no per-consumer state, so consumers are cheap"],
            ["Ordering is hard to preserve with multiple consumers", "Ordering is guaranteed within a partition", "Partitioning is the ordering boundary, not a workaround"],
            ["Scaling consumers is limited by broker bookkeeping", "Scaling consumers is limited by partition count", "Parallelism is capped where ordering begins to conflict"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The broker holds no per-consumer state",
          text: "This is Kafka's central scaling decision. Because the consumer owns its offset, adding a consumer costs the broker nothing, and a consumer can start from any offset it likes. It is also why replay is free and why an accidental offset reset is a production incident.",
        },
        { kind: "heading", text: "Partitions and keys" },
        {
          kind: "prose",
          text: "A topic is split into partitions, each an independent ordered log. The producer chooses a partition — explicitly, or by hashing a key. Records with the same key always go to the same partition, which gives per-key ordering. That guarantee is both the feature and the limit: a single hot key pins one partition, and no amount of additional consumers increases throughput for that key.",
        },
        {
          kind: "table",
          caption: "What Kafka guarantees",
          columns: ["Guarantee", "Scope"],
          rows: [
            ["Order", "Within a single partition, per producer session"],
            ["Durability", "Configurable via replication and acks=all"],
            ["Delivery", "At-least-once by default; effectively-once with idempotent producers and transactions"],
            ["Replay", "From any retained offset, within the retention window"],
          ],
        },
        { kind: "heading", text: "Delivery semantics and where the loss hides" },
        {
          kind: "prose",
          text: "The three semantics differ in one place: the order of the two durable steps a consumer performs — writing its output and committing its offset. Commit first and crash, and the work is silently skipped: at-most-once, with loss. Write first and crash, and the work replays: at-least-once, with duplicates. Write idempotently and commit after, and duplicates are absorbed: effectively-once.",
        },
        {
          kind: "formula",
          label: "Offset ordering and the resulting semantics",
          expression: "commit → sink  = at-most-once (loss)     sink → commit = at-least-once (dupes)",
          note: "Effectively-once requires sink → commit plus an idempotent sink keyed on a stable event id.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "'Exactly once' is a property of an end-to-end pipeline",
          text: "Kafka can give you transactional writes and idempotent producers, but the moment your sink is an external system with no dedupe key, the pipeline is at-least-once again. Always name the boundary: no loss of acknowledged events, duplicates suppressed at the sink.",
        },
        {
          kind: "prose",
          text: "Replay is what lets a log double as a source of truth. A new service can be bootstrapped by reading from offset zero; a bug can be fixed and the projection rebuilt; two materialised views can be derived from the same history and are guaranteed to agree. A queue gives you delivery. A log gives you history.",
        },
        {
          kind: "tryIt",
          simulation: "streams",
          instruction:
            "Run 4 partitions with 2 consumers, crash one at tick 3, and watch the rebalance. Then switch commit-before-sink on and see events vanish from the sink while the offsets claim they were handled.",
        },
      ],
    },
    checks: [
      {
        id: "p4-kafka-1",
        kind: "mcq",
        prompt: "Why does Kafka scale consumers more cheaply than a traditional message broker?",
        options: [
          "It compresses messages",
          "The broker does not track per-consumer state; each consumer owns its offset",
          "It deletes messages after delivery",
          "It uses a single partition per topic",
        ],
        answer: "The broker does not track per-consumer state; each consumer owns its offset",
        hint: "Who remembers how far a consumer has read?",
        explanation:
          "Because the consumer tracks its position, adding consumers adds no broker bookkeeping. The partition count bounds useful parallelism.",
      },
      {
        id: "p4-kafka-2",
        kind: "mcq",
        prompt: "A consumer commits its offset and then crashes before writing to the sink. Which semantics result?",
        options: ["At-least-once with duplicates", "At-most-once with silent loss", "Effectively-once", "Exactly-once"],
        answer: "At-most-once with silent loss",
        hint: "The log believes the work is done.",
        explanation:
          "Committing first means the replayed range starts after the lost batch. Nothing will ever reprocess it, so the loss is silent.",
      },
      {
        id: "p4-kafka-3",
        kind: "mcq",
        prompt: "What ordering guarantee does a partitioned topic provide?",
        options: [
          "Global ordering across all partitions",
          "Ordering within each partition only",
          "Ordering only for the first 24 hours",
          "No ordering guarantee",
        ],
        answer: "Ordering within each partition only",
        hint: "Each partition is an independent log.",
        explanation:
          "Order is per partition. Records with the same key share a partition, which is how per-key ordering is achieved.",
      },
      {
        id: "p4-kafka-4",
        kind: "mcq",
        prompt: "What capability does log retention give you that a delete-on-ack queue cannot?",
        options: [
          "Lower latency",
          "Replay: re-reading history to rebuild a derived view or bootstrap a new consumer",
          "Higher compression",
          "Stronger ordering",
        ],
        answer: "Replay: re-reading history to rebuild a derived view or bootstrap a new consumer",
        hint: "What is gone after acknowledgement in a queue?",
        explanation:
          "Retention keeps history, so a new projection can be built from offset zero and two views derived from the same log are guaranteed to agree.",
      },
    ],
    review: [
      {
        id: "p4-kafka-r1",
        kind: "numeric",
        prompt: "A topic has 6 partitions and 10 consumers in one group. How many consumers receive no partition?",
        answer: 4,
        hint: "Consumers beyond the partition count are idle.",
        explanation:
          "Only 6 consumers can own partitions; 4 are idle. Partition count is the ceiling on useful group size.",
      },
    ],
    defense: {
      prompt:
        "Design the offset-commit protocol for a pipeline whose sink is a Postgres table and whose requirement is 'no double counting'. Explain every step and what happens at each possible crash point.",
      rubric: [
        "Writes the sink before committing the offset.",
        "Adds a dedupe mechanism (unique event id table, upsert on event id).",
        "Walks the crash points: before sink write, between write and commit, during commit.",
      ],
    },
  },

  {
    topicId: "stream-processing",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Separate event time from processing time and explain why windows need watermarks.",
        "Describe the contents of a checkpoint that can restore a stateful operator.",
        "Explain effectively-once in a stateful pipeline.",
        "Describe Facebook's Puma / Swift / Stylus split and when to use each.",
        "State the failure envelope of a 'zero loss' claim.",
      ],
      sources: ["facebook-realtime", "ddia-11"],
      blocks: [
        {
          kind: "prose",
          text: "Stream processing is what you do with an unbounded dataset: aggregating, joining and enriching events as they arrive, with state that persists across events. The hard parts are not the aggregations — they are time, state and failure.",
        },
        { kind: "heading", text: "Two clocks" },
        {
          kind: "prose",
          text: "Event time is when the thing happened. Processing time is when your system saw it. They differ by network delay, queue backlog and reprocessing, and the gap is unbounded in principle. Every windowing question ('views in the last 5 minutes') is a question about event time, and every window on event time needs a policy for events that arrive after the window closed.",
        },
        {
          kind: "list",
          items: [
            "Watermarks estimate event-time progress: 'I believe no event older than T will arrive'. They are heuristics, not guarantees, so a late event can still appear.",
            "Allowed lateness keeps a window open for a bounded period after the watermark, so late events refine the result.",
            "Triggers decide when to emit: on each event, on watermark, or on a timer. Early results can be emitted and then corrected, which pushes the correction problem to the consumer.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Emitting early means the dashboard can go down",
          text: "If a window emits provisional counts and later corrects them downward, a naive consumer displays a counter decreasing — the same monotonicity violation from the replication topic. Either emit monotonic accumulations, or make the UI distinguish provisional from final values.",
        },
        { kind: "heading", text: "State, checkpoints and effectively-once" },
        {
          kind: "prose",
          text: "A stateful operator holds data that is not in the input: running sums, per-key windows, join buffers. On restart, that state must be reconstructed. A checkpoint is a consistent snapshot of two things — the operator state and the input position — taken together. If either is captured separately, recovery replays incorrectly.",
        },
        {
          kind: "flow",
          title: "Checkpoint and recovery",
          steps: ["Barrier injected into the input stream", "Operators snapshot state at the barrier", "Offsets included in the snapshot", "Snapshot written durably", "On crash: restore state + offsets, resume from the barrier"],
        },
        {
          kind: "prose",
          text: "The pairing of state and offset in one atomic snapshot is what makes replay correct: on recovery you resume from the exact position that produced the state you restored, so no event is skipped and none is applied twice. Outputs must also be transactional or idempotent, otherwise the sink becomes the source of duplicates.",
        },
        {
          kind: "prose",
          text: "Facebook's ecosystem makes the split explicit. Scribe buffers the raw event stream. Puma provides a SQL-like interface over streaming data for rapid metric development — you can write a new metric in minutes instead of a deploy cycle. Stylus handles complex, stateful C++ processing where the SQL abstraction is not expressive enough. Swift ties them together with checkpointing. The lesson is architectural: separate the cheap, high-iteration metric layer from the expensive, low-iteration stateful layer.",
        },
        {
          kind: "table",
          caption: "Facebook realtime stack, functionally",
          columns: ["Component", "Role", "Cost of using it"],
          rows: [
            ["Scribe", "Buffered ingestion of the event stream", "Buffering only; correctness is downstream"],
            ["Puma", "SQL-like streaming metrics, fast iteration", "Limited expressiveness; not for arbitrary stateful logic"],
            ["Stylus", "Stateful C++ stream processing", "Slow to develop; powerful when needed"],
            ["Swift", "Coordination and checkpointing", "Operational complexity"],
          ],
        },
        { kind: "heading", text: "Where the 'zero loss' claim stops" },
        {
          kind: "prose",
          text: "50,000 events per second with zero loss is achievable if you define the boundary precisely: no loss of events that the ingest layer acknowledged, given that at least one replica of the log holds them and that the pipeline's checkpoint mechanism functions. The claim does not cover loss of all durable copies — a disk array failing beyond its redundancy, or an operator deleting a topic. Writing that boundary down is the difference between an engineering claim and a wish.",
        },
        {
          kind: "formula",
          label: "Partition throughput requirement",
          expression: "required partitions ≈ target throughput / per-partition throughput",
          note: "50,000 events/s at 8,000/s per partition needs at least 7 partitions; provision 8–12 for headroom and consumer parallelism.",
        },
        {
          kind: "tryIt",
          simulation: "streams",
          instruction:
            "Set 8 partitions and 4 consumers. Crash one, watch the rebalance, and check whether the sink is missing anything. Then enable effectively-once and compare duplicate counts.",
        },
      ],
    },
    checks: [
      {
        id: "p4-stream-1",
        kind: "mcq",
        prompt: "A checkpoint captures operator state and input offsets. Why must they be in the same atomic snapshot?",
        options: [
          "To save disk space",
          "So recovery resumes from exactly the input position that produced the restored state",
          "Because offsets are large",
          "To reduce network traffic",
        ],
        answer: "So recovery resumes from exactly the input position that produced the restored state",
        hint: "If they mismatch, what happens to the events in between?",
        explanation:
          "A state/offset mismatch either skips events (offsets ahead) or double-applies them (offsets behind). Atomic pairing is what makes replay exactly correct.",
      },
      {
        id: "p4-stream-2",
        kind: "numeric",
        prompt: "50,000 events/s must be handled at 8,000 events/s per partition. What is the minimum partition count?",
        answer: 7,
        unit: "partitions",
        hint: "50,000 / 8,000, rounded up.",
        explanation: "50,000 / 8,000 = 6.25, so 7 partitions. Most teams provision more for headroom and consumer parallelism.",
      },
      {
        id: "p4-stream-3",
        kind: "mcq",
        prompt: "What is the difference between event time and processing time?",
        options: [
          "They are the same in a well-designed system",
          "Event time is when it happened; processing time is when the pipeline saw it, and the gap is unbounded",
          "Processing time is always later by exactly the network latency",
          "Event time requires a watermark",
        ],
        answer: "Event time is when it happened; processing time is when the pipeline saw it, and the gap is unbounded",
        hint: "Consider a backlog that takes four hours to drain.",
        explanation:
          "The gap can be seconds or hours depending on backlog and reprocessing. Every event-time window needs a late-arrival policy because the gap cannot be bounded a priori.",
      },
      {
        id: "p4-stream-4",
        kind: "mcq",
        prompt: "Which is the correct statement of Milestone 3's 'zero event loss'?",
        options: [
          "No event can ever be lost under any failure",
          "No loss of events acknowledged by ingest, given durable log copies and a functioning checkpoint mechanism",
          "No duplicates can ever occur",
          "Events are delivered exactly once end to end",
        ],
        answer: "No loss of events acknowledged by ingest, given durable log copies and a functioning checkpoint mechanism",
        hint: "Which failure boundary is being assumed?",
        explanation:
          "No real system survives loss of all durable copies. The honest claim names the envelope: acknowledged events, durable log, working checkpoints. Outside that envelope you need something else (cross-region replication, archive reconciliation).",
      },
    ],
    review: [
      {
        id: "p4-stream-r1",
        kind: "mcq",
        prompt: "A dashboard shows 1,042 then 1,038 for the same window. What is the likely cause?",
        options: [
          "A bug in the counter",
          "A provisional early emit followed by a late-event correction",
          "Replication lag",
          "A duplicate delivery",
        ],
        answer: "A provisional early emit followed by a late-event correction",
        hint: "The value decreased. What could reduce a count?",
        explanation:
          "Windows that emit before the watermark is final can be corrected downward when a late event reveals an earlier over-count (or on retraction). The UI must distinguish provisional from final.",
      },
    ],
    defense: {
      prompt:
        "State the precise failure envelope in which your 50,000 events/s pipeline loses no acknowledged click. Name the failures it does not survive and what you would add for those.",
      rubric: [
        "States that acknowledged events are durable in at least one replicated log.",
        "Names checkpoints pairing state and offsets, plus idempotent or transactional output.",
        "Names outside-envelope failures (loss of all replicas, region loss) and a mitigation (cross-region replication, archive reconciliation).",
      ],
    },
  },

  {
    topicId: "tail-latency",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Quantify tail amplification across a fan-out.",
        "Compare hedging, tied requests and micro-partitioning on cost.",
        "Explain why a slow task matters more than a failed one in a parallel system.",
      ],
      sources: ["tail-at-scale", "ddia-12"],
      blocks: [
        {
          kind: "prose",
          text: "The Tail at Scale starts from a measured fact: in a large service, even if the median machine is fast, the slowest of many parallel calls determines the user's experience. A request that fans out to 100 servers waits for the slowest of 100. If each has a 1% chance of being slow, the probability that the user waits is over 60%.",
        },
        {
          kind: "formula",
          label: "Fan-out tail probability",
          expression: "P(slow user request) = 1 − (1 − q)^N",
          note: "At q = 0.01: N=10 → 9.6%, N=100 → 63.4%. The per-server tail becomes the user's median.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why this is worse than it looks",
          text: "The servers do not need to be broken — they only need to occasionally be busy. Garbage collection, a background compaction, a noisy neighbour on the same host, or a cold cache is enough. Variability, not failure, is the enemy.",
        },
        {
          kind: "table",
          caption: "Syllabus comparison · where each boundary sits and what it costs",
          columns: ["Boundary", "Latency Target", "Fault Handling", "Dominant Workload"],
          rows: [
            [
              "Client → edge (CDN, static assets)",
              "p99 under 50 ms",
              "Replicate at many PoPs; a failed PoP is routed around",
              "Read-heavy, highly cacheable, geographically spread",
            ],
            [
              "Edge → application tier",
              "p99 under 150 ms excluding backend",
              "Stateless nodes behind a balancer; retries are safe because requests are idempotent",
              "Request fan-in, session-free, horizontally scaled",
            ],
            [
              "Application → data tier",
              "p99 under 20 ms for point reads; under 100 ms for replicated writes",
              "Quorums, failover to a promoted replica, bounded staleness on read paths",
              "Reads dominate; writes need durability and ordering",
            ],
            [
              "Synchronous → asynchronous boundary (queue, log)",
              "p99 latency decided by the consumer, not the producer",
              "At-least-once delivery, idempotent consumers, checkpointed offsets",
              "Bursty ingest, exactly-once-ish aggregation, replayable history",
            ],
            [
              "Batch → streaming boundary",
              "Batch: hours. Streaming: seconds to minutes",
              "Speculative execution for stragglers versus checkpoint-and-replay for streams",
              "Bulk reprocessing versus continuously fresh aggregates",
            ],
          ],
        },
        { kind: "heading", text: "Four techniques and their prices" },
        {
          kind: "table",
          caption: "Taming the tail",
          columns: ["Technique", "Mechanism", "Cost"],
          rows: [
            ["Hedging", "Fire a duplicate after a percentile deadline; take the first response", "Extra backend load proportional to the hedge rate"],
            ["Tied requests", "Forward redundantly, cancel the loser once one starts responding", "Coordination and cancellation logic"],
            ["Micro-partitioning", "Split hot data across more servers so one slow server touches fewer requests", "Balancing and routing complexity; more connections"],
            ["Reduce fan-out", "Fewer shards per request", "Constraints on data placement or query shape"],
          ],
        },
        {
          kind: "prose",
          text: "Hedging is the most commonly reached-for and the most commonly mis-sized. Every hedge is a real request to a real server; hedge 5% of queries at fan-out 100 and you have added five backend calls per user request. On an already-loaded system, hedging can convert a latency problem into a capacity problem. The threshold matters: hedge too early and you waste capacity, too late and the tail has already been paid.",
        },
        {
          kind: "formula",
          label: "Hedging load multiplier",
          expression: "backend calls ≈ N × (1 + hedge rate)",
          note: "N = 100 shards at a 5% hedge rate is 105 calls per user request — a 5% capacity increase, not a rounding error.",
        },
        {
          kind: "prose",
          text: "Micro-partitioning attacks the cause rather than the symptom: if a hot shard serves 10× the average, splitting it into 10 pieces means a slow piece affects a tenth as many user requests. That is more effective than hedging and cheaper in steady state, but it requires a partitioning scheme that can split and route — which is Phase 3 territory.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Stragglers, not failures",
          text: "A failed task is detectable and can be retried on another node. A straggler is indistinguishable from a slow-but-working task, and in a synchronous fan-out it holds the entire response. That is why speculative execution in batch and hedging in serving are the same idea at different time scales.",
        },
        {
          kind: "prose",
          text: "There is also a structural fix worth naming: make the fan-out asynchronous. If a user request does not need all 100 results before rendering, stream them, or compute the aggregate incrementally, or cache it. Every shard you remove from the critical path is tail amplification you no longer pay.",
        },
        {
          kind: "tryIt",
          simulation: "latency",
          instruction:
            "Set fan-out to 12 and read p50 vs p99. Enable hedging at the 90th percentile, note the backend call increase, then compare against reducing fan-out to 4.",
        },
      ],
    },
    checks: [
      {
        id: "p4-tail-1",
        kind: "numeric",
        prompt: "Fan-out to 100 shards, each with a 1% chance of being slow. What percentage of user requests waits on a slow shard? (one decimal)",
        answer: 63.4,
        unit: "%",
        tolerance: 0.7,
        hint: "1 − 0.99^100.",
        explanation: "1 − 0.99^100 ≈ 0.634, so 63.4% of users are affected by a 1% per-shard tail.",
      },
      {
        id: "p4-tail-2",
        kind: "mcq",
        prompt: "Which technique reduces tail latency WITHOUT increasing total backend work?",
        options: ["Hedging", "Tied requests with cancellation", "Retrying", "Increasing fan-out"],
        answer: "Tied requests with cancellation",
        hint: "Which one reclaims the redundant work?",
        explanation:
          "Tied requests move work rather than duplicating it — cancellation reclaims the losing copy. Hedging genuinely increases load.",
      },
      {
        id: "p4-tail-3",
        kind: "mcq",
        prompt: "Why can hedging turn a latency incident into a capacity incident?",
        options: [
          "Hedged requests are larger",
          "Every hedge is a real backend request, so a high hedge rate multiplies load exactly when the backend is already slow",
          "Hedging disables caching",
          "Hedging requires more memory",
        ],
        answer: "Every hedge is a real backend request, so a high hedge rate multiplies load exactly when the backend is already slow",
        hint: "When does hedging fire most often?",
        explanation:
          "Hedging fires when latency is high — which is when the backend is loaded. The mechanism that fixes the tail amplifies the load causing it.",
      },
      {
        id: "p4-tail-4",
        kind: "mcq",
        prompt: "Which fix addresses the cause of tail amplification rather than its symptom?",
        options: ["Hedging more aggressively", "Micro-partitioning hot data", "Raising client timeouts", "Retrying failed shards"],
        answer: "Micro-partitioning hot data",
        hint: "Which option changes the data distribution itself?",
        explanation:
          "Micro-partitioning spreads a hot shard so a single slow server affects fewer requests. Hedging and timeouts work around the tail without reducing it.",
      },
    ],
    review: [
      {
        id: "p4-tail-r1",
        kind: "mcq",
        prompt: "Why is a straggler more dangerous than a failed task in a synchronous fan-out?",
        options: [
          "It consumes more memory",
          "It is indistinguishable from slow-but-working work and blocks the whole response",
          "It cannot be retried",
          "It corrupts data",
        ],
        answer: "It is indistinguishable from slow-but-working work and blocks the whole response",
        hint: "A failure is detectable; what is not?",
        explanation:
          "Failures trigger retry logic. A straggler looks alive, so the response waits for it — which is why speculative execution and hedging exist.",
      },
    ],
    defense: {
      prompt:
        "Your p99 is 1.2 s at fan-out 80. Choose between hedging and micro-partitioning, justify with a load calculation, and state the metric you would watch to know you were wrong.",
      rubric: [
        "Computes the added load from the proposed hedge rate or the reduction from repartitioning.",
        "Chooses with a stated reason tied to whether the backend is near capacity.",
        "Names a monitoring signal (backend utilisation, hedge rate, p99 after the change).",
      ],
    },
  },
];
