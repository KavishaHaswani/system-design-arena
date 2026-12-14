import type { TopicContent } from "@/lib/curriculum/types";

export const PHASE_1_CONTENT: TopicContent[] = [
  {
    topicId: "three-pillars",
    lesson: {
      estimatedMinutes: 16,
      objectives: [
        "Distinguish a fault (a component deviating from spec) from a failure (the system no longer serving its user).",
        "Name a load parameter that request rate alone would hide.",
        "Explain why correlated software faults defeat redundancy that works for hardware faults.",
        "Give a concrete mechanism for each of operability, simplicity and evolvability.",
      ],
      sources: ["ddia-1", "sdp"],
      blocks: [
        {
          kind: "prose",
          text: "Almost every design decision later in this curriculum is an answer to one of three questions: does it keep working when something goes wrong, does it keep working when load grows, and will someone be able to change it in two years? Those are reliability, scalability and maintainability. They are not features — they are the properties you are trading against each other every time you add a tier.",
        },
        { kind: "heading", text: "Reliability: the gap between a fault and a failure" },
        {
          kind: "prose",
          text: "A fault is one component deviating from its specification: a disk dies, a packet is dropped, a process throws. A failure is the system as a whole no longer providing the required service. Fault tolerance is the art of preventing faults from becoming failures. That distinction matters because it tells you what to measure: a single dead replica means nothing to a user if the service contract still holds, and a healthy replica set means nothing if every replica runs the same broken build.",
        },
        {
          kind: "list",
          items: [
            "Hardware faults are random and independent — RAID, dual power supplies and multi-node replication handle them well, and at scale they become routine rather than exceptional.",
            "Software faults are systematic and correlated: a runaway process, an exhaustion of a shared resource, a bad deploy. Replication does not help when every replica shares the bug. Process isolation, defensive assertions, telemetry and staged rollouts do.",
            "Human error is a leading cause of outages. The mitigation is not 'be careful' but designing error opportunities away: sandbox environments, fast rollback, automated tests, and monitoring that tells you what actually happened.",
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Fault injection is a design input",
          text: "Netflix's Chaos Monkey deliberately kills production instances. The point is not bravado: an untested failover path is an untested assumption, and assumptions are exactly what fail at 3 a.m.",
        },
        { kind: "heading", text: "Scalability: a question, not a label" },
        {
          kind: "prose",
          text: "It is meaningless to say 'this system scales'. Scalability is the ability to answer a specific question: if load grows by some parameter, what are my options? The parameter matters more than the number. In a timeline service, the number of followers per user dominates — one celebrity post can trigger tens of millions of writes. A design that handles a million evenly-distributed users can collapse on one user with a million followers.",
        },
        {
          kind: "table",
          caption: "Syllabus comparison · operational challenge, root cause, mitigation, trade-off",
          columns: ["Operational challenge", "Root cause", "Mitigation", "Trade-off"],
          rows: [
            [
              "A single server saturates before the traffic does",
              "Every request lands on one machine, so capacity is the box",
              "Split the app tier behind a load balancer; move sessions out of memory",
              "Any node can now serve any request, so every request pays a routing hop and you must keep the tier stateless",
            ],
            [
              "Read latency climbs while writes stay cheap",
              "Every read reaches the primary database",
              "Read replicas plus a cache tier; route read traffic away from the writer",
              "Replicas return stale data, and a cache invalidation bug becomes a correctness bug",
            ],
            [
              "One celebrity post melts one shard",
              "Fan-out work and a hot key concentrate on a single partition",
              "Push versus pull timelines, a dedicated fan-out path, or splitting the hot key",
              "Push wastes writes for inactive followers; pull moves cost to read time; splitting complicates reads",
            ],
            [
              "Bandwidth saturates before request rate does",
              "Large payloads make bytes, not QPS, the bottleneck",
              "Compress, move media to a CDN, chunk uploads",
              "Compression costs CPU and latency; the CDN adds an invalidation problem",
            ],
            [
              "The database load spikes during a cache outage",
              "The cache held the working set, so every miss is a database read",
              "Bound the miss rate, add request coalescing, warm the cache on deploy",
              "Warming costs time and capacity; coalescing adds latency to concurrent misses",
            ],
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Performance problem or scalability problem?",
          text: "A performance problem is a system that is slow for a single user with no load. A scalability problem is a system that is fast for one user and degrades as concurrency rises. The fixes are unrelated, and applying one to the other wastes quarters.",
        },
        { kind: "heading", text: "Maintainability: where the cost actually lives" },
        {
          kind: "prose",
          text: "Most of a system's lifetime cost is paid after it launches. Operability means the system explains itself at runtime — good metrics, predictable behaviour, sensible defaults, automation so an operator is not manually restarting things. Simplicity means removing accidental complexity, the kind that comes from your implementation rather than the problem; the primary tool is a good abstraction, which is exactly what SQL is for disks and what a load balancer is for a fleet. Evolvability is the ease of change, and it follows from the other two.",
        },
        {
          kind: "compare",
          leftTitle: "Accidental complexity",
          rightTitle: "Essential complexity",
          rows: [
            ["A hand-rolled retry loop with three ad-hoc backoff policies", "Retries are genuinely needed because the network is unreliable", "Replace with one shared, tested policy"],
            ["Custom binary protocol invented for a service with one caller", "Serialization is genuinely needed", "Use the boring format until it measurably fails"],
            ["A cache introduced before measuring the read path", "Read load is genuinely the bottleneck", "Measure first; the cache is a fix for a measured problem"],
          ],
        },
        {
          kind: "prose",
          text: "There is a discipline in saying this out loud in a design review: 'this tier exists to solve a measured bottleneck, and here is the new failure mode it adds.' Every tier in the rest of this curriculum should earn that sentence.",
        },
      ],
    },
    checks: [
      {
        id: "p1-pillars-1",
        kind: "mcq",
        prompt: "One replica of a three-replica database crashes. Users still receive correct responses. What happened?",
        options: ["A service failure", "A component fault", "A correlated software fault", "A scalability regression"],
        answer: "A component fault",
        hint: "Judge the externally visible service contract, not the health of one component.",
        explanation:
          "A fault is a component deviating from spec. The system still delivers its contract, so no failure occurred. Correlated software faults are the case where this reasoning breaks down.",
      },
      {
        id: "p1-pillars-2",
        kind: "mcq",
        prompt: "Which failure is replication LEAST able to protect against?",
        options: [
          "A single disk controller failing",
          "A rack losing power",
          "A bug in the request handler deployed to every replica",
          "A network cable being unplugged",
        ],
        answer: "A bug in the request handler deployed to every replica",
        hint: "Ask what the replicas have in common.",
        explanation:
          "Replication protects against independent component failure. A shared code defect is correlated: every replica fails the same way at the same time. That requires staged rollouts, canaries and fast rollback.",
      },
      {
        id: "p1-pillars-3",
        kind: "mcq",
        prompt: "A service is 40 ms for one user with zero concurrency, and 900 ms at 500 concurrent users. Which problem is it?",
        options: ["A performance problem", "A scalability problem", "A reliability problem", "A maintainability problem"],
        answer: "A scalability problem",
        hint: "Compare the single-user latency to the latency under load.",
        explanation:
          "It is fast for a single user and degrades with load — the definition given in the Primer. A performance problem would already be slow at zero load.",
      },
    ],
    review: [
      {
        id: "p1-pillars-r1",
        kind: "mcq",
        prompt: "Which of these is a load parameter rather than a performance metric?",
        options: ["p99 response time", "Followers per user", "Throughput in records/s", "Cache hit rate"],
        answer: "Followers per user",
        hint: "A load parameter describes the demand itself, not how well you served it.",
        explanation:
          "Followers per user describes the shape of the demand and predicts fan-out cost. Throughput and hit rate are outcomes of serving that demand.",
      },
    ],
    defense: {
      prompt:
        "Name a load parameter for a service you know that request rate alone would hide. What would you measure to detect the resulting user-visible failure?",
      rubric: [
        "Identifies a parameter other than QPS (fan-out, payload size, skew, read/write ratio).",
        "Explains the mechanism by which that parameter converts into user-visible harm.",
        "Names a concrete measurement (a percentile, a queue depth, a per-key rate) rather than 'monitoring'.",
      ],
    },
  },

  {
    topicId: "latency-throughput",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Compute nearest-rank percentiles from a raw latency sample.",
        "Explain why the arithmetic mean is the wrong headline number for an online service.",
        "Quantify why a p99 shard becomes a p99 user request under fan-out.",
        "Recall the order-of-magnitude latency numbers that anchor an estimation.",
      ],
      sources: ["ddia-1", "sdp", "sdi-2"],
      blocks: [
        {
          kind: "prose",
          text: "Latency is how long one operation takes. Throughput is how many operations complete per unit time. The design goal is almost never 'minimum latency' or 'maximum throughput' in isolation — it is maximum throughput at an acceptable latency, and those two pull against each other: batching raises throughput and adds per-request waiting.",
        },
        {
          kind: "formula",
          label: "Nearest-rank percentile",
          expression: "rank = ceil(p × n)   then   p-quantile = the value at that 1-based rank of the sorted sample",
          note: "n is the number of observations. With n = 100 and p = 0.99 the rank is 99, so the single slowest sample is NOT p99 — it is p100.",
        },
        {
          kind: "prose",
          text: "Averages are actively misleading for online services. Mean response time is dominated by the volume of fast requests and says nothing about the experience of the users who wait longest — and those users are often the ones with the most data and the highest value. Percentiles answer a different question: what fraction of requests were faster than this?",
        },
        {
          kind: "table",
          caption: "The same sample, three ways to describe it",
          columns: ["Metric", "Value for 98×10 ms, 1×120 ms, 1×800 ms", "What it means"],
          rows: [
            ["Mean", "19 ms", "Arithmetic average — hides both slow requests entirely"],
            ["p50 (median)", "10 ms", "Half the requests were faster than this"],
            ["p99", "120 ms", "99% were faster; one request per hundred was slower"],
            ["p99.9", "800 ms", "With only 100 samples this is just the maximum"],
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Never average percentiles across machines",
          text: "A p99 of 200 ms computed by averaging ten servers' p99 values is not a p99 of anything. You cannot add or average quantiles; you must merge the underlying samples (or use a sketch such as t-digest that supports merging).",
        },
        { kind: "heading", text: "Tail amplification is multiplication, not addition" },
        {
          kind: "prose",
          text: "If a user request fans out to 100 shards and each shard independently has a 1% chance of being slow, the chance that at least one is slow is 1 − 0.99^100 ≈ 63%. The user waits for the slowest shard, so the p99 of the *shards* becomes something close to the median experience of the *user*. This single fact is why tail latency is a system-level property, not a component-level one.",
        },
        {
          kind: "formula",
          label: "Probability that at least one of N independent calls is slow",
          expression: "P(at least one slow) = 1 − (1 − q)^N",
          note: "q is the per-shard probability of exceeding a threshold. At q = 0.01 and N = 100, that is about 63%.",
        },
        {
          kind: "list",
          items: [
            "Hedging: send a duplicate to another replica if the first misses a deadline, and take whichever answers first. Cuts the tail; raises backend load by the hedge rate.",
            "Tied requests: forward the request to a second replica and cancel the loser once one starts. Moves work rather than duplicating it.",
            "Micro-partitioning: split hot data across more servers so one slow shard affects fewer user requests.",
            "Reduce fan-out: fewer shards per request is the cheapest tail-latency fix there is.",
          ],
        },
        {
          kind: "table",
          caption: "Latency numbers worth knowing (orders of magnitude, from Xu Ch. 2)",
          columns: ["Operation", "Approximate time"],
          rows: [
            ["L1 cache reference", "0.5 ns"],
            ["Main memory reference", "100 ns"],
            ["Compress 1 KB (Zippy/Snappy)", "~10 µs"],
            ["Send 2 KB over 1 Gbps", "~20 µs"],
            ["Read 1 MB sequentially from memory", "~250 µs"],
            ["Round trip within one datacenter", "~500 µs"],
            ["Read 1 MB sequentially from SSD", "~1 ms"],
            ["Disk seek (HDD)", "~10 ms"],
            ["Read 1 MB sequentially from HDD", "~30 ms"],
            ["Cross-continent round trip", "~150 ms"],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "These are anchors, not constants",
          text: "A 'round trip in the datacenter' is quoted at 500 µs, but a same-rack switch hop is tens of microseconds while a cross-AZ call can exceed a millisecond. Use these figures to rule designs out by an order of magnitude; never to predict a specific SLO.",
        },
        {
          kind: "tryIt",
          simulation: "latency",
          instruction:
            "Set fan-out to 1 and note p50/p99. Raise fan-out to 12 and watch p99 climb while p50 barely moves. Then enable hedging at the 90th percentile and read the backend-call increase.",
        },
      ],
    },
    checks: [
      {
        id: "p1-lat-1",
        kind: "numeric",
        prompt: "100 requests: 98 take 10 ms, one takes 120 ms, one takes 800 ms. What is p99 in milliseconds? (nearest rank)",
        answer: 120,
        unit: "ms",
        hint: "rank = ceil(0.99 × 100) = 99. The 99th sorted value, not the largest.",
        explanation:
          "The sorted sample has 100 values; rank 99 is the 120 ms request. The 800 ms outlier is rank 100 — that is the maximum, or p100.",
      },
      {
        id: "p1-lat-2",
        kind: "numeric",
        prompt: "A request fans out to 40 independent shards, each with a 1% chance of being slow. What percentage of user requests waits on at least one slow shard? (one decimal place)",
        answer: 33.1,
        unit: "%",
        tolerance: 0.6,
        hint: "1 − 0.99^40, then convert to a percentage.",
        explanation:
          "1 − 0.99^40 ≈ 0.331, so about 33.1% of user requests are affected by a slow shard even though only 1% of shards are slow.",
      },
      {
        id: "p1-lat-3",
        kind: "mcq",
        prompt: "You have ten servers' p99 latency values. What is the correct way to report a fleet-wide p99?",
        options: [
          "Average the ten p99 values",
          "Take the median of the ten p99 values",
          "Merge the underlying request samples and compute the percentile once",
          "Take the maximum of the ten p99 values",
        ],
        answer: "Merge the underlying request samples and compute the percentile once",
        hint: "Quantiles are not additive.",
        explanation:
          "Quantiles cannot be averaged, added or median-of'd meaningfully. Merge the raw samples, or use a mergeable sketch like t-digest or HdrHistogram.",
      },
      {
        id: "p1-lat-4",
        kind: "mcq",
        prompt: "Which intervention reduces p99 tail latency without increasing total backend work?",
        options: [
          "Hedging every request to a second replica",
          "Tied requests: forward redundantly, cancel the loser once one responds",
          "Retrying failed requests three times",
          "Raising the client timeout",
        ],
        answer: "Tied requests: forward redundantly, cancel the loser once one responds",
        hint: "Hedging is optimistic duplication; which option reclaims the wasted work?",
        explanation:
          "Tied requests move work rather than duplicating it — cancellation reclaims the losing copy. Hedging genuinely increases backend load; retries and longer timeouts do nothing for the tail.",
      },
    ],
    review: [
      {
        id: "p1-lat-r1",
        kind: "numeric",
        prompt: "94 samples at 12 ms, 3 at 75 ms, 3 at 900 ms (n = 100). What is p95 in ms?",
        answer: 75,
        unit: "ms",
        hint: "Rank 95 falls in the 75 ms group: ranks 95, 96, 97.",
        explanation: "Ranks 1–94 are 12 ms, 95–97 are 75 ms, 98–100 are 900 ms. p95 sits at rank 95 → 75 ms.",
      },
    ],
    defense: {
      prompt:
        "Your p50 is 40 ms and your p99 is 900 ms. A product manager wants to improve 'average speed'. Which number do you attack, and what does the fix cost?",
      rubric: [
        "Distinguishes the typical experience from the tail rather than optimizing the mean.",
        "Identifies a plausible tail cause (contention, GC, a slow dependency, one hot shard).",
        "Names the cost of the fix (extra backend load for hedging, complexity for micro-partitioning).",
      ],
    },
  },

  {
    topicId: "back-of-envelope",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Convert DAU and per-user actions into average and peak QPS.",
        "Size retained storage including replicas and retention period.",
        "Convert an availability target into an allowed downtime budget.",
        "State assumptions and label units, and know when precision is irrelevant.",
      ],
      sources: ["sdi-2", "sdp"],
      blocks: [
        {
          kind: "prose",
          text: "Back-of-the-envelope estimation exists to rule designs out before you build them. It is not about precision — it is about being wrong by a factor of 2 rather than a factor of 1,000. The three numbers that decide most early-stage designs are peak QPS, retained bytes, and the availability budget.",
        },
        {
          kind: "formula",
          label: "Average QPS",
          expression: "QPS_avg = (DAU × actions per user per day) / 86,400 s",
          note: "Then apply a stated peak multiplier — Xu uses 2×; measured traces are always better than a guess.",
        },
        {
          kind: "prose",
          text: "Worked example. 864,000 daily users making 12 calls each produce 10,368,000 calls per day. Dividing by 86,400 gives 120 QPS average. At a 2× peak multiplier you size for 240 QPS; at 3× you size for 360 QPS. Say which multiplier you used and why, because that single number often decides whether the design needs a queue.",
        },
        {
          kind: "formula",
          label: "Retained storage",
          expression: "bytes = daily writes × payload bytes × retention days × replication factor",
          note: "Add index overhead (commonly 10–30%), then compare decimal GB (10⁹) with GiB (2³⁰) before quoting a number.",
        },
        {
          kind: "prose",
          text: "1,000,000 events/day × 300 B × 10 days × 3 replicas = 9 × 10⁹ bytes = 9 decimal GB. Note what is NOT included: indexes, tombstones, compaction overhead and free-space headroom. A design that quotes exactly 9 GB with no headroom is a design that fills its disk.",
        },
        {
          kind: "formula",
          label: "Availability budget",
          expression: "allowed downtime = (1 − availability) × window",
          note: "99.9% over a 365-day year is 8.76 hours; over a 30-day month it is 43.2 minutes. Always state the window.",
        },
        {
          kind: "table",
          caption: "Downtime budgets (Xu Ch. 2)",
          columns: ["Availability", "Downtime per year", "Downtime per day"],
          rows: [
            ["99% (two nines)", "~3.65 days", "~14.4 minutes"],
            ["99.9% (three nines)", "~8.76 hours", "~1 minute 26 seconds"],
            ["99.99% (four nines)", "~52.6 minutes", "~8.6 seconds"],
            ["99.999% (five nines)", "~5.26 minutes", "~864 milliseconds"],
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Four nines and a single-region database",
          text: "52.6 minutes of downtime per year is roughly one failed deploy plus one bad migration. If your design has a single primary with a manual failover that takes ten minutes, you have already spent a fifth of the annual budget on one event.",
        },
        {
          kind: "prose",
          text: "Cache sizing uses Pareto's 80/20 rule as a hypothesis: budget RAM for roughly the hottest 20% of daily read traffic, then verify the real hit rate against an access trace. The rule is a starting assumption, not a physical law, and a single hot key can make it badly wrong.",
        },
        {
          kind: "list",
          ordered: true,
          items: [
            "Round aggressively. 99,987 / 9.1 becomes 100,000 / 10 = 10,000. Interviewers score the framework, not your long division.",
            "State every assumption out loud: read/write ratio, payload size, peak multiplier, retention.",
            "Label every unit. 500 MB/day and 10,000 QPS are different dimensions; conflating them is the most common estimation error.",
            "Sanity-check against something known: does 240 QPS fit on one node? Does 9 GB fit in RAM?",
          ],
        },
      ],
    },
    checks: [
      {
        id: "p1-est-1",
        kind: "numeric",
        prompt: "864,000 daily active users each make 12 requests per day. What is the average QPS?",
        answer: 120,
        unit: "QPS",
        hint: "Multiply, then divide by 86,400.",
        explanation: "864,000 × 12 = 10,368,000 requests per day; / 86,400 s = 120 QPS.",
      },
      {
        id: "p1-est-2",
        kind: "numeric",
        prompt: "1 million events/day at 300 bytes each, retained 10 days, replicated 3×. Storage in decimal GB (ignore index overhead)?",
        answer: 9,
        unit: "GB",
        tolerance: 0.1,
        hint: "1e6 × 300 × 10 × 3 = ? then divide by 1e9.",
        explanation: "1e6 × 300 × 10 × 3 = 9 × 10⁹ bytes = 9 decimal GB.",
      },
      {
        id: "p1-est-3",
        kind: "numeric",
        prompt: "A service promises 99.95% availability. How many minutes of downtime per 30-day month does that allow? (one decimal place)",
        answer: 21.6,
        unit: "minutes",
        tolerance: 0.3,
        hint: "30 days = 43,200 minutes. Multiply by the failure fraction.",
        explanation: "43,200 × 0.0005 = 21.6 minutes per 30-day month.",
      },
      {
        id: "p1-est-4",
        kind: "mcq",
        prompt: "Which statement about an estimate of '9 GB of storage' is the most professionally useful?",
        options: [
          "It is precise, so capacity planning is complete",
          "It excludes indexes, compaction and headroom, so provision meaningfully more",
          "It is wrong because GB means 2³⁰ bytes",
          "Storage estimates do not need assumptions",
        ],
        answer: "It excludes indexes, compaction and headroom, so provision meaningfully more",
        hint: "What did the formula in the lesson deliberately leave out?",
        explanation:
          "The formula counts payload bytes for live rows only. Indexes, tombstones, compaction working space and free-space headroom all add on top — 10–30% for indexes is a common starting assumption.",
      },
    ],
    review: [
      {
        id: "p1-est-r1",
        kind: "numeric",
        prompt: "2,000 responses per second, each 500 bytes. What is the egress bandwidth in Mbps (decimal, 1 Mb = 10⁶ bits)?",
        answer: 8,
        unit: "Mbps",
        tolerance: 0.1,
        hint: "bytes/s × 8, then divide by 10⁶.",
        explanation: "2,000 × 500 = 1,000,000 bytes/s; × 8 = 8,000,000 bits/s = 8 Mbps.",
      },
    ],
    defense: {
      prompt:
        "Which of your assumptions would you measure first before committing budget, and how does the design change if it is off by 2×?",
      rubric: [
        "Picks a load-bearing assumption (peak multiplier, payload size, read/write ratio) rather than a cosmetic one.",
        "Describes a measurement that would settle it (a production trace, a load test).",
        "States a concrete design change under the 2× case, not 'we would scale'.",
      ],
    },
  },

  {
    topicId: "data-models",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Choose relational, document or graph from a stated access pattern.",
        "Explain schema-on-write versus schema-on-read with a real consequence for each.",
        "Explain why the relational model displaced the network model.",
        "Identify the query that makes a document model a poor fit.",
      ],
      sources: ["ddia-2"],
      blocks: [
        {
          kind: "prose",
          text: "A data model is the most consequential decision in a system because it determines not just how the code is written but how the engineers think about the problem. The choice is not ideological — it follows from the questions the system must answer.",
        },
        {
          kind: "list",
          items: [
            "Application layer: real-world entities modelled as objects in code.",
            "Logical model: those objects expressed as documents, relations or graph nodes.",
            "Storage engine: that model represented as bytes in memory or on disk.",
            "Hardware: those bytes represented as magnetic fields or electrical charge.",
          ],
        },
        {
          kind: "prose",
          text: "Each layer hides the one below it. The reason to understand the lower layers is that they leak: a document read that looks like one operation can become several when the document outgrows a page, and a join that looks free can be a shuffle across a network.",
        },
        { kind: "heading", text: "Relational versus document: the impedance mismatch" },
        {
          kind: "prose",
          text: "A LinkedIn-style profile — positions, education, contact info — is a tree. In a relational store you shred it across tables with foreign keys and reassemble it with joins. In a document store you keep the tree as one document, and loading the profile is one read with strong locality. That locality advantage is real and is the main reason document databases exist.",
        },
        {
          kind: "compare",
          leftTitle: "Document model",
          rightTitle: "Relational model",
          rows: [
            ["Whole aggregate in one read — excellent locality", "Nested data requires joins or denormalisation", "Choose document when the aggregate is always read together"],
            ["One-to-many is natural (nested arrays)", "Many-to-many is natural (join table)", "Choose relational when entities are shared between aggregates"],
            ["Schema-on-read: the reader must tolerate unknown shapes", "Schema-on-write: the database enforces structure", "Schema-on-read still has a schema — it lives in your code"],
            ["Duplication is expected; updates to shared data are expensive", "Normalisation prevents update anomalies", "Duplication turns a write into N writes"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Schema-on-read still has a schema",
          text: "Storing arbitrary JSON does not remove the schema; it moves enforcement from the database to every reader. The analogy is static versus dynamic typing: dynamic typing does not eliminate types, it defers the check.",
        },
        { kind: "heading", text: "Why relational won: the query optimizer" },
        {
          kind: "prose",
          text: "In the 1970s the network model (CODASYL) let records have multiple parents via disk pointers called access paths. Queries walked those paths with cursors. When the access path changed — or when the data volume made a different path faster — the query code had to be rewritten. The relational model's victory was not about joins. It was that SQL is declarative: you state what you want, and the optimizer chooses the access path, so the physical layout can change without touching application code.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "History rhymes",
          text: "Kleppmann notes that document databases recapitulate the hierarchical model (IBM IMS) of the 1960s, and that MongoDB later added an aggregation pipeline — effectively reinventing SQL over documents. The convergence is the interesting part: relational engines added JSON, document stores added transactions and declarative query.",
        },
        { kind: "heading", text: "Graph models: when relationships are the data" },
        {
          kind: "prose",
          text: "When many-to-many relationships dominate and the interesting questions traverse several hops, a graph is the natural model. Property graphs hold vertices and edges with key-value properties and are queried with Cypher's arrow syntax. Triple stores hold (subject, predicate, object) statements queried with SPARQL. Datalog derives facts from rules. All of them can be expressed in SQL with recursive CTEs — the syntax is just clumsy, which is a real cost when the traversal is the core of your product.",
        },
        {
          kind: "table",
          caption: "Starting model by access pattern",
          columns: ["Dominant access pattern", "Natural model", "Failure to watch for"],
          rows: [
            ["Self-contained aggregate, read as a unit", "Document", "Shared entities force duplication or extra fetches"],
            ["Tabular data with moderate joins and constraints", "Relational", "Deep nesting turns into join fan-out"],
            ["Multi-hop relationships as the product", "Graph", "Mostly point lookups make it pure operational cost"],
          ],
        },
        {
          kind: "table",
          caption: "Syllabus comparison · the four papers, side by side",
          columns: ["System", "Data Model", "Storage Basis", "Consistency", "Key Innovation"],
          rows: [
            [
              "GFS (2003)",
              "Flat namespace of large immutable chunks, append-oriented files",
              "Commodity disks, 64 MB chunks, three replicas",
              "Single master for metadata; lease-based mutation ordering",
              "Separating metadata from bulk data so one master can coordinate petabytes",
            ],
            [
              "Bigtable (2006)",
              "Sparse, distributed, persistent multi-dimensional sorted map (row, column, timestamp)",
              "SSTables on GFS with a shared log and memtable",
              "Single-row atomicity; strong within a row, no cross-row transactions",
              "Tablet splitting plus a three-level metadata hierarchy (Chubby → root → METADATA)",
            ],
            [
              "Dynamo (2007)",
              "Key-value; opaque values, no schema",
              "Local storage engines behind a partitioned, replicated ring",
              "Tunable quorums (R + W > N), eventual convergence via anti-entropy",
              "Consistent hashing with vnodes plus sloppy quorum and hinted handoff for availability",
            ],
            [
              "Spanner (2012)",
              "Relational tables with a hierarchical directory layout",
              "Colossus (GFS successor) with Paxos groups per split",
              "Externally consistent / linearizable, including cross-shard transactions",
              "TrueTime: bounded clock uncertainty turns commit-wait into a measurable interval",
            ],
          ],
        },
      ],
    },
    checks: [
      {
        id: "p1-model-1",
        kind: "mcq",
        prompt: "Primary query: 'find accounts connected to this one through any chain of shared employers or boards, up to 3 hops.' Which starting model fits best?",
        options: ["Document aggregate", "Relational with heavy normalisation", "Graph with labelled edges", "Flat event log"],
        answer: "Graph with labelled edges",
        hint: "The query is defined by relationship traversal, not by aggregate shape.",
        explanation:
          "Multi-hop traversal over mixed relationship types is exactly what graph models optimise for. In SQL it is a recursive CTE that gets clumsy as hop count grows.",
      },
      {
        id: "p1-model-2",
        kind: "mcq",
        prompt: "What does a declarative query language like SQL supply that an imperative traversal does not?",
        options: [
          "A fixed physical read order",
          "The conditions the result must satisfy, leaving path selection to the optimizer",
          "Guaranteed lower latency",
          "Automatic denormalisation",
        ],
        answer: "The conditions the result must satisfy, leaving path selection to the optimizer",
        hint: "Think about what the network model forced developers to hardcode.",
        explanation:
          "Declarative querying separates the result specification from the execution plan, which is what lets the engine change plans (and let the physical schema evolve) without rewriting application queries.",
      },
      {
        id: "p1-model-3",
        kind: "mcq",
        prompt: "Which change would most likely make a document model a poor fit?",
        options: [
          "The percentage of profiles read as a whole increases",
          "The reference data for each user becomes fully self-contained",
          "Organisations become first-class entities shared by thousands of profiles and must update centrally",
          "Profiles grow from 20 fields to 40 fields",
        ],
        answer: "Organisations become first-class entities shared by thousands of profiles and must update centrally",
        hint: "Which option turns a tree into a many-to-many graph?",
        explanation:
          "Shared entities break the tree. If embedded, one organisation rename becomes thousands of document rewrites; if referenced, you need joins — which is the relational case.",
      },
    ],
    review: [
      {
        id: "p1-model-r1",
        kind: "mcq",
        prompt: "An immutable résumé document is always fetched whole and shares no references with other documents. Natural starting model?",
        options: ["Graph", "Document", "Wide-column", "Triple store"],
        answer: "Document",
        hint: "Start from the read boundary and the shape of the aggregate.",
        explanation:
          "One read, one self-contained tree, no shared references: the document model gives the best locality with none of its duplication cost.",
      },
    ],
    defense: {
      prompt:
        "Describe one plausible future query or update that would make your initial data model a poor fit, and the migration path out.",
      rubric: [
        "Names a concrete query, not a vague 'future scale' concern.",
        "Explains the mechanism by which the current model becomes expensive (joins, rewrites, traversal).",
        "Proposes a migration path with a stated intermediate state rather than a rewrite.",
      ],
    },
  },

  {
    topicId: "encoding-evolution",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Define backward and forward compatibility and test both directions.",
        "Explain how Protobuf field tags enable evolution and what recycling a tag breaks.",
        "Explain Avro writer/reader schema resolution and why it needs the writer schema.",
        "Identify the read-modify-write path that silently drops new fields.",
      ],
      sources: ["ddia-4"],
      blocks: [
        {
          kind: "prose",
          text: "Encoding is the translation between in-memory structures, which are optimised for the CPU (pointers, padding), and byte sequences, which are optimised for transport and storage. In a distributed system the interesting problem is not the format — it is what happens when two versions of your code disagree about it, which is the normal state during any rolling deploy.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Two directions, two difficulties",
          text: "Backward compatibility: new code reads old data — usually easy, because the author of the new code knows the old format. Forward compatibility: old code reads new data — harder, because old code must ignore additions it has never heard of.",
        },
        { kind: "heading", text: "Text formats and their sharp edges" },
        {
          kind: "list",
          items: [
            "JSON cannot distinguish integers from floats: common IEEE-754 parsers lose precision above 2⁵³, which is why some APIs return large identifiers twice, as a number and a string.",
            "Neither JSON nor XML supports raw binary natively; Base64 inflates payloads by about 33% before any other encoding cost.",
            "Binary JSON variants such as MessagePack and BSON add type markers but still embed field names in every record, so the savings over textual JSON are modest.",
            "Native object serialization (Java's Serializable, Python's pickle) is convenient and dangerous: decoding untrusted bytes can execute arbitrary code, and the format is tied to one language.",
          ],
        },
        { kind: "heading", text: "Schema-driven binary formats" },
        {
          kind: "prose",
          text: "Thrift and Protobuf assign each field a numeric tag. The wire format carries tags and type annotations instead of field names, which removes the per-record overhead and — more importantly — decouples the wire identifier from the field name. Evolution rules: never change a tag's meaning, never reuse a deleted tag, and give new fields optional semantics or defaults so that old data can be read.",
        },
        {
          kind: "code",
          language: "proto",
          caption: "Reserving a deleted field is a correctness requirement, not a tidiness habit",
          code: `message ClickEvent {
  string event_id = 1;
  string user_id  = 2;
  int64  ts_ms    = 3;
  // field 4 was "campaign_name" — deleted, so it must never be reused:
  reserved 4;
  reserved "campaign_name";
  // New in v2. Old readers skip unknown tag 5 using its length prefix.
  optional string locale = 5 [default = "en"];
}`,
        },
        {
          kind: "prose",
          text: "Avro inverts the trade-off. The record payload has no tags and no type markers at all — just concatenated values, which makes it the most compact of the three. On decode, the reader compares the writer's schema with its own and resolves field by field by name. That requires the reader to obtain the writer's schema, usually from a schema registry. In exchange, Avro handles dynamically generated schemas (dumping a relational table) gracefully, because nothing depends on hand-assigned tag numbers.",
        },
        {
          kind: "table",
          caption: "Same evolution problem, three formats",
          columns: ["Format", "How a new field is skipped", "What must stay stable", "Typical failure"],
          rows: [
            ["JSON", "Consumers just ignore unknown keys", "Field names and semantics", "Precision loss on large integers"],
            ["Protobuf / Thrift", "Unknown tag + length prefix is skipped", "Tag numbers, forever", "A recycled tag silently reinterprets bytes"],
            ["Avro", "Reader schema resolves by field name", "Writer schema availability", "Reading with the wrong writer schema"],
          ],
        },
        { kind: "heading", text: "Three dataflows, three failure modes" },
        {
          kind: "list",
          items: [
            "Through a database: you are sending a message to your future self. During a rolling deploy an old instance can read a new record, modify it, and write it back — dropping fields it never knew about. That is why 'read the row, mutate two columns, write the whole row' is a data-loss pattern across schema versions.",
            "Through services (REST/RPC): RPC's location transparency is a lie worth naming — network calls fail independently of the callee, time out after success, and require idempotency for retries. Modern frameworks expose that asynchrony rather than hiding it.",
            "Through a message broker: publishers and consumers deploy independently and messages can arrive long after a deploy, so payloads need the strictest compatibility discipline of the three.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The most common real-world data loss",
          text: "Not a crashed disk — an old consumer that reads an event, re-emits it from a struct that does not model the new field, and quietly erases it. Test that path explicitly: v1 reads a v2 record, mutates one field, rewrites it, and v2 reads it back.",
        },
      ],
    },
    checks: [
      {
        id: "p1-enc-1",
        kind: "mcq",
        prompt: "An old worker consumes an event produced by a new producer. Which compatibility direction is being exercised?",
        options: ["Backward compatibility", "Forward compatibility", "Neither — this is a version mismatch", "Both equally"],
        answer: "Forward compatibility",
        hint: "Compare the age of the reader to the age of the writer.",
        explanation:
          "The reader is older than the data, so the old code must tolerate additions it does not know about — the definition of forward compatibility.",
      },
      {
        id: "p1-enc-2",
        kind: "mcq",
        prompt: "You delete Protobuf field number 7. What must happen to number 7?",
        options: [
          "Reuse it for the next new field to save space",
          "Reserve it permanently, because old and delayed messages may still carry it",
          "Nothing — deleted tags are free",
          "Reuse it only if the type is identical",
        ],
        answer: "Reserve it permanently, because old and delayed messages may still carry it",
        hint: "Consider an in-flight message and a record still sitting in a database.",
        explanation:
          "If tag 7 is reassigned to a different type, an old message containing tag 7 is silently reinterpreted as the new field. Reserve both the number and the name.",
      },
      {
        id: "p1-enc-3",
        kind: "mcq",
        prompt: "An Avro reader encounters a field that exists in its schema but not in the writer's record. What makes resolution succeed?",
        options: [
          "A default value declared in the reader's schema",
          "Matching numeric wire tags",
          "The field being the last one in the record",
          "Nothing — Avro cannot express this",
        ],
        answer: "A default value declared in the reader's schema",
        hint: "Avro resolves by schema comparison, not by tags.",
        explanation:
          "Because Avro has no per-field tags, a field absent from the writer's data must have a reader-side default. Protobuf's equivalent is an optional field with a default.",
      },
      {
        id: "p1-enc-4",
        kind: "numeric",
        prompt: "Base64-encoding raw binary into JSON increases the payload size by what percentage? (integer)",
        answer: 33,
        unit: "%",
        tolerance: 1,
        hint: "Base64 uses 4 characters to carry 3 bytes.",
        explanation: "4/3 ≈ 1.333, so roughly a 33% increase, before JSON quoting and other overhead.",
      },
    ],
    review: [
      {
        id: "p1-enc-r1",
        kind: "mcq",
        prompt: "Which deployment test best catches silent information loss?",
        options: [
          "New code reads old data",
          "Old code reads new data, mutates one field, and rewrites it",
          "Load-testing the new schema at peak QPS",
          "Running the schema linter in CI",
        ],
        answer: "Old code reads new data, mutates one field, and rewrites it",
        hint: "Which path requires a stale reader to preserve something it does not model?",
        explanation:
          "The read-modify-write path is where unknown fields get dropped, because the old code serialises only the fields it knows about.",
      },
    ],
    defense: {
      prompt:
        "Give a concrete deployment test that would catch information loss when an old service reads, modifies and rewrites a newer record. What does the test assert?",
      rubric: [
        "Describes a read-modify-write cycle, not just a read.",
        "Asserts on the specific new field surviving, not on the request succeeding.",
        "Mentions a mechanism (unknown-field preservation, a versioned writer schema) rather than 'being careful'.",
      ],
    },
  },

  {
    topicId: "scaling-models",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Compare vertical and horizontal scaling on ceiling, failure domain and operational cost.",
        "Explain why statelessness is the precondition for horizontal scaling.",
        "Compute surviving capacity after a single node loss.",
        "Choose between queueing, rejecting and shedding under overload.",
      ],
      sources: ["sdi-1", "sdp"],
      blocks: [
        {
          kind: "prose",
          text: "Scaling up means buying a bigger machine. Scaling out means adding machines. Scale-up is simpler and has no distributed-systems problems — until you hit the hardware ceiling, and until you notice that one machine is one failure domain. Scale-out has a lower ceiling but the failure unit stays small.",
        },
        {
          kind: "compare",
          leftTitle: "Scale up",
          rightTitle: "Scale out",
          rows: [
            ["No code changes; no coordination", "Smaller failure domains and incremental capacity", "Scale up until the cost curve or the ceiling stops you"],
            ["Hardware ceiling, and price grows super-linearly", "Needs statelessness and a routing tier", "Scale out when growth is unpredictable or availability matters"],
            ["One machine is one blast radius", "More operational surface: deploys, health checks, config drift", "Both are legitimate; the choice is about failure domains"],
          ],
        },
        { kind: "heading", text: "The precondition: statelessness" },
        {
          kind: "prose",
          text: "A server that holds session state in its own memory can only serve the users whose sessions it holds. That forces sticky sessions at the load balancer, which turns a routing convenience into a correctness dependency: if the node dies, those users lose their sessions, and during a rolling deploy some requests land on the wrong node. Move the session to a shared store — Redis, a database, a signed cookie — and any node can serve any request. Only then does auto-scaling become safe.",
        },
        {
          kind: "formula",
          label: "Surviving capacity under one node loss",
          expression: "capacity_surviving = (N − 1) × capacity_per_node",
          note: "If that is below peak demand, the fleet fails its SLO with a perfectly healthy load balancer — routing does not create capacity.",
        },
        {
          kind: "prose",
          text: "Worked example. Three servers at 400 req/s each total 1,200 req/s. Lose one and you have 800 req/s against demand of 900 req/s: 100 req/s must be dropped, even though two thirds of the fleet is healthy. Four servers give 1,200 req/s surviving, which clears 900 with headroom — and that is the minimum N+1 sizing rule.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "The load balancer is now the single point of failure",
          text: "Removing the SPOF from the web tier does not remove it from the system; it moves it to the routing tier. That is why the routing tier is itself made redundant — DNS with multiple records, anycast, or a pair of load balancers with health-checked failover.",
        },
        { kind: "heading", text: "Overload: the only three options" },
        {
          kind: "list",
          items: [
            "Queue the excess. This buys time only if demand is transient. A queue in front of a permanently saturated fleet simply converts an availability failure into a latency failure and then into memory exhaustion.",
            "Reject the excess. Return HTTP 503 quickly. This is backpressure, and it is honest: the system stays fast for the requests it accepted.",
            "Shed selectively. Drop low-value or expensive work first (a bulk export, an analytics query) so interactive traffic keeps its latency.",
          ],
        },
        {
          kind: "prose",
          text: "Auto-scaling does not remove the need for a plan here: it reacts in tens of seconds to minutes, while a traffic spike can arrive in one. Elasticity is a good default, not an overload strategy.",
        },
        {
          kind: "tryIt",
          simulation: "traffic",
          instruction:
            "At 600 req/s with three 400 req/s servers, take one node offline and watch served versus dropped. Then set the arrival pattern to a spike and try to absorb it with queueing versus with an extra node.",
        },
      ],
    },
    checks: [
      {
        id: "p1-scale-1",
        kind: "numeric",
        prompt: "Three servers at 400 req/s each. One goes offline. Surviving capacity in req/s?",
        answer: 800,
        unit: "req/s",
        hint: "Count only healthy nodes.",
        explanation: "2 × 400 = 800 req/s. Against 900 req/s of demand, that is 100 req/s of failures.",
      },
      {
        id: "p1-scale-2",
        kind: "numeric",
        prompt: "Demand peaks at 900 req/s and each node serves 400 req/s. Minimum node count so that any one node can fail?",
        answer: 4,
        hint: "Size for N − 1 ≥ 900/400 = 2.25, then add the failed node.",
        explanation:
          "You need 3 surviving nodes (1,200 ≥ 900), so N − 1 ≥ 3 → N = 4. Three nodes would leave 800 req/s after a loss.",
      },
      {
        id: "p1-scale-3",
        kind: "mcq",
        prompt: "Why does sticky session routing make horizontal scaling unsafe?",
        options: [
          "It increases load balancer CPU cost",
          "It ties correctness to which node holds a user's session, so a node loss loses that state",
          "It prevents TLS termination",
          "It requires L4 instead of L7",
        ],
        answer: "It ties correctness to which node holds a user's session, so a node loss loses that state",
        hint: "What happens to a user's session when their sticky node dies?",
        explanation:
          "Sticky routing converts routing into a state dependency. Moving sessions to a shared store is what makes any-node-any-request true.",
      },
      {
        id: "p1-scale-4",
        kind: "mcq",
        prompt: "A fleet is permanently above capacity. Which response is honest?",
        options: [
          "Queue indefinitely",
          "Reject excess work with 503 and keep accepted requests fast",
          "Raise the client timeout",
          "Enable sticky sessions",
        ],
        answer: "Reject excess work with 503 and keep accepted requests fast",
        hint: "Which option preserves the latency of work you accepted?",
        explanation:
          "Unbounded queueing converts an availability failure into a latency failure and then into memory exhaustion. Bounded queues plus fast rejection is backpressure.",
      },
    ],
    review: [
      {
        id: "p1-scale-r1",
        kind: "numeric",
        prompt: "Demand is 1,600 req/s, each node serves 500 req/s, and any one node may fail. Minimum node count?",
        answer: 5,
        hint: "You need 4 surviving nodes at 500 req/s each.",
        explanation: "4 × 500 = 2,000 ≥ 1,600, so N − 1 = 4 and N = 5.",
      },
    ],
    defense: {
      prompt:
        "Your web tier is now redundant. Which component can still take the whole system down, and what correlated failure does a single-node outage test not cover?",
      rubric: [
        "Names a genuine remaining SPOF (routing tier, primary database, DNS, a shared dependency).",
        "Describes a correlated failure (a bad deploy, a shared config, a dependency's outage) rather than an independent one.",
        "Suggests a mitigation with its cost.",
      ],
    },
  },

  {
    topicId: "load-balancing",
    lesson: {
      estimatedMinutes: 16,
      objectives: [
        "Distinguish L4 from L7 routing by what information each can see.",
        "Explain why content-aware routing requires terminating the connection.",
        "Describe health checking and the failover pattern it enables.",
        "Choose a balancing algorithm for a stated skew.",
      ],
      sources: ["sdi-1", "sdp"],
      blocks: [
        {
          kind: "prose",
          text: "A load balancer exists to decouple clients from servers: clients connect to one stable address, and the balancer chooses a backend. That indirection is what makes adding, removing and replacing servers invisible to users, and it is what removes the single point of failure from the web tier — while adding one to the routing tier.",
        },
        {
          kind: "table",
          caption: "Layer 4 versus Layer 7",
          columns: ["Dimension", "Layer 4 (transport)", "Layer 7 (application)"],
          rows: [
            ["Sees", "IP addresses, ports, TCP/UDP", "HTTP method, path, headers, cookies, body"],
            ["Can route on", "5-tuple only", "/media to a media pool, /api to an API pool, a cookie to a tenant"],
            ["Cost", "Very low — often no payload inspection", "Higher — connection termination, TLS, parsing"],
            ["TLS", "Pass-through or termination at the edge", "Usually terminates TLS to inspect the request"],
            ["Failure detail", "Health check is a TCP connect", "Health check can be a real HTTP request"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The routing decision determines the layer",
          text: "If two services need to be reached by URL path, you cannot do it at L4 — the path is application-layer data that a transport-layer balancer never reads. Conversely, if all you need is to spread TCP connections over identical backends, L7 parsing is cost with no benefit.",
        },
        { kind: "heading", text: "Algorithms and what they assume" },
        {
          kind: "list",
          items: [
            "Round robin assumes requests cost roughly the same. It is fine for homogeneous stateless handlers and wrong for anything with variable cost.",
            "Least connections adapts to variable request duration, which is why it is the common default for HTTP.",
            "Consistent hashing routes the same key to the same backend, which buys cache locality and per-key ordering at the cost of rebalancing when the set changes.",
            "Random two-choices (pick two at random, send to the less loaded) gets most of least-connections' benefit with far less shared state — a real result from the power-of-two-choices literature.",
          ],
        },
        {
          kind: "prose",
          text: "Health checking is where failover actually lives. A shallow check (TCP connect) says the process is listening; a deep check (an endpoint that exercises the database) says the service can serve. Too shallow and traffic goes to a broken node; too deep and a slow dependency ejects your entire fleet at once — the correlated-failure trap. A common compromise is a liveness check that is shallow plus synthetic end-to-end probes that page a human instead of removing nodes.",
        },
        {
          kind: "flow",
          title: "A request through a redundant routing tier",
          steps: ["DNS (multiple records)", "L4 balancer", "L7 proxy (TLS, path routing)", "Stateless fleet", "Shared session store"],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The balancer's own health check can cause an outage",
          text: "If every node's deep health check includes the same database, a database blip marks every node unhealthy and the balancer has nowhere to send traffic. Prefer to fail requests than to empty the pool.",
        },
      ],
    },
    checks: [
      {
        id: "p1-lb-1",
        kind: "mcq",
        prompt: "You need /media/* routed to a dedicated media pool and /api/* to the API pool. Which layer can make that decision?",
        options: ["Layer 4", "Layer 7", "Both equally", "Neither — DNS must do it"],
        answer: "Layer 7",
        hint: "Which layer can read a URL path?",
        explanation:
          "URL paths are application-layer data. An L4 balancer only sees addresses and ports, so path routing requires terminating and parsing the request at L7.",
      },
      {
        id: "p1-lb-2",
        kind: "mcq",
        prompt: "Requests vary from 5 ms to 2 s depending on payload. Which balancing choice is most appropriate?",
        options: ["Round robin", "Least connections", "Source IP hash", "Random"],
        answer: "Least connections",
        hint: "Which algorithm responds to how long requests actually take?",
        explanation:
          "Round robin and random ignore in-flight work. Least connections routes away from nodes that are already busy, which is what variable-duration requests require.",
      },
      {
        id: "p1-lb-3",
        kind: "mcq",
        prompt: "A deep health check that queries the primary database causes every node to be marked unhealthy during a brief database failover. What is the best fix?",
        options: [
          "Remove health checks entirely",
          "Make liveness shallow and monitor end-to-end health separately, so a shared dependency cannot empty the pool",
          "Increase the health check frequency",
          "Add more nodes",
        ],
        answer: "Make liveness shallow and monitor end-to-end health separately, so a shared dependency cannot empty the pool",
        hint: "The problem is that every node shares the same dependency.",
        explanation:
          "The failure is correlated: one dependency marks every node down, and a balancer with no healthy nodes cannot serve anyone. Keeping liveness shallow preserves the pool; deeper checks belong in alerting.",
      },
    ],
    review: [
      {
        id: "p1-lb-r1",
        kind: "mcq",
        prompt: "What does consistent hashing at the balancer buy you that least-connections does not?",
        options: [
          "Higher throughput",
          "The same key reaches the same backend, preserving cache locality and per-key ordering",
          "Lower TLS overhead",
          "Automatic health checking",
        ],
        answer: "The same key reaches the same backend, preserving cache locality and per-key ordering",
        hint: "Think about state that lives on the backend.",
        explanation:
          "Key affinity is the point: a cache or a per-key in-memory counter only works if the same key keeps arriving at the same node. The cost is rebalancing when the node set changes.",
      },
    ],
    defense: {
      prompt:
        "Your balancer is redundant and your fleet is stateless, yet a single bad deploy took everything down. Explain the correlated failure and how you would have caught it before users did.",
      rubric: [
        "Identifies the correlation (shared code, shared config, shared dependency) rather than restating redundancy.",
        "Proposes a staged rollout with a measurable gate (canary error rate, latency percentile).",
        "Explains what makes the rollback fast and safe.",
      ],
    },
  },

  {
    topicId: "caching-strategies",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Compare cache-aside, write-through, write-behind and refresh-ahead on freshness, latency and durability.",
        "Predict hit rate and backend load from a capacity and an access distribution.",
        "Explain the cache-aside invalidation race and one mitigation.",
        "Choose an eviction policy from an access pattern rather than by default.",
      ],
      sources: ["sdi-1", "sdp"],
      blocks: [
        {
          kind: "prose",
          text: "A cache is a bet that the same data will be asked for again. That bet pays off enormously for read-heavy workloads and is worthless for uniform scans. The engineering is not 'add Redis' — it is choosing where the cache sits, what it guarantees, and what happens when it is wrong or empty.",
        },
        {
          kind: "table",
          caption: "Where a cache can live",
          columns: ["Tier", "What it saves", "Typical staleness"],
          rows: [
            ["Client / browser", "The whole round trip", "Long; controlled by cache headers and versioned URLs"],
            ["CDN edge", "Origin bandwidth and latency", "Minutes; purged by key or by TTL"],
            ["Application (Redis/Memcached)", "Database reads", "Seconds; controlled by invalidation"],
            ["Database page cache", "Disk I/O", "None — the engine owns consistency"],
          ],
        },
        { kind: "heading", text: "Four write strategies, four failure modes" },
        {
          kind: "list",
          items: [
            "Cache-aside (lazy loading). The application reads the cache; on a miss it reads the store, populates the cache, and returns. Writes typically update the store and invalidate the key. Cheap — you only pay for data that is actually read — but every miss is a slow read, and invalidation is racy.",
            "Write-through. The write goes to the store and the cache synchronously before the client is acknowledged. Fresh cache, no dirty state, but every write pays double.",
            "Write-behind (write-back). Acknowledge from the cache and flush to the store asynchronously, often in batches. Highest write throughput; acknowledged data can be lost if the cache node dies before flushing.",
            "Refresh-ahead. Proactively refresh hot entries before they expire. Removes the latency spike at expiry at the cost of reads you may never need.",
          ],
        },
        {
          kind: "formula",
          label: "Backend load from cache-aside",
          expression: "store reads/s ≈ read requests/s × (1 − hit rate)",
          note: "1,200 reads/s at a 75% hit rate is 300 store reads/s. Writes, concurrent fills and invalidations all add on top.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The cache-aside invalidation race",
          text: "Reader misses and starts a slow read of the old value. A writer updates the store and invalidates the key. The reader then populates the cache with the value it read *before* the write. The cache is now stale with no invalidation to come. Mitigations: version-stamp the store value and reject a fill whose version is older; delete-then-populate with a short TTL as a backstop; or serialise fills per key with a per-key lock.",
        },
        {
          kind: "prose",
          text: "A TTL is a bound on staleness, not proof of freshness. With a 60-second TTL you have promised that stale data will not survive longer than about a minute; you have promised nothing about the next 59 seconds.",
        },
        { kind: "heading", text: "Eviction: the access pattern decides" },
        {
          kind: "table",
          caption: "Eviction policies",
          columns: ["Policy", "Evicts", "Good when", "Fails when"],
          rows: [
            ["LRU", "Least recently used", "Locality in time; recent data is likely reused", "A one-off scan flushes the whole cache"],
            ["LFU", "Least frequently used", "Stable popularity distribution", "A formerly popular key never ages out"],
            ["FIFO", "Oldest inserted", "Simple streaming workloads", "Ignores reuse entirely"],
          ],
        },
        {
          kind: "prose",
          text: "No eviction policy fixes a hot key. If one key receives 40% of traffic and lives on one cache node, that node is saturated regardless of hit rate. The fixes are replication of that key, a local in-process cache in front, or request coalescing so concurrent misses become one backend read.",
        },
        {
          kind: "tryIt",
          simulation: "cache",
          instruction:
            "Generate 40 operations at 80% reads with a hot key. Compare LRU and FIFO hit rates on the same trace. Then switch to write-behind, crash the cache, and watch acknowledged writes disappear.",
        },
      ],
    },
    checks: [
      {
        id: "p1-cache-1",
        kind: "numeric",
        prompt: "1,200 reads/s with a 75% hit rate. How many reads per second reach the store?",
        answer: 300,
        unit: "reads/s",
        hint: "25% of reads miss.",
        explanation: "1,200 × 0.25 = 300 store reads/s, before writes and concurrent fills are counted.",
      },
      {
        id: "p1-cache-2",
        kind: "mcq",
        prompt: "Which strategy can acknowledge a write while the only copy of the new value is in volatile cache memory?",
        options: ["Write-through", "Write-behind", "Refresh-ahead", "Cache-aside with invalidation"],
        answer: "Write-behind",
        hint: "Which one delays the store write until after acknowledgement?",
        explanation:
          "Write-behind acknowledges from the cache and flushes later, so a cache crash loses acknowledged writes. That is the price of its write throughput.",
      },
      {
        id: "p1-cache-3",
        kind: "mcq",
        prompt: "A batch job scans every row once per hour, flushing the cache each time. Which change most directly addresses this?",
        options: [
          "Switch LRU to LFU",
          "Increase the cache capacity",
          "Bypass the cache for the scan (or route it to a replica)",
          "Reduce the TTL",
        ],
        answer: "Bypass the cache for the scan (or route it to a replica)",
        hint: "The scan has no reuse. What is it doing to the entries that do?",
        explanation:
          "A scan with no reuse pollutes the cache and evicts hot entries. Bypassing the cache for that workload protects the hit rate; LFU would only mitigate the symptom by making hot keys harder to evict.",
      },
      {
        id: "p1-cache-4",
        kind: "mcq",
        prompt: "Which pair of changes most reduces the cache-aside staleness race?",
        options: [
          "Longer TTL and larger cache",
          "Version-stamped values that reject stale fills, plus a short TTL backstop",
          "Switching LRU to FIFO",
          "Write-through plus a larger cache",
        ],
        answer: "Version-stamped values that reject stale fills, plus a short TTL backstop",
        hint: "The race is a stale write landing in the cache after an invalidation.",
        explanation:
          "Versioning makes the stale fill detectable, and the TTL bounds the damage if detection fails. Neither alone is sufficient.",
      },
    ],
    review: [
      {
        id: "p1-cache-r1",
        kind: "numeric",
        prompt: "800 reads/s at a 90% hit rate. Store reads per second?",
        answer: 80,
        unit: "reads/s",
        hint: "Only misses reach the store.",
        explanation: "800 × 0.10 = 80 store reads/s.",
      },
    ],
    defense: {
      prompt:
        "A reader refills an old value just after a writer invalidates the key. Describe the exact interleaving, then propose one mitigation and state the guarantee it gives you.",
      rubric: [
        "Describes the interleaving precisely (read before write, fill after invalidation).",
        "Names a mitigation with a mechanism (version check, per-key fill lock, TTL bound).",
        "States what the mitigation guarantees and what remains possible.",
      ],
    },
  },

  {
    topicId: "availability-patterns",
    lesson: {
      estimatedMinutes: 16,
      objectives: [
        "Compute sequential and parallel availability.",
        "Compare active-passive and active-active on failover time, idle cost and data risk.",
        "Convert an availability target into a downtime budget and test a design against it.",
      ],
      sources: ["sdp", "sdi-2"],
      blocks: [
        {
          kind: "prose",
          text: "Availability is the fraction of time a service delivers its contract. Two pieces of arithmetic decide most architecture arguments: components in series multiply their availabilities, and components in parallel improve them. Everything else is about how fast a failure is detected and how safe the failover is.",
        },
        {
          kind: "formula",
          label: "Series (all required)",
          expression: "A_total = A₁ × A₂ × … × Aₙ",
          note: "Two sequential 99.9% components give 99.8% — adding a required hop strictly lowers availability.",
        },
        {
          kind: "formula",
          label: "Parallel (redundant, any one suffices)",
          expression: "A_total = 1 − (1 − A₁)(1 − A₂)…",
          note: "Two parallel 99.9% components give 1 − 0.001² = 99.9999%. Redundancy helps fast when the failures are independent.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "Parallel math assumes independence",
          text: "1 − 0.001² = 99.9999% is only true if the two components fail independently. If they share a power feed, a network switch, a config file or a deploy pipeline, the second copy adds almost nothing. Correlated failure is the single most common reason redundant designs miss their target.",
        },
        { kind: "heading", text: "Failover patterns" },
        {
          kind: "table",
          caption: "Active-passive versus active-active",
          columns: ["Dimension", "Active-passive", "Active-active"],
          rows: [
            ["Capacity while healthy", "Standby is idle — you pay for nothing", "Full capacity is in use"],
            ["Failover time", "Detection plus promotion, often tens of seconds or minutes", "None if the front door removes the node"],
            ["Data risk", "Asynchronous replication loses recent writes", "Concurrent writes need conflict resolution"],
            ["Complexity", "Simple active path", "Multi-writer semantics, split-brain prevention"],
          ],
        },
        {
          kind: "prose",
          text: "Hot standby means the passive node is running and ready; cold standby must boot and warm its caches. That difference shows up directly in your downtime budget: a cold standby that takes four minutes to accept traffic is four minutes of your annual allowance on every failover, and failovers cluster around the events that cause them.",
        },
        {
          kind: "prose",
          text: "Both patterns require a detector, and detectors are wrong in both directions. Too sensitive and you fail over on a transient blip, which is often worse than the original problem because failover is the expensive path. Too slow and you spend your budget waiting. Heartbeat intervals, missed-beat thresholds and manual confirmation are a real design decision with a real cost on both sides.",
        },
        {
          kind: "formula",
          label: "Availability including failover time",
          expression: "A_effective ≈ 1 − (failure rate × mean time to recover) / total time",
          note: "The practical reading: halving recovery time is as valuable as halving failure rate.",
        },
        {
          kind: "table",
          caption: "The nines as an operating budget",
          columns: ["Target", "Downtime per year", "What it typically forbids"],
          rows: [
            ["99%", "3.65 days", "Nothing much — one bad week consumes it"],
            ["99.9%", "8.76 hours", "Manual failover taking more than ~15 minutes, repeated"],
            ["99.99%", "52.6 minutes", "Any single-region dependency without automatic failover"],
            ["99.999%", "5.26 minutes", "Manual anything"],
          ],
        },
      ],
    },
    checks: [
      {
        id: "p1-avail-1",
        kind: "numeric",
        prompt: "Two independent services in series each have 99.9% availability. Combined availability in percent? (two decimals)",
        answer: 99.8,
        unit: "%",
        tolerance: 0.02,
        hint: "0.999 × 0.999.",
        explanation: "0.999² = 0.998001 → 99.80%. A required hop strictly reduces availability.",
      },
      {
        id: "p1-avail-2",
        kind: "numeric",
        prompt: "Two independent redundant replicas each at 99% availability. Combined availability in percent? (two decimals)",
        answer: 99.99,
        unit: "%",
        tolerance: 0.01,
        hint: "1 − (0.01)².",
        explanation: "1 − 0.0001 = 0.9999 → 99.99%.",
      },
      {
        id: "p1-avail-3",
        kind: "mcq",
        prompt: "Two replicas share the same rack power feed. What does that do to the parallel-availability formula?",
        options: [
          "Nothing — it still applies",
          "It breaks the independence assumption, so the real availability is far below the computed value",
          "It makes availability higher because the rack is managed",
          "It only matters for cold standbys",
        ],
        answer: "It breaks the independence assumption, so the real availability is far below the computed value",
        hint: "The formula multiplies failure probabilities as if they were independent.",
        explanation:
          "A shared power feed correlates the failures: one event takes both replicas down, so 1 − (1−A)² dramatically overstates availability.",
      },
      {
        id: "p1-avail-4",
        kind: "mcq",
        prompt: "Which cost does active-passive avoid that active-active must pay?",
        options: [
          "Failover detection",
          "Concurrent-write conflict resolution across two live writers",
          "Health checking",
          "Replication",
        ],
        answer: "Concurrent-write conflict resolution across two live writers",
        hint: "Only one of these patterns has two writers at once.",
        explanation:
          "Active-active has two nodes accepting writes, which requires conflict resolution or a coordination mechanism. Active-passive has a single writer and therefore a simpler data model.",
      },
    ],
    review: [
      {
        id: "p1-avail-r1",
        kind: "numeric",
        prompt: "A service at 99.95% availability. Allowed downtime in minutes over a 30-day month? (one decimal)",
        answer: 21.6,
        unit: "minutes",
        tolerance: 0.3,
        hint: "43,200 minutes in 30 days, times 0.0005.",
        explanation: "43,200 × 0.0005 = 21.6 minutes.",
      },
    ],
    defense: {
      prompt:
        "Your design promises four nines with a single-region primary. Walk through one realistic failure that breaks that promise and what it would cost to fix.",
      rubric: [
        "Identifies a real single-region failure (AZ loss, region-level control plane issue, failover time).",
        "Quantifies the downtime against the 52.6-minute budget.",
        "States the fix and its cost (multi-region writes, conflict resolution, latency).",
      ],
    },
  },

  {
    topicId: "cap-theorem",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "State what C, A and P mean precisely enough to use the theorem.",
        "Explain why a fast error is not an available response.",
        "Distinguish linearizability, eventual convergence and weak consistency.",
        "Choose per-operation rather than per-system between consistency and availability.",
      ],
      sources: ["sdp", "ddia-9"],
      blocks: [
        {
          kind: "prose",
          text: "CAP is the most quoted and least precisely used theorem in this field. The precise version: when a network partition prevents some nodes from communicating, a system cannot simultaneously guarantee linearizable consistency and availability for every request. Both C and A are stronger words than most people assume.",
        },
        {
          kind: "list",
          items: [
            "C is linearizability — the system behaves as if there were a single copy of the data, and operations take effect in real-time order. This is NOT the C in ACID, which is about transaction atomicity and invariants.",
            "A means every request to a non-failed node receives a successful response. Returning an error quickly is not availability under this definition; the operation did not succeed.",
            "P is simply that messages between nodes can be lost or delayed. You do not get to opt out: networks partition, and nodes pause. So the real choice is what to sacrifice during a partition.",
          ],
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The most common misreading",
          text: "'We chose AP, so we return 503 fast' is not availability, it is a polite refusal. And 'we chose CP' does not mean you always refuse writes — it means that when a partition is in force, you refuse rather than diverge.",
        },
        {
          kind: "flow",
          title: "The partition thought experiment",
          steps: [
            "Write w is acknowledged in region A",
            "The link A ↛ B breaks",
            "A client reads in region B",
            "B either answers from local state (possibly stale) or refuses",
          ],
        },
        {
          kind: "prose",
          text: "That is the whole proof. B cannot know about w, so any answer it gives is either stale or a refusal. Eventual consistency accepts the stale answer and commits to convergence once the partition heals and updates stop — which is a real promise, but a weaker one than linearizability. 'Weak consistency' is weaker still: no convergence guarantee at all, which is acceptable for a live video frame and not for an account balance.",
        },
        {
          kind: "table",
          caption: "Consistency models in operational terms",
          columns: ["Model", "Guarantee", "Typical use", "Cost"],
          rows: [
            ["Strong (linearizable)", "Every read sees the latest completed write, in real-time order", "Inventory, balances, locks", "Coordination on the write path; refusal during partition"],
            ["Eventual", "Reads converge once updates stop and replicas communicate", "Carts, view counters, DNS", "Conflict handling; stale reads in the meantime"],
            ["Weak / best-effort", "Reads may or may not see a write; no convergence promise", "Live streams, telemetry sampling", "Nothing — and no correctness claim either"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Choose per operation, not per system",
          text: "A shopping cart can accept a local change during a partition and reconcile later. Selling the last ticket cannot: without an authority that can decrement a shared count, two regions can each sell it. The same company, on the same day, needs both answers — which is why 'is this system CP or AP?' is usually the wrong question.",
        },
        {
          kind: "prose",
          text: "The escape hatch for the last-ticket problem is to preallocate authority: give each region a known share of the inventory (escrow) so no coordination is needed on the happy path, and reconcile only at boundaries. This trades availability for a different currency — the risk that a region's share is exhausted while another region has stock it cannot use.",
        },
      ],
    },
    checks: [
      {
        id: "p1-cap-1",
        kind: "mcq",
        prompt: "During a partition, a node returns HTTP 503 in 2 ms instead of hanging. Under CAP, is that an available response?",
        options: ["Yes — it responded quickly", "No — the operation did not succeed", "Yes, if the client retries", "Only for read operations"],
        answer: "No — the operation did not succeed",
        hint: "Availability in the theorem is about successful responses, not fast ones.",
        explanation:
          "A fast error is still a failure to complete the operation. Availability means a non-failed node returns a successful response.",
      },
      {
        id: "p1-cap-2",
        kind: "mcq",
        prompt: "A minority partition cannot confirm it holds the only remaining ticket. What protects the invariant?",
        options: [
          "Accept the reservation and reconcile later",
          "Reject or wait for authority",
          "Lower the write timeout",
          "Add more replicas",
        ],
        answer: "Reject or wait for authority",
        hint: "Two sides each accepting a sale of the same last ticket cannot both be right.",
        explanation:
          "Without the ability to decrement a shared count, accepting locally can violate the invariant. Refusing sacrifices availability to preserve it — the CP choice, made for a specific operation.",
      },
      {
        id: "p1-cap-3",
        kind: "mcq",
        prompt: "What does eventual consistency actually promise?",
        options: [
          "Every read is fresh",
          "Reads converge once updates stop and replicas can communicate",
          "No read is ever stale for more than one second",
          "Writes are never lost",
        ],
        answer: "Reads converge once updates stop and replicas can communicate",
        hint: "Read the conditions in the sentence — they are doing the work.",
        explanation:
          "It constrains the end state, not each intermediate read, and it says nothing about how long convergence takes. Write loss is a separate question handled by durability mechanisms.",
      },
      {
        id: "p1-cap-4",
        kind: "mcq",
        prompt: "The C in CAP refers to which property?",
        options: [
          "ACID consistency (invariants preserved)",
          "Linearizability: a single-copy, real-time ordering of operations",
          "Schema conformance",
          "Read-your-own-writes",
        ],
        answer: "Linearizability: a single-copy, real-time ordering of operations",
        hint: "The two C's are famously different.",
        explanation:
          "CAP's C is linearizability. ACID's C is about preserving application invariants across a transaction. Conflating them makes CAP arguments meaningless.",
      },
    ],
    review: [
      {
        id: "p1-cap-r1",
        kind: "mcq",
        prompt: "A system accepts writes on both sides of a partition and never reconciles them. Which label is accurate?",
        options: ["Eventually consistent", "Weakly consistent with no convergence guarantee", "Linearizable", "Sequentially consistent"],
        answer: "Weakly consistent with no convergence guarantee",
        hint: "What happens when the partition heals?",
        explanation:
          "Eventual consistency requires convergence. Two divergent histories that are never merged are weaker than that, and calling it 'eventual' is a promise you are not keeping.",
      },
    ],
    defense: {
      prompt:
        "Pick one operation in your design for which you would accept a stale read. State the exact guarantee you are giving the caller, and what you would tell them to do about it.",
      rubric: [
        "Names a specific operation rather than the whole system.",
        "States a guarantee with a bound or a condition (converges within X, monotonic per user, etc.).",
        "Tells the caller what the staleness means for their workflow.",
      ],
    },
  },
];
