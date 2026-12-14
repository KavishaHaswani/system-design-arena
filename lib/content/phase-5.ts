import type { TopicContent } from "@/lib/curriculum/types";

export const PHASE_5_CONTENT: TopicContent[] = [
  {
    topicId: "interview-framework",
    lesson: {
      estimatedMinutes: 16,
      objectives: [
        "Run the four steps inside a real time budget.",
        "Produce functional and non-functional requirements with numbers.",
        "Self-review a design against the syllabus checklist.",
      ],
      sources: ["sdi-3"],
      blocks: [
        {
          kind: "prose",
          text: "A system design session is not a test of whether you know the standard answer. It is a test of whether you can reduce ambiguity, make defensible choices, and communicate them. The four-step framework exists so that you spend your limited time on what is being evaluated instead of on whichever detail you found most interesting.",
        },
        {
          kind: "table",
          caption: "The timebox",
          columns: ["Step", "Time", "Deliverable", "Failure if skipped"],
          rows: [
            ["1. Scope", "3–10 min", "Functional and non-functional requirements, with numbers", "You design the wrong system, beautifully"],
            ["2. High-level design", "10–15 min", "End-to-end components and the core user path", "You never establish a shared picture"],
            ["3. Deep dive", "10–15 min", "One or two bottlenecks in real depth", "The design stays a diagram"],
            ["4. Wrap-up", "3–5 min", "SPOFs, monitoring, 10× growth", "You appear to believe it is finished"],
          ],
        },
        { kind: "heading", text: "Step 1: requirements with numbers" },
        {
          kind: "prose",
          text: "Functional requirements are verbs: post a photo, follow a user, read a timeline. Non-functional requirements are numbers: 50M DAU, 2,000 QPS at peak, p99 read under 100 ms, 99.95% availability, 5-year retention. Without those numbers, every later decision is arbitrary, and the reviewer cannot tell whether your choices are good.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The scope question that saves the interview",
          text: "Ask what you are explicitly not building. 'We will not do recommendations, only the reverse-chronological feed' narrows the problem to something you can finish. Candidates who skip this end up designing everything shallowly.",
        },
        { kind: "heading", text: "Step 2: high level, then buy-in" },
        {
          kind: "prose",
          text: "Draw the whole path: client, routing, stateless tier, cache, data tier, and any asynchronous work. Then walk one user action through it end to end. That walk is what gets agreement — a diagram alone lets the reviewer assume details you did not intend.",
        },
        { kind: "heading", text: "Step 3: the deep dive is where the score is" },
        {
          kind: "prose",
          text: "Pick the one or two places where the design is actually load-bearing and go deep: the partitioning scheme and its hot-key behaviour, the consistency choice under partition, the write path's durability boundary. Depth on two things beats breadth on ten. When you go deep, say what you would measure to know it works.",
        },
        { kind: "heading", text: "Step 4: close deliberately" },
        {
          kind: "prose",
          text: "Name the remaining single point of failure. Say what you would monitor and what you would page on. Explain what changes at 10× traffic — not 'we scale', but which component saturates first and what you would do about that specific component. Then stop talking; a good close is short.",
        },
        {
          kind: "table",
          caption: "Self-review checklist (from the syllabus)",
          columns: ["Check", "Question"],
          rows: [
            ["Scope and bounds", "Are functional and non-functional requirements written down with numbers?"],
            ["Stateless app tier", "Can any node serve any request? Where does session state live?"],
            ["Partitioning and replication", "Is the shard key stated, with its hot-key behaviour? Which replication topology, and why?"],
            ["Asynchrony and backpressure", "Which work is offloaded, and what happens when the queue is full?"],
            ["Resilience", "Rate limits, timeouts, circuit breakers, tail-latency strategy?"],
            ["Observability and audit", "Health checks, metrics, logs, and a reconciliation path for money or counts?"],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "The most common failure",
          text: "Spending 25 minutes on the high-level diagram, leaving no time to go deep. A complete diagram with no depth reads as pattern recall. A partial diagram with a rigorous deep dive reads as engineering.",
        },
      ],
    },
    checks: [
      {
        id: "p5-frame-1",
        kind: "mcq",
        prompt: "Which of these is a non-functional requirement?",
        options: ["Users can follow each other", "p99 read latency under 100 ms at 2,000 QPS", "A user can delete a post", "The feed is reverse chronological"],
        answer: "p99 read latency under 100 ms at 2,000 QPS",
        hint: "Functional requirements are verbs; non-functional ones are numbers.",
        explanation:
          "Non-functional requirements are measurable constraints on quality: latency, throughput, availability, retention. The others are behaviours.",
      },
      {
        id: "p5-frame-2",
        kind: "mcq",
        prompt: "You have 10 minutes left. Where should they go?",
        options: [
          "Refining the architecture diagram's aesthetics",
          "A deep dive into the one component the design depends on",
          "Listing more technologies",
          "Estimating storage to three decimal places",
        ],
        answer: "A deep dive into the one component the design depends on",
        hint: "Which step is systematically skipped?",
        explanation:
          "Depth on the load-bearing component is what distinguishes engineering from pattern recall, and it is the step candidates usually run out of time for.",
      },
      {
        id: "p5-frame-3",
        kind: "mcq",
        prompt: "What makes a wrap-up strong?",
        options: [
          "Claiming there are no remaining risks",
          "Naming the remaining SPOF, the signals you would page on, and the first component to saturate at 10×",
          "Adding more components",
          "Restating the requirements",
        ],
        answer: "Naming the remaining SPOF, the signals you would page on, and the first component to saturate at 10×",
        hint: "Credibility comes from naming what is still wrong.",
        explanation:
          "A design with no acknowledged risk is not credible. Naming the residual risk and the measurement plan demonstrates operational judgement.",
      },
    ],
    review: [
      {
        id: "p5-frame-r1",
        kind: "mcq",
        prompt: "Why ask what you are explicitly NOT building?",
        options: [
          "To fill time",
          "Because it narrows the problem to something finishable and prevents designing everything shallowly",
          "Because interviewers penalise complete designs",
          "To avoid capacity estimation",
        ],
        answer: "Because it narrows the problem to something finishable and prevents designing everything shallowly",
        hint: "Scope is a resource-allocation decision.",
        explanation:
          "Explicit exclusions convert an unbounded prompt into a specific problem, which is what makes depth possible.",
      },
    ],
    defense: {
      prompt:
        "Take a system you have built. Write its functional and non-functional requirements as you would in a design review, then name the one requirement you never actually measured.",
      rubric: [
        "Writes behaviours as verbs and constraints as numbers.",
        "Identifies a requirement that was assumed rather than measured.",
        "Explains the risk that assumption created.",
      ],
    },
  },

  {
    topicId: "rate-limiter",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Compare token bucket and sliding window on burst behaviour.",
        "Design a distributed limiter and state its race conditions.",
        "Choose a failure policy when the limiter's own store is unreachable.",
      ],
      sources: ["sdi-4"],
      blocks: [
        {
          kind: "prose",
          text: "A rate limiter protects a system from too much of a good thing: abuse, runaway clients, retry storms. The interesting design decisions are not the algorithm — they are where the state lives, what happens under concurrency, and what the limiter does when it is broken.",
        },
        {
          kind: "table",
          caption: "Algorithms",
          columns: ["Algorithm", "Allows bursts?", "State", "Notes"],
          rows: [
            ["Fixed window counter", "Yes — 2× at the boundary", "One counter per window", "Simplest; the boundary burst is a real abuse vector"],
            ["Sliding window log", "No", "One timestamp per request", "Precise; memory grows with request rate"],
            ["Sliding window counter", "Smoothly bounded", "Two counters", "Good approximation; the common production choice"],
            ["Token bucket", "Yes, up to bucket size", "Bucket level + refill rate", "Separates average rate from burst allowance"],
            ["Leaky bucket", "No — output is smoothed", "Queue depth", "Shapes traffic rather than admitting it"],
          ],
        },
        {
          kind: "formula",
          label: "Token bucket",
          expression: "tokens = min(capacity, tokens + rate × Δt);  admit if tokens ≥ 1, then tokens -= 1",
          note: "rate sets the sustained throughput; capacity sets the largest burst. Two independent knobs, which is why it is popular.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The fixed-window boundary burst",
          text: "With a limit of 100 per minute, a client can send 100 at 12:00:59 and 100 at 12:01:00 — 200 requests in one second, while technically never exceeding 100 in any calendar minute. A sliding window fixes this; a fixed window does not.",
        },
        { kind: "heading", text: "Distributed rate limiting" },
        {
          kind: "prose",
          text: "With many gateway instances, the counter must be shared. A Redis INCR with an expiry is the standard implementation, and it introduces two problems. First, the read-modify-write is a race: two instances can both read 99 and both admit. The fix is an atomic operation (INCR plus conditional expiry, or a Lua script), not a lock. Second, the limiter store becomes a hard dependency on the request path.",
        },
        {
          kind: "formula",
          label: "Redis limiter, atomically",
          expression: "MULTI  INCR key  EXPIRE key window  EXEC   — admit when the result ≤ limit",
          note: "Simplest correct version. For sliding windows use a sorted set of timestamps or two counters with a weighted blend.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Latency budget: one more hop on every request",
          text: "Every limited request now costs a round trip to the limiter store. At p99 that round trip has its own tail. Local token buckets with periodic reconciliation let most decisions be local, at the cost of approximate global accuracy — usually the right trade.",
        },
        { kind: "heading", text: "The failure policy is the design" },
        {
          kind: "list",
          items: [
            "Fail open: if the limiter is unreachable, allow the request. Preserves availability; removes protection exactly when a struggling system needs it most.",
            "Fail closed: reject when the limiter is down. Preserves protection; converts a limiter outage into a full outage.",
            "Local fallback: fall back to a per-instance limit. Keeps protection at reduced accuracy and keeps serving. This is usually the best answer, and it is rarely the first one given.",
          ],
        },
        {
          kind: "prose",
          text: "State your choice and its consequence explicitly. 'We fail open, accepting that a limiter outage means unbounded traffic for its duration' is a defensible engineering position. 'We use Redis' is not a failure policy.",
        },
        {
          kind: "prose",
          text: "Returning HTTP 429 with a Retry-After header is part of the contract: a limiter that rejects without telling the client when to come back invites the retry storm it was meant to prevent.",
        },
      ],
    },
    checks: [
      {
        id: "p5-rate-1",
        kind: "mcq",
        prompt: "What is the fixed-window counter's main weakness?",
        options: [
          "It uses too much memory",
          "A client can send 2× the limit across a window boundary",
          "It cannot be distributed",
          "It does not allow bursts",
        ],
        answer: "A client can send 2× the limit across a window boundary",
        hint: "Consider the last second of one window and the first of the next.",
        explanation:
          "Each window is evaluated independently, so the boundary admits up to twice the limit in a short interval. A sliding window or token bucket bounds this.",
      },
      {
        id: "p5-rate-2",
        kind: "mcq",
        prompt: "In a token bucket, which parameter controls the largest burst?",
        options: ["The refill rate", "The bucket capacity", "The window length", "The client count"],
        answer: "The bucket capacity",
        hint: "How many tokens can accumulate while idle?",
        explanation:
          "Capacity bounds the burst; refill rate bounds the sustained throughput. Keeping them independent is the appeal of the algorithm.",
      },
      {
        id: "p5-rate-3",
        kind: "mcq",
        prompt: "Two gateway instances both read a counter of 99 against a limit of 100. What is the correct fix?",
        options: [
          "Add a mutex around the read",
          "Use a single atomic operation (INCR plus expiry, or a Lua script)",
          "Increase the limit",
          "Use a fixed window instead",
        ],
        answer: "Use a single atomic operation (INCR plus expiry, or a Lua script)",
        hint: "The race is between the read and the write.",
        explanation:
          "The check and the increment must be one atomic step. A distributed lock is slower and introduces its own failure modes.",
      },
      {
        id: "p5-rate-4",
        kind: "mcq",
        prompt: "Which failure policy keeps some protection when the limiter store is unreachable?",
        options: ["Fail open", "Fail closed", "Fall back to per-instance local limits", "Retry the limiter indefinitely"],
        answer: "Fall back to per-instance local limits",
        hint: "Which option keeps serving AND keeps limiting?",
        explanation:
          "Local limits are approximate globally (each instance allows its own share) but they preserve both availability and a bound on traffic.",
      },
    ],
    review: [
      {
        id: "p5-rate-r1",
        kind: "numeric",
        prompt: "A token bucket refills at 50 tokens/s with capacity 200. Starting empty, how many seconds until it is full?",
        answer: 4,
        unit: "s",
        hint: "200 / 50.",
        explanation: "200 tokens at 50 tokens/s takes 4 seconds.",
      },
    ],
    defense: {
      prompt:
        "State your rate limiter's failure policy when its Redis is unreachable, and defend it against the criticism that it removes protection exactly when you need it.",
      rubric: [
        "States one of fail-open / fail-closed / local fallback explicitly.",
        "Describes the concrete consequence during an outage.",
        "Explains why that trade is right for the specific endpoint (payments versus image fetch).",
      ],
    },
  },

  {
    topicId: "consistent-hashing-design",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Size a ring for a stated skew and node count.",
        "Explain how virtual nodes change rebalancing and hot-key behaviour.",
        "Choose between a fixed partition count and a ring for a specific system.",
      ],
      sources: ["sdi-5", "dynamo"],
      blocks: [
        {
          kind: "prose",
          text: "Phase 2 taught the mechanics; this is the design conversation. The question is never 'should we use consistent hashing' in the abstract — it is what the partition function does when nodes join, leave, or get hot.",
        },
        {
          kind: "compare",
          leftTitle: "Fixed partition count",
          rightTitle: "Hash ring with vnodes",
          rows: [
            ["1,000 partitions on 10 nodes; adding a node moves ~100 partitions", "Adding a node moves ~1/(N+1) of keys", "Both bound movement; the ring adapts the granularity itself"],
            ["Partition count is a hard ceiling you must plan", "Vnode count is the tunable knob", "Rings are more flexible, at the cost of more metadata"],
            ["Easy to reason about and to operate", "Better for elastic, heterogeneous clusters", "Choose the simpler one unless elasticity is a real requirement"],
          ],
        },
        {
          kind: "prose",
          text: "Sizing a ring is a variance question. With one vnode per node, ownership is a single random draw and the max-to-mean ratio can easily exceed 3×. With V vnodes, a node's share is the mean of V draws, so the standard deviation falls roughly as 1/√V. In practice 100–200 vnodes per node gives a max/mean ratio typically under 1.5.",
        },
        {
          kind: "formula",
          label: "Ownership variance falls with vnode count",
          expression: "σ ∝ 1/√V",
          note: "Four times the vnodes halves the standard deviation. It does not touch a semantically hot key.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Virtual nodes do not fix a hot key",
          text: "If one object is requested 10,000×/s and its key maps to one node, adding vnodes only changes *which* node is hot. The real fixes are caching that object at the edge, replicating it, or splitting it artificially (sharded counters).",
        },
        {
          kind: "prose",
          text: "In a cache tier the ring has an extra benefit: a node removal invalidates only its share of the cache. With modulo hashing, removing one node of ten invalidates essentially the entire cache, which is a thundering-herd event against the database — the exact failure the cache existed to prevent.",
        },
        {
          kind: "flow",
          title: "The design conversation, in order",
          steps: [
            "What is the shard key and what is its skew?",
            "How often will the node set change?",
            "How much movement is acceptable per change?",
            "What happens to hot keys under each scheme?",
          ],
        },
      ],
    },
    checks: [
      {
        id: "p5-hash-1",
        kind: "mcq",
        prompt: "Why is removing one node from a 10-node modulo-hashed cache so damaging?",
        options: [
          "The node holds too much data",
          "Almost every key changes owner, invalidating the whole cache at once",
          "The ring becomes unbalanced",
          "Replication factor drops",
        ],
        answer: "Almost every key changes owner, invalidating the whole cache at once",
        hint: "hash % 10 and hash % 9 rarely agree.",
        explanation:
          "Roughly 90% of keys remap, so the cache empties and every request becomes a miss against the backing store — a thundering herd.",
      },
      {
        id: "p5-hash-2",
        kind: "numeric",
        prompt: "Increasing vnodes from 25 to 100 divides the ownership standard deviation by roughly what factor?",
        answer: 2,
        tolerance: 0.1,
        hint: "σ ∝ 1/√V.",
        explanation: "√(100/25) = 2, so the standard deviation halves.",
      },
      {
        id: "p5-hash-3",
        kind: "mcq",
        prompt: "A single key receives 20% of all traffic. What fixes the hot node?",
        options: [
          "More virtual nodes",
          "More physical nodes",
          "Caching or splitting that specific key",
          "A larger ring",
        ],
        answer: "Caching or splitting that specific key",
        hint: "The imbalance is in the workload, not the hash.",
        explanation:
          "Hash distribution is irrelevant when one key is requested disproportionately. Cache it closer to clients, replicate it, or shard it.",
      },
    ],
    review: [
      {
        id: "p5-hash-r1",
        kind: "mcq",
        prompt: "When is a fixed partition count the better choice over a ring?",
        options: [
          "When the cluster is highly elastic and heterogeneous",
          "When operations are stable, the partition count is plannable, and simplicity matters more than elasticity",
          "When there is a single hot key",
          "When keys are naturally ordered",
        ],
        answer: "When operations are stable, the partition count is plannable, and simplicity matters more than elasticity",
        hint: "Both bound movement. What differs is flexibility versus simplicity.",
        explanation:
          "Fixed partitions are easier to reason about and operate. Rings pay extra metadata and complexity for better elasticity.",
      },
    ],
    defense: {
      prompt:
        "You run a 40-node cache serving 500,000 req/s. Justify your partitioning choice and quantify what happens when you add a node during peak traffic.",
      rubric: [
        "States the scheme, vnode or partition count, and the resulting movement fraction.",
        "Quantifies the miss-rate spike and the load it dumps on the backing store.",
        "Describes a mitigation (warm the new node, ramp traffic, rate-limit the database).",
      ],
    },
  },

  {
    topicId: "kv-store-design",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Compose partitioning, replication and quorums into one design.",
        "Tune R and W for a stated read/write mix and consistency requirement.",
        "Identify the failure that breaks the design.",
      ],
      sources: ["sdi-6"],
      blocks: [
        {
          kind: "prose",
          text: "A key-value store design is where every earlier topic converges: a partitioning function from Phase 2, a replication topology and quorum rule from Phase 3, a storage engine from Phase 2, and a consistency choice from Phase 1. The design work is in the interactions, not the components.",
        },
        {
          kind: "flow",
          title: "The read and write paths",
          steps: [
            "Client → routing/coordinator (partition lookup)",
            "Coordinator → N replicas for the key",
            "Write: quorum W acknowledge, then reply",
            "Read: quorum R respond, newest version wins",
            "Background: hinted handoff, anti-entropy repair",
          ],
        },
        {
          kind: "prose",
          text: "The consistency requirement sets the quorum. If readers must see the latest write, R + W > N. If reads can tolerate staleness in exchange for availability, relax W to 1 and accept divergence with a repair path. State which you chose and why; the number is the design.",
        },
        {
          kind: "table",
          caption: "Tuning for a workload",
          columns: ["Workload", "Quorum", "Consequence"],
          rows: [
            ["Read-heavy profile store (95/5)", "W=2, R=1, N=3", "Fast reads; a stale read is possible but a write is durable on two nodes"],
            ["Session store, availability first", "W=1, R=1, N=3", "Fast and available; divergence repaired asynchronously"],
            ["Configuration/leader election", "W=3, R=2, N=3", "Consistent; unavailable if more than one replica is down"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The design that fails is usually the one with a single coordinator",
          text: "If every request for a key goes through one coordinator, that coordinator is a per-key SPOF and a latency tax. Production designs either make the client partition-aware or replicate the coordinator role.",
        },
        {
          kind: "prose",
          text: "Anti-entropy is the part candidates forget. Quorum reads and writes do not guarantee that every replica eventually holds the latest value — a replica can miss writes while it is down and never be read from afterwards. A background process comparing replicas (Merkle trees, or per-key version vectors) is what makes 'eventually' true rather than aspirational.",
        },
        {
          kind: "list",
          items: [
            "Storage engine: LSM for write-heavy ingest, B-tree for read-heavy point lookups with predictable latency.",
            "Partitioning: consistent hashing with 100+ vnodes for elasticity; fixed partitions if operations are stable.",
            "Replication: N=3 with the quorum chosen from the consistency requirement.",
            "Failure handling: hinted handoff for temporary outages, anti-entropy for permanent divergence.",
            "Tombstones: deletes must be recorded, and they must outlive the maximum repair window or deleted data reappears.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The tombstone resurrection bug",
          text: "Delete a key, the tombstone is garbage-collected, and then an anti-entropy repair from a stale replica restores the deleted value. The tombstone's retention must exceed the longest possible period a replica can be out of contact.",
        },
      ],
    },
    checks: [
      {
        id: "p5-kv-1",
        kind: "mcq",
        prompt: "N=3. A 95%-read workload needs the fastest possible reads while keeping writes durable on two nodes. Which quorum?",
        options: ["W=1, R=1", "W=2, R=1", "W=3, R=3", "W=2, R=2"],
        answer: "W=2, R=1",
        hint: "Minimise R; keep W at a majority.",
        explanation:
          "W=2 puts a write on a majority of the three replicas, and R=1 keeps reads to a single replica. A read can be stale, which is acceptable for a profile store but not for a ledger.",
      },
      {
        id: "p5-kv-2",
        kind: "mcq",
        prompt: "What does anti-entropy repair provide that quorum reads and writes do not?",
        options: [
          "Lower latency",
          "Convergence: replicas that missed writes while down are eventually brought up to date",
          "Higher throughput",
          "Stronger ordering",
        ],
        answer: "Convergence: replicas that missed writes while down are eventually brought up to date",
        hint: "Quorums only touch the replicas that respond.",
        explanation:
          "A replica can be down for every quorum involving its key and be read from afterwards. Anti-entropy is what makes the eventual-consistency claim true.",
      },
      {
        id: "p5-kv-3",
        kind: "mcq",
        prompt: "Why must tombstones outlive the maximum repair window?",
        options: [
          "To save space",
          "Or a repair from a stale replica can resurrect deleted data after the tombstone is gone",
          "Because deletes are expensive",
          "To preserve ordering",
        ],
        answer: "Or a repair from a stale replica can resurrect deleted data after the tombstone is gone",
        hint: "What does a stale replica still hold?",
        explanation:
          "Once the tombstone is collected, the system has no record that the key was deleted, so an old value from an out-of-contact replica wins by default.",
      },
      {
        id: "p5-kv-4",
        kind: "mcq",
        prompt: "What is the risk of routing every request for a key through one coordinator node?",
        options: [
          "Higher storage cost",
          "The coordinator becomes a per-key single point of failure and an added latency hop",
          "Loss of partitioning",
          "Weaker durability",
        ],
        answer: "The coordinator becomes a per-key single point of failure and an added latency hop",
        hint: "Who else can serve that key?",
        explanation:
          "A single coordinator concentrates availability risk and adds a network hop. Partition-aware clients or replicated coordinators remove both.",
      },
    ],
    review: [
      {
        id: "p5-kv-r1",
        kind: "numeric",
        prompt: "N=3 replicas. With W=2, what is the minimum R for R+W>N?",
        answer: 2,
        hint: "R > 3 − 2.",
        explanation: "For a read to be guaranteed to intersect the latest write you need R + W > N, so with N = 3 and W = 2 the minimum is R = 2. R = 1 is legal but can return a stale value.",
      },
    ],
    defense: {
      prompt:
        "Your key-value store drops a replica for two hours. Walk through what happens to reads and writes for its keys, and what has to happen when it returns.",
      rubric: [
        "Explains sloppy quorum or write failure depending on the chosen quorum.",
        "Describes hinted handoff on return and the anti-entropy reconciliation.",
        "Names what would break (tombstone GC, a second failure, read amplification).",
      ],
    },
  },

  {
    topicId: "youtube-views",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Trace a view event from ingest to displayed counter.",
        "Explain pre-aggregation and why the durable total is separate from the live count.",
        "Design an audit reconciliation for counts.",
        "Identify where a count can be lost or double-counted.",
      ],
      sources: ["sdi-14", "youtube-views"],
      blocks: [
        {
          kind: "prose",
          text: "Counting views looks trivial and is not. The naive implementation — UPDATE videos SET views = views + 1 — creates a hot row that every viewer must write, and a single row cannot absorb a popular video's traffic. The scalable design replaces a row update with an asynchronous pipeline and accepts bounded staleness in exchange for throughput.",
        },
        {
          kind: "flow",
          title: "The ingestion path",
          steps: [
            "Client emits a view event (API gateway)",
            "Partitioner routes by video id",
            "Partitioned queue / Kafka append",
            "Stream workers pre-aggregate in memory or Redis",
            "Periodic flush to a durable NoSQL store",
            "Read path merges durable total + recent delta",
          ],
        },
        {
          kind: "prose",
          text: "The read path is where the design gets interesting. Doing a live SUM over the log per request is too expensive; trusting only the durable store is too stale. The standard answer is a merge: a durable total that lags by the flush interval, plus an in-memory delta of recent events, summed at read time. The dashboard shows a number that is both fast and nearly fresh.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Two sources of truth, reconciled",
          text: "The raw event log is the source of truth; the aggregate is a cache of it. An audit worker periodically recomputes counts from raw events and compares them with the aggregates, flagging or correcting drift. Without that reconciliation you have no way to detect a pipeline bug, a duplicate, or a lost batch.",
        },
        {
          kind: "table",
          caption: "Where counts go wrong",
          columns: ["Failure", "Effect", "Detection"],
          rows: [
            ["Duplicate delivery, non-idempotent sink", "Over-count", "Event-id dedupe; audit comparison"],
            ["Offset committed before sink write", "Under-count", "Audit recount from raw log"],
            ["Worker crash mid-batch without checkpoint", "Over-count on replay (or under with at-most-once)", "Atomic checkpoint with state"],
            ["Bot/fraud traffic", "Inflated count", "Separate validation pipeline; discard before aggregation"],
          ],
        },
        {
          kind: "prose",
          text: "Fraud handling deserves its own path. Validation (is this a real view?) is a different question from aggregation (how many real views?), and mixing them makes both harder. A common design puts events into a suspicious queue for asynchronous validation, and only validated events reach the counting pipeline.",
        },
        {
          kind: "formula",
          label: "Aggregation state size",
          expression: "bytes ≈ active videos in window × bytes per counter",
          note: "1M active videos × 40 B ≈ 40 MB — small enough for memory, which is why pre-aggregation works here.",
        },
        {
          kind: "tryIt",
          simulation: "streams",
          instruction:
            "Configure 8 partitions, crash a consumer, and check whether the sink misses anything. Then enable commit-before-sink to see the under-count case the audit worker exists to catch.",
        },
      ],
    },
    checks: [
      {
        id: "p5-yt-1",
        kind: "mcq",
        prompt: "Why is UPDATE ... views = views + 1 on a single row unsuitable at scale?",
        options: [
          "It uses too much disk",
          "Every view must serialise on one hot row, which cannot absorb a popular video's write rate",
          "It breaks the schema",
          "It cannot be replicated",
        ],
        answer: "Every view must serialise on one hot row, which cannot absorb a popular video's write rate",
        hint: "The row is the contention point.",
        explanation:
          "Row-level write serialisation caps throughput per video. Asynchronous aggregation spreads the work across partitions and reduces it to periodic flushes.",
      },
      {
        id: "p5-yt-2",
        kind: "mcq",
        prompt: "What does the read path do to serve a nearly-fresh count?",
        options: [
          "Sums the entire log per request",
          "Merges the durable total with an in-memory delta of recent events",
          "Reads only the durable total",
          "Reads from the client's cache",
        ],
        answer: "Merges the durable total with an in-memory delta of recent events",
        hint: "Neither the durable store alone nor the log alone is acceptable.",
        explanation:
          "The merge gives low latency with bounded staleness. The durable total lags by the flush interval; the delta covers recent events.",
      },
      {
        id: "p5-yt-3",
        kind: "mcq",
        prompt: "Why is an audit worker necessary?",
        options: [
          "To improve latency",
          "To recompute counts from raw events and detect drift caused by duplicates, loss, or bugs",
          "To compress the log",
          "To enforce rate limits",
        ],
        answer: "To recompute counts from raw events and detect drift caused by duplicates, loss, or bugs",
        hint: "Aggregates are derived from the log. How do you verify a derivation?",
        explanation:
          "Without reconciliation there is no detection mechanism. The audit recomputes from the source of truth and compares.",
      },
      {
        id: "p5-yt-4",
        kind: "numeric",
        prompt: "1 million active videos with 40 bytes of counter state each. How many MB of aggregation state?",
        answer: 40,
        unit: "MB",
        hint: "1e6 × 40 bytes, then divide by 1e6 for decimal MB.",
        explanation: "1e6 × 40 = 40 × 10⁶ bytes = 40 decimal MB, comfortably in memory.",
      },
    ],
    review: [
      {
        id: "p5-yt-r1",
        kind: "mcq",
        prompt: "Where should fraudulent views be removed?",
        options: [
          "In the display layer only",
          "In a validation step before events enter the counting aggregation",
          "By subtracting from the durable total later",
          "They cannot be handled",
        ],
        answer: "In a validation step before events enter the counting aggregation",
        hint: "Keep validation and aggregation as separate concerns.",
        explanation:
          "Validating before aggregation keeps the counting path simple and idempotent. Post-hoc subtraction is fragile and hard to reconcile.",
      },
    ],
    defense: {
      prompt:
        "Design the reconciliation between your raw event log and your aggregated counts. Specify what triggers a recount, what you compare, and what you do when they disagree by 0.1% versus 10%.",
      rubric: [
        "Names the raw log as the source of truth and the aggregate as derived.",
        "Specifies a cadence and a comparison metric.",
        "Distinguishes a small drift (alert/repair) from a large one (halt and investigate).",
      ],
    },
  },

  {
    topicId: "microservices-patterns",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Apply Saga, CQRS and Transactional Outbox to the same failing request.",
        "Explain what each pattern does NOT guarantee.",
        "Choose a consistency mechanism for a stated business operation.",
      ],
      sources: ["microservices-io"],
      blocks: [
        {
          kind: "prose",
          text: "Splitting a monolith into services splits its transactions too. A business operation that used to be one ACID transaction now spans several databases owned by different teams, and two-phase commit is usually rejected because of its blocking failure mode. The three patterns here are the standard replacements, and each one trades a different property.",
        },
        { kind: "heading", text: "Saga: compensation instead of rollback" },
        {
          kind: "prose",
          text: "A saga is a sequence of local transactions. Each service commits its own change and publishes an event that triggers the next step. If a later step fails, the saga runs compensating transactions for the completed steps in reverse order.",
        },
        {
          kind: "flow",
          title: "Order saga",
          steps: [
            "Order service: create order (pending)",
            "Payment service: charge card",
            "Inventory service: reserve stock ← fails",
            "Compensate: refund payment",
            "Compensate: cancel order",
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Compensation is not rollback",
          text: "A refund is not the same as never having charged. Compensations can fail, can be visible to the customer, and may be impossible (you cannot un-send an email). Sagas give eventual consistency with visible intermediate states — that is the honest description, and it must be reflected in the product design.",
        },
        { kind: "heading", text: "CQRS: separate the write model from the read model" },
        {
          kind: "prose",
          text: "Command Query Responsibility Segregation uses one model for writes (validated, normalised, transactional) and separate materialised views for reads (denormalised for specific queries). The write model publishes events; the read models consume them and update projections.",
        },
        {
          kind: "list",
          items: [
            "Each read view can be shaped for exactly one query, so reads are fast and simple.",
            "Read models are eventually consistent with the write model — the read-your-own-writes problem becomes a product problem.",
            "Rebuilding a projection is possible because events are retained, which is a genuine operational advantage.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "CQRS without a UI strategy is a bug factory",
          text: "If a user creates a record and the list view does not show it for 300 ms, that is a support ticket. Either the write response includes the optimistic state, or the client waits for the projection offset to catch up before redirecting.",
        },
        { kind: "heading", text: "Transactional Outbox: make the write and the event atomic" },
        {
          kind: "prose",
          text: "The problem: a service must update its database and publish an event, and the two must not disagree. Writing the database and then publishing is two operations — a crash between them loses the event. Publishing first and then writing is worse: an event for a change that never happened.",
        },
        {
          kind: "prose",
          text: "The outbox pattern solves it inside a single local transaction: write the business row and an outbox row together. A separate relay process reads the outbox and publishes to the broker, marking rows as sent. The local transaction is atomic, so the event and the state change can never diverge. The relay can publish twice (crash after publish, before marking), so consumers must be idempotent.",
        },
        {
          kind: "code",
          language: "sql",
          caption: "One transaction, two writes, no distributed commit",
          code: `BEGIN;
  INSERT INTO orders (id, user_id, total, status)
    VALUES ('o-1', 'u-9', 4200, 'placed');
  INSERT INTO outbox (id, aggregate_id, type, payload)
    VALUES (gen_random_uuid(), 'o-1', 'OrderPlaced',
            '{"orderId":"o-1","total":4200}');
COMMIT;  -- the relay tails outbox and publishes; duplicates are possible`,
        },
        {
          kind: "table",
          caption: "Choosing among the three",
          columns: ["Need", "Pattern", "What it does not give you"],
          rows: [
            ["Multi-service business transaction with compensations", "Saga", "True atomicity or invisible intermediate states"],
            ["Fast, query-specific read models", "CQRS", "Immediate read consistency"],
            ["Atomic state change plus event publication", "Transactional Outbox", "Exactly-once delivery (duplicates are possible)"],
          ],
        },
      ],
    },
    checks: [
      {
        id: "p5-ms-1",
        kind: "mcq",
        prompt: "In a saga, what happens when a later step fails?",
        options: [
          "The database rolls back automatically",
          "Compensating transactions run in reverse order for the completed steps",
          "The saga retries forever",
          "The completed steps are left as-is",
        ],
        answer: "Compensating transactions run in reverse order for the completed steps",
        hint: "There is no distributed transaction to roll back.",
        explanation:
          "Each step committed locally, so undoing requires an explicit compensating action. Compensations may be imperfect or user-visible.",
      },
      {
        id: "p5-ms-2",
        kind: "mcq",
        prompt: "What does the transactional outbox guarantee?",
        options: [
          "Exactly-once delivery",
          "The local state change and the event recording are committed atomically",
          "Immediate read consistency",
          "No duplicate events",
        ],
        answer: "The local state change and the event recording are committed atomically",
        hint: "The relay can crash after publishing.",
        explanation:
          "Atomicity is inside one database. Delivery can still duplicate, so consumers must be idempotent — a fact the pattern makes explicit rather than hides.",
      },
      {
        id: "p5-ms-3",
        kind: "mcq",
        prompt: "A user creates a record and the CQRS list view does not show it. What is the correct characterisation?",
        options: [
          "A bug in the database",
          "Expected eventual consistency that the UI must handle",
          "A partition failure",
          "A violation of ACID",
        ],
        answer: "Expected eventual consistency that the UI must handle",
        hint: "Read models lag the write model by design.",
        explanation:
          "CQRS read models are eventually consistent. The interface must either show the optimistic state or wait for the projection offset.",
      },
      {
        id: "p5-ms-4",
        kind: "mcq",
        prompt: "Which pattern solves 'update the database and publish an event without a distributed transaction'?",
        options: ["Saga", "CQRS", "Transactional Outbox", "Two-phase commit"],
        answer: "Transactional Outbox",
        hint: "One local transaction writes both.",
        explanation:
          "Writing the business row and the outbox row in one local transaction makes the two inseparable; a relay publishes afterwards.",
      },
    ],
    review: [
      {
        id: "p5-ms-r1",
        kind: "mcq",
        prompt: "Why is a refund not equivalent to a rollback in a saga?",
        options: [
          "It costs more",
          "It is a new visible transaction, so the customer observes both the charge and the refund",
          "It is slower",
          "It requires 2PC",
        ],
        answer: "It is a new visible transaction, so the customer observes both the charge and the refund",
        hint: "Compensation is a forward action, not an undo.",
        explanation:
          "The original step committed. A compensating action creates a second, observable event, which is why saga-based systems must design for visible intermediate states.",
      },
    ],
    defense: {
      prompt:
        "A checkout flow spans orders, payments and inventory. Choose between a saga and 2PC, then explain how you would handle a payment that succeeds but whose response is lost.",
      rubric: [
        "Justifies the choice against availability and blocking risk.",
        "Handles the ambiguous outcome with an idempotency key on the payment call.",
        "Describes the compensating path and the user-visible state during it.",
      ],
    },
  },

  {
    topicId: "industry-case-studies",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Explain H3 indexing as a workload-specific partitioning choice.",
        "Explain what chaos engineering actually tests.",
        "Evaluate a design against the six Well-Architected pillars.",
        "Treat observability as a design input, not an afterthought.",
      ],
      sources: ["uber", "netflix", "aws"],
      blocks: [
        {
          kind: "prose",
          text: "Production case studies are useful only if you extract the *reasoning* rather than the components. 'Uber uses H3' is trivia. 'Uber needs to index moving points so that nearby-entity queries are a constant-time cell lookup rather than a radius scan, and it accepts the distortion that a hexagonal grid introduces near cell boundaries' is a design decision you can transfer.",
        },
        { kind: "heading", text: "Uber: geospatial indexing and gateways" },
        {
          kind: "prose",
          text: "Matching riders to nearby drivers is a spatial query at very high volume. Querying a geospatial database by radius for every request does not scale. H3 assigns each location to a hexagonal cell at a chosen resolution, so 'drivers near me' becomes 'drivers in these cells plus their neighbours' — an indexed key lookup. The cost is approximation: a hexagon has a fixed size, so the query is a cell neighborhood, not an exact radius.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The transferable pattern",
          text: "Convert a continuous query into a discrete index lookup, then accept a bounded approximation error. That is the same move as bucketing timestamps for time-series queries, and as consistent hashing for partition lookup.",
        },
        {
          kind: "prose",
          text: "Uber's gateway layer is the other half: a single entry point that handles authentication, rate limiting, routing and protocol translation, so individual services do not reimplement them. That centralisation is the same reason a service mesh exists — and it carries the same risk, which is that the gateway becomes a critical shared dependency.",
        },
        { kind: "heading", text: "Netflix: CDN routing and chaos engineering" },
        {
          kind: "prose",
          text: "Open Connect places caches inside ISPs so popular content is served from network-topologically close locations rather than geographically close ones. The lesson is that 'nearest' in a CDN is a routing-policy question, not a distance question.",
        },
        {
          kind: "prose",
          text: "Chaos engineering is the more transferable idea. Deliberately injecting failures — killing instances, adding latency, breaking a dependency — tests whether the failover path actually works. An untested failover path is an assumption, and the entire Phase 3 discussion of partial failure is about how confidently wrong assumptions can be.",
        },
        {
          kind: "table",
          caption: "What chaos experiments actually validate",
          columns: ["Experiment", "Validates", "Common finding"],
          rows: [
            ["Kill a random instance", "Load balancer health checks and capacity headroom", "The fleet was sized for N, not N−1"],
            ["Add 500 ms to a dependency", "Timeouts, retries, circuit breakers", "Retries amplify the slowdown"],
            ["Make a dependency fail entirely", "Graceful degradation", "The 'optional' service was required"],
            ["Partition the network", "Consensus and lease handling", "One region keeps serving stale writes"],
          ],
        },
        { kind: "heading", text: "AWS: the six pillars as an evaluation frame" },
        {
          kind: "list",
          items: [
            "Operational excellence: can you deploy, observe and roll back safely?",
            "Security: identity, least privilege, encryption, and auditability.",
            "Reliability: recovery from failure, and tested failover.",
            "Performance efficiency: the right resource for the workload, not the largest one.",
            "Cost optimisation: what you are paying for that nobody uses.",
            "Sustainability: the resource footprint of the design.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Every design trades a pillar",
          text: "A multi-region active-active design improves reliability and hurts cost and often sustainability. The professional move is to name the trade rather than claim the design optimises everything.",
        },
        { kind: "heading", text: "Observability as a design input" },
        {
          kind: "prose",
          text: "Metrics, structured logs, traces and audit records are not decoration. If a design cannot answer 'is it working right now?' and 'what happened to this specific request yesterday?', it cannot be operated. That is why an audit trail belongs in the design of anything that counts money or views — it is the mechanism by which you detect the failures the rest of this curriculum catalogued.",
        },
        {
          kind: "prose",
          text: "The three signals worth designing for explicitly: a latency distribution per endpoint (not an average), an error rate broken down by cause, and a saturation signal for every bounded resource — connection pools, queues, thread pools, disk. Saturation is the leading indicator; latency is what users feel after you have already lost.",
        },
      ],
    },
    checks: [
      {
        id: "p5-ind-1",
        kind: "mcq",
        prompt: "Why does Uber use hexagonal cell indexing for nearby-driver queries?",
        options: [
          "Hexagons look better",
          "It converts a continuous radius query into a discrete cell lookup with bounded approximation error",
          "It reduces storage cost",
          "It eliminates the need for a database",
        ],
        answer: "It converts a continuous radius query into a discrete cell lookup with bounded approximation error",
        hint: "What kind of operation does an index make cheap?",
        explanation:
          "Cell indexing turns a spatial scan into key lookups on a cell plus its neighbours. The hexagon shape gives more uniform neighbour distances than a square grid.",
      },
      {
        id: "p5-ind-2",
        kind: "mcq",
        prompt: "What does chaos engineering actually test?",
        options: [
          "Whether the code compiles",
          "Whether the failover and degradation paths work under real failure",
          "Whether the network is fast",
          "Whether the team can fix bugs quickly",
        ],
        answer: "Whether the failover and degradation paths work under real failure",
        hint: "What is an untested failover path?",
        explanation:
          "It converts assumptions into measurements. A design's recovery path is only real if it has been exercised.",
      },
      {
        id: "p5-ind-3",
        kind: "mcq",
        prompt: "Which signal is the leading indicator of an imminent problem?",
        options: ["p99 latency", "Error rate", "Saturation of a bounded resource", "Request volume"],
        answer: "Saturation of a bounded resource",
        hint: "Which one changes before users are affected?",
        explanation:
          "Saturation (queue depth, pool exhaustion) rises before latency and errors follow. It is the signal you can act on early.",
      },
      {
        id: "p5-ind-4",
        kind: "mcq",
        prompt: "A multi-region active-active design improves which pillar and at what cost?",
        options: [
          "Improves cost; hurts reliability",
          "Improves reliability; hurts cost and often sustainability",
          "Improves security; hurts performance",
          "Improves everything equally",
        ],
        answer: "Improves reliability; hurts cost and often sustainability",
        hint: "Duplicated infrastructure is not free.",
        explanation:
          "Running two live regions roughly doubles infrastructure cost and increases the resource footprint, in exchange for regional fault tolerance.",
      },
    ],
    review: [
      {
        id: "p5-ind-r1",
        kind: "mcq",
        prompt: "'Nearest' in a CDN is best determined by:",
        options: [
          "Geographic distance",
          "Network topology and routing policy",
          "Server clock time",
          "Alphabetical order",
        ],
        answer: "Network topology and routing policy",
        hint: "Two locations can be 20 km apart and ten network hops apart.",
        explanation:
          "Placing caches inside ISPs makes the effective distance a routing question. Geographic distance is a weak proxy for network latency.",
      },
    ],
    defense: {
      prompt:
        "Pick a design decision from any case study and evaluate it against three Well-Architected pillars. Name the pillar it knowingly sacrifices.",
      rubric: [
        "States the decision and its mechanism.",
        "Evaluates against at least three pillars with specifics.",
        "Names the sacrificed pillar rather than claiming a free lunch.",
      ],
    },
  },
];
