import type { TopicContent } from "@/lib/curriculum/types";

export const PHASE_3_CONTENT: TopicContent[] = [
  {
    topicId: "replication",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Compare single-leader, multi-leader and leaderless replication on write availability and conflict handling.",
        "Explain synchronous versus asynchronous acknowledgement in durability terms.",
        "Diagnose a stale read and name the session guarantee that repairs it.",
      ],
      sources: ["ddia-5"],
      blocks: [
        {
          kind: "prose",
          text: "Replication keeps a copy of the same data on multiple nodes. There are only two reasons to do it: availability (a replica can serve when another fails) and latency/throughput (a nearby replica answers, or many replicas share the read load). Both are bought with the same currency — the difficulty of keeping copies identical.",
        },
        {
          kind: "table",
          caption: "Three topologies",
          columns: ["Topology", "Writes accepted by", "Conflict handling", "Good for"],
          rows: [
            ["Single-leader", "One node", "None needed — a total order exists", "Most applications; simplifies everything"],
            ["Multi-leader", "Several nodes", "Required: concurrent writes to different leaders", "Multi-region writes, offline-first clients"],
            ["Leaderless", "Any replica, via quorum", "Required: version vectors or last-write-wins", "High write availability, tuneable consistency"],
          ],
        },
        {
          kind: "prose",
          text: "Single-leader replication is the default because it makes the hard problem disappear: if one node orders all writes, there is no conflict to resolve. Every other topology exists because a single leader costs something specific — write latency to the leader's region, or unavailability when the leader is unreachable.",
        },
        { kind: "heading", text: "Synchronous, asynchronous, and the grey area" },
        {
          kind: "prose",
          text: "With asynchronous replication the leader acknowledges the write as soon as it has applied it locally, and followers catch up later. Write latency is minimal and availability is high, but an acknowledged write can be lost if the leader dies before any follower receives it. With synchronous replication the leader waits for a follower to acknowledge, so an acknowledged write exists on at least two nodes — at the cost of write latency and availability tied to that follower's health.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The durability hole is not theoretical",
          text: "A synchronous replica that lags by one network round trip means every write is one round trip slower. An asynchronous replica means a leader crash can silently roll back writes the client already saw. Most production systems use semi-synchronous replication: one synchronous follower for durability, the rest asynchronous for throughput. Say which one you chose and why.",
        },
        {
          kind: "formula",
          label: "Surviving a single node loss with replication factor r",
          expression: "durable copies = r − 1 (leader loss),  quorum required to accept a write = floor(r/2) + 1",
          note: "With r = 3, a write is durable against one loss if at least a majority holds it.",
        },
        { kind: "heading", text: "Replication lag and its three anomalies" },
        {
          kind: "prose",
          text: "Asynchronous replication produces a window in which different replicas hold different states. That window is normal, not a bug — but it breaks naive assumptions, and each broken assumption has a named repair.",
        },
        {
          kind: "table",
          caption: "Anomalies and the guarantees that fix them",
          columns: ["Anomaly", "What the user sees", "Guarantee that repairs it"],
          rows: [
            ["Read-your-own-writes", "You save a profile, reload, and see the old version", "Route the user's reads to the leader, or track their write timestamp and wait for a replica to catch up"],
            ["Monotonic reads", "You see a value, refresh, and it goes backwards", "Pin a user to one replica (sticky by session), or read from the most-caught-up replica"],
            ["Consistent prefix", "Events appear out of causal order across partitions", "Order causally related writes in one partition, or wait for a version vector to be satisfied"],
          ],
        },
        {
          kind: "callout",
          tone: "insight",
          title: "These guarantees are about a session, not the data",
          text: "Read-your-writes is not a property of the database; it is a property of one user's request sequence. That is why the fix is often a routing decision rather than a replication change — and why it is cheap.",
        },
        {
          kind: "prose",
          text: "Bounded staleness is the engineering compromise: rather than promising freshness, promise a bound. 'Reads are at most 2 seconds stale' is testable, alertable and achievable; 'reads are always fresh' is a linearizability claim you have probably not paid for.",
        },
        {
          kind: "tryIt",
          simulation: "replication",
          instruction:
            "Set two followers with a lag of 3 ticks, async acknowledgement, and probe a read at tick 6 to see it land on the slowest replica. Then switch to sync and watch the acknowledgement latency appear in the trace.",
        },
      ],
    },
    checks: [
      {
        id: "p3-rep-1",
        kind: "mcq",
        prompt: "Which topology requires conflict resolution as a first-class concern?",
        options: ["Single-leader", "Multi-leader", "Both equally", "Neither if replicas are fast"],
        answer: "Multi-leader",
        hint: "What happens when two nodes both accept a write to the same key?",
        explanation:
          "With more than one writer there is no total order, so concurrent writes to the same key must be reconciled — by the system or the application.",
      },
      {
        id: "p3-rep-2",
        kind: "mcq",
        prompt: "A user updates their profile, reloads, and sees the previous version. Which guarantee was violated?",
        options: ["Monotonic reads", "Read-your-own-writes", "Consistent prefix", "Linearizability"],
        answer: "Read-your-own-writes",
        hint: "The user is seeing their own recent write missing.",
        explanation:
          "The read went to a replica that had not yet applied the user's write. Routing that user's reads to the leader, or waiting for a replica to reach their write timestamp, repairs it.",
      },
      {
        id: "p3-rep-3",
        kind: "mcq",
        prompt: "What does a synchronous replica actually buy you?",
        options: [
          "Lower write latency",
          "An acknowledged write that exists on at least two nodes",
          "Automatic conflict resolution",
          "Higher read throughput",
        ],
        answer: "An acknowledged write that exists on at least two nodes",
        hint: "The acknowledgement timing is the durability statement.",
        explanation:
          "Waiting for the follower means the client only sees success after the data exists twice. The cost is latency and availability coupled to that follower.",
      },
      {
        id: "p3-rep-4",
        kind: "mcq",
        prompt: "A dashboard shows a counter going 5 → 3 → 4 as it refreshes. Which guarantee is missing?",
        options: ["Read-your-own-writes", "Monotonic reads", "Consistent prefix", "Serializability"],
        answer: "Monotonic reads",
        hint: "Each refresh hits a different replica with a different lag.",
        explanation:
          "Successive reads from replicas at different points in the log can appear to travel backwards in time. Pinning the session to one replica, or reading from the most up-to-date one, prevents it.",
      },
    ],
    review: [
      {
        id: "p3-rep-r1",
        kind: "mcq",
        prompt: "Why is bounded staleness a more useful production promise than 'always fresh'?",
        options: [
          "It sounds more technical",
          "It is measurable and testable, while 'always fresh' is a linearizability claim",
          "It allows you to skip replication",
          "It removes the need for a leader",
        ],
        answer: "It is measurable and testable, while 'always fresh' is a linearizability claim",
        hint: "What can you alert on?",
        explanation:
          "A bound can be measured from replication lag and alerted on. 'Always fresh' is a strong consistency claim that asynchronous replication cannot deliver.",
      },
    ],
    defense: {
      prompt:
        "Choose semi-synchronous replication for a payments ledger. Specify exactly which node must acknowledge, what happens when it is down, and the write latency you are accepting.",
      rubric: [
        "Names the acknowledgement point precisely (quorum, one specific replica, or leader-local).",
        "Describes degraded behaviour when the synchronous replica is unavailable (block writes, demote it, accept risk).",
        "Quantifies or estimates the latency cost and states the durability gained.",
      ],
    },
  },

  {
    topicId: "partitioning",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Choose key-range or hash partitioning from a stated query pattern.",
        "Explain hot keys and two mitigations.",
        "Describe how a request router finds the right partition.",
        "Explain why rebalancing is the hardest operational part.",
      ],
      sources: ["ddia-6", "sdi-5"],
      blocks: [
        {
          kind: "prose",
          text: "Partitioning splits data so that no single node holds or serves everything. The goal is not merely smaller files — it is that load is spread and each node can be scaled, replaced and failed independently. The choice of partition key determines whether that happens, and it is very hard to change later.",
        },
        {
          kind: "table",
          caption: "Two partitioning schemes",
          columns: ["Scheme", "Range queries", "Load distribution", "Hot spot risk"],
          rows: [
            ["Key range", "Efficient — contiguous scans", "Poor if keys are skewed or monotonic", "Very high (timestamps, sequential ids)"],
            ["Hash", "Inefficient — must scatter-gather", "Good, uniform by construction", "High for a single very hot key"],
            ["Compound (hash prefix + sort suffix)", "Efficient within a hash bucket", "Good", "Moderate"],
          ],
        },
        {
          kind: "prose",
          text: "Hash partitioning destroys ordering: a range scan becomes a query to every partition. That trade is usually acceptable for key-value access and unacceptable for time-series range reads. The compound scheme is the standard compromise — hash a prefix to spread the partitions, then sort by time within each bucket so recent data is contiguous.",
        },
        { kind: "heading", text: "Hot spots are semantic, not statistical" },
        {
          kind: "prose",
          text: "A uniform hash guarantees uniform key distribution, not uniform request distribution. If one product is 30% of traffic, its partition is hot no matter how the hash behaves. Mitigations: add a random suffix to spread a single logical key across several partitions (and fan-out on read to gather them), cache the hot item closer to the request, or split the workload so reads for hot items go to a replica set.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The celebrity problem does not go away",
          text: "Kleppmann's and Xu's examples both land on the same point: a small number of keys carry a disproportionate share of traffic. No partitioning function fixes that, because the imbalance is in the workload, not in the hash.",
        },
        { kind: "heading", text: "Routing and rebalancing" },
        {
          kind: "list",
          items: [
            "Routing options: a dedicated routing tier that knows the mapping; a partition-aware client library; or a coordination service (ZooKeeper/etcd) that holds the authoritative assignment and notifies on change.",
            "Fixed partition count: create far more partitions than nodes (say 1,000 partitions on 10 nodes) so growth means moving whole partitions without rehashing. Simple and effective; the count becomes a ceiling you must plan for.",
            "Dynamic splitting: split a partition when it exceeds a size threshold. Adapts to data volume but produces uneven partition counts.",
            "Proportional to nodes: let each node own a fixed number of partitions and steal work from the most loaded when a new node joins. This is the Dynamo/consistent-hashing approach.",
          ],
        },
        {
          kind: "prose",
          text: "Rebalancing must be incremental and online. A rebalance that stops serving traffic for the duration is a planned outage, and for a large dataset that outage is long. The mechanical requirement is that the router can serve reads for a partition while it is being copied, usually by reading from the old location until the new one catches up and then switching atomically.",
        },
        {
          kind: "flow",
          title: "A routed request",
          steps: ["Client", "Routing tier (or partition-aware client)", "Partition assignment lookup", "Owning node (leader for writes)"],
        },
      ],
    },
    checks: [
      {
        id: "p3-part-1",
        kind: "mcq",
        prompt: "You need efficient scans of the last hour of events for a single tenant. Which key design serves that best?",
        options: [
          "Hash the event id",
          "Composite key: tenant id, then timestamp",
          "Hash the timestamp",
          "Random UUID",
        ],
        answer: "Composite key: tenant id, then timestamp",
        hint: "You need contiguity in time within one tenant.",
        explanation:
          "Keying on (tenant, timestamp) keeps one tenant's recent events in a contiguous range for a range scan, while tenants spread across partitions.",
      },
      {
        id: "p3-part-2",
        kind: "mcq",
        prompt: "A uniform hash still leaves one partition hot. Why?",
        options: [
          "The hash is broken",
          "The workload is skewed: one key receives disproportionate traffic",
          "There are too many partitions",
          "The router is caching",
        ],
        answer: "The workload is skewed: one key receives disproportionate traffic",
        hint: "Hashing spreads keys, not requests.",
        explanation:
          "Hashing distributes keyspace uniformly. If one key is requested far more often, its partition carries far more load. Mitigate by splitting the key or caching it.",
      },
      {
        id: "p3-part-3",
        kind: "mcq",
        prompt: "Why is 'far more partitions than nodes' a common design?",
        options: [
          "It increases replication factor",
          "Growth and rebalancing move whole partitions instead of rehashing all keys",
          "It removes the need for a routing tier",
          "It makes range queries faster",
        ],
        answer: "Growth and rebalancing move whole partitions instead of rehashing all keys",
        hint: "Think about the migration cost when a node joins.",
        explanation:
          "With 1,000 partitions on 10 nodes, adding a node means moving ~100 whole partitions. Nobody's key changes partition; only ownership changes.",
      },
      {
        id: "p3-part-4",
        kind: "mcq",
        prompt: "What must be true for a rebalance to be online rather than an outage?",
        options: [
          "The dataset must fit in memory",
          "Reads are served from the old location until the new one is caught up, then switched atomically",
          "All writes must be paused",
          "Replication must be disabled",
        ],
        answer: "Reads are served from the old location until the new one is caught up, then switched atomically",
        hint: "The data exists in two places during the move.",
        explanation:
          "The migration is a copy with a controlled cutover. Pausing writes or reads turns a routine operation into downtime.",
      },
    ],
    review: [
      {
        id: "p3-part-r1",
        kind: "mcq",
        prompt: "Which partitioning scheme makes a cross-partition range query inevitable?",
        options: ["Key range", "Hash", "Compound", "None — range queries are always local"],
        answer: "Hash",
        hint: "Hashing deliberately destroys ordering.",
        explanation:
          "Adjacent keys land on unrelated partitions, so a range query must scatter to every partition and gather results.",
      },
    ],
    defense: {
      prompt:
        "Choose a partition key for a multi-tenant analytics store where one tenant is 100× larger than the others. Explain how you avoid both a hot partition and an unusable range query.",
      rubric: [
        "Recognises the skew explicitly rather than assuming uniform tenants.",
        "Proposes a compound or salted key and explains the read fan-out it creates.",
        "Addresses the large-tenant scan separately from the many-small-tenant case.",
      ],
    },
  },

  {
    topicId: "transactions",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Map each isolation level to the anomaly it permits.",
        "Explain two-phase commit and why a dead coordinator blocks participants.",
        "Distinguish ACID consistency from CAP consistency.",
      ],
      sources: ["ddia-7"],
      blocks: [
        {
          kind: "prose",
          text: "A transaction groups operations so they appear as one indivisible unit. The properties are usually recited as ACID, but the interesting content is in the middle two: atomicity (all or nothing, including on crash) and isolation (concurrent transactions do not see each other's partial work). Isolation is where the real engineering lives, because full isolation is expensive and every real system weakens it.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "ACID's C is not CAP's C",
          text: "ACID consistency means application invariants hold at transaction boundaries — that is a property of your code and constraints, not of the database. CAP consistency means linearizability. A system can be ACID and not linearizable, or linearizable for single objects and not provide ACID transactions.",
        },
        {
          kind: "table",
          caption: "Isolation levels by the anomaly they permit",
          columns: ["Level", "Permits", "Prevents"],
          rows: [
            ["Read uncommitted", "Dirty reads", "Almost nothing"],
            ["Read committed", "Non-repeatable reads, phantom reads", "Dirty reads"],
            ["Repeatable read (snapshot)", "Write skew in some implementations", "Non-repeatable reads, phantoms (with MVCC)"],
            ["Serializable", "Nothing — but may abort transactions", "All of the above"],
          ],
        },
        {
          kind: "prose",
          text: "Serializable isolation can be implemented pessimistically (two-phase locking, which can deadlock and blocks readers) or optimistically (serializable snapshot isolation, which aborts conflicting transactions and must be retried). Either way the application must be prepared for a retry, which means transactions must be idempotent at the boundary.",
        },
        { kind: "heading", text: "Distributed transactions and the coordinator" },
        {
          kind: "prose",
          text: "A transaction spanning multiple partitions or services cannot be committed by each participant independently — they must agree. Two-phase commit does this with a prepare phase (every participant promises it can commit) followed by a commit phase (everyone commits). The promise in the prepare phase is what makes it work, and what makes it dangerous.",
        },
        {
          kind: "flow",
          title: "Two-phase commit",
          steps: ["Coordinator sends prepare", "Participants lock and vote yes/no", "Coordinator decides", "Participants commit or abort", "Coordinator logs the decision"],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "The blocking failure",
          text: "If the coordinator dies after participants vote yes but before the decision is delivered, every participant holds locks and cannot decide unilaterally — they promised not to. They wait, holding resources, until the coordinator recovers. This is why 2PC is described as a blocking protocol and why it is avoided in high-availability paths.",
        },
        {
          kind: "prose",
          text: "The practical alternatives trade atomicity for availability: Saga (a sequence of local transactions with compensating actions), and the transactional outbox (commit the local write and the event in one local transaction, then publish asynchronously). Both accept that intermediate states are visible and that compensation may not be perfectly reversible. Phase 5 covers them in depth.",
        },
        {
          kind: "table",
          caption: "Choosing a distributed consistency mechanism",
          columns: ["Mechanism", "Guarantee", "Failure mode"],
          rows: [
            ["2PC", "Atomic across participants", "Blocking on coordinator failure; lock contention"],
            ["Saga", "Eventual consistency with compensation", "Intermediate states visible; compensation may be lossy"],
            ["Outbox", "Atomic local write + event publication", "Duplicate delivery; consumers must be idempotent"],
          ],
        },
      ],
    },
    checks: [
      {
        id: "p3-tx-1",
        kind: "mcq",
        prompt: "Which anomaly does read-committed isolation permit?",
        options: ["Dirty reads", "Non-repeatable reads", "Lost updates", "Nothing"],
        answer: "Non-repeatable reads",
        hint: "Read committed only hides uncommitted data.",
        explanation:
          "Read committed prevents dirty reads but allows a row to change between two reads in the same transaction — a non-repeatable read.",
      },
      {
        id: "p3-tx-2",
        kind: "mcq",
        prompt: "Why is two-phase commit described as blocking?",
        options: [
          "It locks rows before reading",
          "If the coordinator fails after votes are cast, participants cannot decide alone and must wait holding locks",
          "It requires network round trips",
          "It prevents parallel transactions",
        ],
        answer: "If the coordinator fails after votes are cast, participants cannot decide alone and must wait holding locks",
        hint: "What did each participant promise in the prepare phase?",
        explanation:
          "Participants voted yes and are bound to that vote. Only the coordinator holds the decision, so a coordinator failure strands every participant holding locks.",
      },
      {
        id: "p3-tx-3",
        kind: "mcq",
        prompt: "What does serializable isolation cost that snapshot isolation does not?",
        options: [
          "Higher durability",
          "Aborts, retries, or blocking/lock contention",
          "More storage",
          "Replication lag",
        ],
        answer: "Aborts, retries, or blocking/lock contention",
        hint: "Serializability requires detecting or preventing conflicts.",
        explanation:
          "Either you lock (blocking, deadlocks) or you detect conflicts and abort (client retries). Snapshot isolation avoids both by permitting write skew.",
      },
      {
        id: "p3-tx-4",
        kind: "mcq",
        prompt: "In ACID, what does 'C' mean?",
        options: [
          "Linearizability",
          "Application invariants hold at transaction boundaries",
          "Replicas converge",
          "No dirty reads",
        ],
        answer: "Application invariants hold at transaction boundaries",
        hint: "It is a property of your constraints, not of the network.",
        explanation:
          "ACID consistency means declared constraints hold when a transaction ends. It says nothing about concurrent visibility across replicas — that is isolation and CAP's separate concern.",
      },
    ],
    review: [
      {
        id: "p3-tx-r1",
        kind: "mcq",
        prompt: "Which pattern avoids 2PC's blocking failure while keeping event publication atomic with a local write?",
        options: ["Two-phase commit", "Transactional outbox", "Read committed isolation", "Multi-leader replication"],
        answer: "Transactional outbox",
        hint: "The event is written inside the same local transaction as the data.",
        explanation:
          "The outbox row is committed atomically with the business row, and a separate process tails it to publish. Delivery may duplicate, so consumers must be idempotent.",
      },
    ],
    defense: {
      prompt:
        "You must move money between two services' databases. Compare 2PC with a Saga and state which risk you would rather own, with a reason tied to your availability target.",
      rubric: [
        "Correctly states 2PC's blocking risk and Saga's intermediate-state/compensation risk.",
        "Ties the choice to an availability or correctness target, not to fashion.",
        "Names the idempotency requirement on whichever path is chosen.",
      ],
    },
  },

  {
    topicId: "distributed-trouble",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Explain why a slow node cannot be distinguished from a dead one.",
        "Describe how a process pause can corrupt an algorithm that uses wall clocks.",
        "Explain why partial failure makes distributed programming categorically different.",
      ],
      sources: ["ddia-8"],
      blocks: [
        {
          kind: "prose",
          text: "Everything in this curriculum becomes harder for one reason: in a distributed system, anything can fail partially, and failure is often indistinguishable from slowness. On one machine, a crash is unambiguous. Across a network, a message that has not arrived could be lost, delayed, or the recipient could be paused.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "The timeout is a guess, not an observation",
          text: "When a request times out, you know nothing about what happened on the other side. The write may not have started, may be in progress, or may have completed with the response lost. That uncertainty is the source of essentially every distributed-systems complication, including the need for idempotency.",
        },
        { kind: "heading", text: "Unreliable networks" },
        {
          kind: "prose",
          text: "Packet loss, reordering and variable delay are normal. TCP hides some of it, but adds its own delays through retransmission and buffering, and every queue along the path — in the NIC, the switch, the kernel, the application — adds latency under load. A queue deep enough to absorb a burst is also deep enough to add seconds of delay when sustained load arrives.",
        },
        {
          kind: "prose",
          text: "There is no upper bound on delivery time in an asynchronous network model. That is not pedantry: it means no algorithm can distinguish a crashed node from a very slow one using timeouts alone. Every practical system makes a bet — a timeout of N milliseconds — and every such bet is wrong sometimes.",
        },
        { kind: "heading", text: "Clocks, pauses and silent corruption" },
        {
          kind: "prose",
          text: "Wall clocks drift, and NTP corrections can jump them backwards. More dangerously, a process can be paused for an arbitrary interval — by the scheduler, by a long garbage-collection pause, by a virtual machine being migrated, or by a stop-the-world event. During the pause the process is not running but the world continues.",
        },
        {
          kind: "list",
          items: [
            "A leader that checks 'has my lease expired?' after a pause may act on a stale conclusion and issue a write it no longer has the right to make.",
            "A process that measures elapsed time with a wall clock can see time go backwards and compute a negative duration.",
            "A node that assumes its clock is accurate can believe it wrote after a concurrent write when it did not.",
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "The classic failure",
          text: "A node holds a lease. It pauses for longer than the lease. On resume, it reads the wall clock, miscalculates, and believes the lease is still valid, while another node has already taken it. The remedy is not a better clock — it is fencing: the protected resource rejects any write whose token is lower than the highest it has seen.",
        },
        {
          kind: "table",
          caption: "Failure models and what they permit you to assume",
          columns: ["Model", "Assumes", "Consequence"],
          rows: [
            ["Crash-stop", "Nodes fail and stay down", "Failure detection is possible in principle"],
            ["Crash-recovery", "Nodes may restart with state intact", "Need persistent logs and idempotent replay"],
            ["Byzantine", "Nodes may send arbitrary or malicious messages", "Requires a much larger quorum (3f + 1)"],
          ],
        },
        {
          kind: "prose",
          text: "Most production systems are designed for crash-recovery with unreliable networks and untrusted clocks, not for Byzantine faults. Saying which model you assume is part of a credible design: an algorithm that is correct under crash-stop may be wrong under crash-recovery if it assumes in-memory state survives.",
        },
      ],
    },
    checks: [
      {
        id: "p3-trouble-1",
        kind: "mcq",
        prompt: "A request times out. What do you know about the remote operation?",
        options: [
          "It did not happen",
          "It definitely happened",
          "It may not have started, may be in progress, or may have completed with the response lost",
          "It happened exactly once",
        ],
        answer: "It may not have started, may be in progress, or may have completed with the response lost",
        hint: "A timeout is a local observation, not a remote fact.",
        explanation:
          "This is the fundamental uncertainty. It is why retries must be idempotent: the safest assumption is that the operation may have succeeded.",
      },
      {
        id: "p3-trouble-2",
        kind: "mcq",
        prompt: "Why can a process pause cause data corruption rather than just slowness?",
        options: [
          "It consumes memory",
          "Another node can act while the paused node still believes it holds a lease or lock",
          "It changes the process's IP address",
          "It invalidates the database schema",
        ],
        answer: "Another node can act while the paused node still believes it holds a lease or lock",
        hint: "The world keeps running during a stop-the-world pause.",
        explanation:
          "Leases and locks are time-based. A pause long enough for a lease to expire means the paused node's belief is stale, and acting on it produces conflicting writes.",
      },
      {
        id: "p3-trouble-3",
        kind: "mcq",
        prompt: "What is a fencing token and what does it prevent?",
        options: [
          "A cache key; prevents cache misses",
          "A monotonically increasing number checked by the resource; prevents a stale lock holder from writing",
          "A retry counter; prevents duplicate requests",
          "A checksum; prevents corruption",
        ],
        answer: "A monotonically increasing number checked by the resource; prevents a stale lock holder from writing",
        hint: "The fix is enforced at the resource, not by the client's clock.",
        explanation:
          "The resource remembers the highest token it has accepted and rejects anything lower, so a paused-then-resumed node cannot write even if it believes it holds the lock.",
      },
      {
        id: "p3-trouble-4",
        kind: "mcq",
        prompt: "Which failure model do most production systems actually design for?",
        options: ["Byzantine", "Crash-stop only", "Crash-recovery with unreliable networks and untrusted clocks", "No failures"],
        answer: "Crash-recovery with unreliable networks and untrusted clocks",
        hint: "Nodes restart, messages are lost, clocks drift.",
        explanation:
          "Nodes may restart with state intact, so logs must be durable and replay must be idempotent. Byzantine tolerance is a much stronger (and far more expensive) assumption.",
      },
    ],
    review: [
      {
        id: "p3-trouble-r1",
        kind: "mcq",
        prompt: "Why does an asynchronous network model make failure detection impossible in principle?",
        options: [
          "Messages are encrypted",
          "There is no upper bound on delivery time, so a slow node and a dead node look identical",
          "TCP is reliable",
          "Clocks are synchronised",
        ],
        answer: "There is no upper bound on delivery time, so a slow node and a dead node look identical",
        hint: "Timeouts are choices, not observations.",
        explanation:
          "Without a delivery-time bound no timeout can prove a node is dead, only that it has not answered within your chosen bound.",
      },
    ],
    defense: {
      prompt:
        "Describe a concrete sequence where a garbage-collection pause causes two nodes to both believe they hold a lock, and explain how fencing resolves it.",
      rubric: [
        "Describes the pause, the lease expiry, and the second acquisition in order.",
        "Explains why a better clock does not fix it.",
        "Shows the resource rejecting the stale holder's write via a token.",
      ],
    },
  },

  {
    topicId: "logical-clocks",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Define Lamport's happened-before relation.",
        "Compute Lamport timestamps and explain what ordering they cannot prove.",
        "Explain vector clocks and how concurrency is detected.",
        "Relate logical clocks to total order broadcast.",
      ],
      sources: ["lamport78", "ddia-9"],
      blocks: [
        {
          kind: "prose",
          text: "Lamport's 1978 paper begins with a problem you can state in one sentence: in a distributed system there is no global clock, so what does it mean for one event to happen before another? His answer separates two ideas that physical time conflates — the order of events, and the measurement of duration.",
        },
        {
          kind: "formula",
          label: "Happened-before (→)",
          expression: "a → b  if  a and b are in the same process and a came first,  or  a is a send and b is the matching receive",
          note: "It is the transitive closure of those two rules. If neither a → b nor b → a, the events are concurrent.",
        },
        {
          kind: "prose",
          text: "That definition needs no clocks at all. It is a partial order: some pairs of events are ordered, and some are simply concurrent. Every event is only ordered with respect to events it could have causally influenced — which is exactly the right notion, because only causality can transmit information.",
        },
        { kind: "heading", text: "Lamport timestamps: consistent with causality, not a proof of it" },
        {
          kind: "prose",
          text: "Assign each process a counter. Increment it for every event; attach it to messages; on receipt, set your counter to max(yours, received) + 1. The result satisfies the clock condition: if a → b then L(a) < L(b). That is the guarantee — and only that direction.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The inverse does not hold",
          text: "L(a) < L(b) does NOT imply a → b. Two concurrent events can have different Lamport timestamps purely because of their counters. So Lamport timestamps give you a total order that is consistent with causality, but they cannot tell you whether two events were causally related or merely coincidentally ordered.",
        },
        {
          kind: "prose",
          text: "That distinction matters. If you only need all nodes to agree on one order (a total order broadcast) and the order merely has to respect causality, Lamport timestamps are enough. If you need to detect a genuine conflict — two writes neither of which knows about the other — you need vector clocks.",
        },
        { kind: "heading", text: "Vector clocks: detecting concurrency" },
        {
          kind: "prose",
          text: "A vector clock keeps one counter per process. On a local event, increment your own entry. On send, attach the vector. On receive, take the element-wise maximum of your vector and the received one, then increment your own entry. Comparing two vectors then gives three outcomes, exactly as in Dynamo.",
        },
        {
          kind: "table",
          caption: "Comparing vector clocks a and b",
          columns: ["Condition", "Conclusion"],
          rows: [
            ["Every element of a ≤ b, and a ≠ b", "a → b (a happened before b)"],
            ["Every element of b ≤ a, and a ≠ b", "b → a"],
            ["a = b", "Same event / same causal history"],
            ["Some element of a > b, some < b", "Concurrent — a genuine conflict"],
          ],
        },
        {
          kind: "prose",
          text: "The cost is size: one counter per participant grows with the system. Real implementations cap this — pruning old entries, or using dotted version vectors — and every such approximation weakens the concurrency detection in a way you should be able to describe.",
        },
        { kind: "heading", text: "From ordering to agreement" },
        {
          kind: "prose",
          text: "Total order broadcast requires that every node delivers every message in the same order. That is a stronger requirement than a timestamp: it constrains the order in which messages are *applied* to replicated state. It is also equivalent to consensus — which is why the next topics are about Paxos and Raft rather than about clocks.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why this sequence matters",
          text: "Lamport gives you a consistent order without consensus. Consensus gives you an agreed order that can be used to replicate state. Raft is a consensus algorithm designed to be understandable, and it is used for exactly that: agreeing on the contents and order of a log.",
        },
      ],
    },
    checks: [
      {
        id: "p3-clocks-1",
        kind: "mcq",
        prompt: "L(a) = 3 and L(b) = 7 for two events on different nodes. What can you conclude?",
        options: [
          "a happened before b",
          "b happened before a",
          "Nothing about causality — only that the timestamps differ",
          "The events are concurrent",
        ],
        answer: "Nothing about causality — only that the timestamps differ",
        hint: "The clock condition is one-directional.",
        explanation:
          "Lamport timestamps guarantee a → b implies L(a) < L(b). The converse is false: concurrent events can have unequal timestamps.",
      },
      {
        id: "p3-clocks-2",
        kind: "mcq",
        prompt: "Two vector clocks: a = [2, 0, 1] and b = [1, 1, 1]. What is the relationship?",
        options: ["a → b", "b → a", "Concurrent", "Identical"],
        answer: "Concurrent",
        hint: "Compare element by element. Does either dominate?",
        explanation:
          "a has a higher first element, b has a higher second. Neither dominates, so the events are concurrent — a genuine conflict for a replicated store to resolve.",
      },
      {
        id: "p3-clocks-3",
        kind: "mcq",
        prompt: "What does total order broadcast require that a Lamport timestamp alone does not provide?",
        options: [
          "Smaller message sizes",
          "Agreement: every node delivers messages in the same order",
          "Physical clock synchronisation",
          "Vector clocks",
        ],
        answer: "Agreement: every node delivers messages in the same order",
        hint: "A timestamp orders events for one observer; broadcast must order them for everyone.",
        explanation:
          "Total order broadcast is an agreement problem and is equivalent to consensus. A Lamport timestamp gives a consistent order but does not make nodes agree on delivery.",
      },
      {
        id: "p3-clocks-4",
        kind: "mcq",
        prompt: "Why is 'happened-before' the right notion of ordering rather than physical time?",
        options: [
          "It is cheaper to compute",
          "Only a causal relationship can transmit information, so only it can affect state",
          "Physical clocks are always wrong",
          "It uses less memory",
        ],
        answer: "Only a causal relationship can transmit information, so only it can affect state",
        hint: "What can one event do to another?",
        explanation:
          "If a could not have influenced b, no ordering between them can matter for correctness. Causality is the strongest ordering that is both necessary and observable.",
      },
    ],
    review: [
      {
        id: "p3-clocks-r1",
        kind: "mcq",
        prompt: "Why do production vector-clock implementations prune entries?",
        options: [
          "To save bandwidth in messages only",
          "Because one counter per participant grows without bound, at the cost of weaker concurrency detection",
          "Because pruning improves accuracy",
          "Because clocks must be synchronised",
        ],
        answer: "Because one counter per participant grows without bound, at the cost of weaker concurrency detection",
        hint: "The data structure is linear in the number of participants.",
        explanation:
          "Unbounded growth is impractical, so entries are dropped or compressed. The trade is real: pruning can miss a genuine concurrent update.",
      },
    ],
    defense: {
      prompt:
        "You must detect conflicting edits to a shared document across three regions. Choose between Lamport timestamps and vector clocks and defend the choice with the failure each option permits.",
      rubric: [
        "Correctly states that Lamport timestamps cannot distinguish concurrency from ordering.",
        "Chooses vector clocks if conflict detection is genuinely required, and states the size cost.",
        "Describes what happens on a detected conflict (merge, present both, last-write-wins with a stated risk).",
      ],
    },
  },

  {
    topicId: "consensus-foundations",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Define linearizability operationally and test a history against it.",
        "Explain why a majority is the magic number for safety.",
        "Describe Paxos as used behind Chubby and why coarse-grained locks suffice.",
        "Explain fencing tokens in the context of a lock service.",
      ],
      sources: ["ddia-9", "chubby"],
      blocks: [
        {
          kind: "prose",
          text: "Consensus is getting a set of nodes to agree on a value despite failures. It sounds abstract until you notice it is the core of every reliable distributed system: who is the leader, what is the next log entry, what is the committed configuration. Agreement is expensive, which is why systems isolate it into a small service rather than putting it on the hot path.",
        },
        { kind: "heading", text: "Linearizability, operationally" },
        {
          kind: "prose",
          text: "A system is linearizable if it behaves as though there is a single copy of the data and every operation takes effect atomically at some point between its invocation and its response. Practical test: if operation B starts after operation A completed, B must observe A's effect. If they overlap in time, either order is legal.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why 'a single copy' is a useful fiction",
          text: "Linearizability is not about having one copy — it is about being indistinguishable from having one. That reframing is what makes it testable: record a history of operations with real-time start and end points and check whether any sequential order of the one-copy model explains every response.",
        },
        { kind: "heading", text: "The majority rule" },
        {
          kind: "prose",
          text: "Any two majorities of the same set overlap in at least one node. That single fact is the foundation of every consensus algorithm: because two majorities overlap, a decision cannot be forgotten — at least one participant in any future vote remembers it. It is also why consensus requires a majority rather than a plurality, and why a cluster with an even number of nodes offers no benefit over the next smaller odd number.",
        },
        {
          kind: "formula",
          label: "Quorum overlap",
          expression: "|A| > n/2  and  |B| > n/2  ⟹  A ∩ B ≠ ∅",
          note: "n = 3 → majority is 2. Two majorities of 3 nodes always share at least one node.",
        },
        { kind: "heading", text: "Paxos and why Chubby exists" },
        {
          kind: "prose",
          text: "Paxos is the classic consensus algorithm: a set of acceptors agrees on a single value, tolerating a minority of failures, despite message reordering and arbitrary delays. It is famously difficult to implement correctly, and — more importantly — single-value consensus is not by itself a useful service.",
        },
        {
          kind: "prose",
          text: "Chubby's contribution is not a new algorithm; it is a packaging decision. It wraps Paxos in a coarse-grained lock service with sessions. Lock acquisition is rare compared to data operations, so the expensive consensus path stays off the critical path. The service holds a small amount of metadata (kilobytes per client, by design) and prioritises reliability and consistency over throughput.",
        },
        {
          kind: "list",
          items: [
            "Coarse-grained: a client acquires a lock and holds it for minutes or hours, not microseconds.",
            "Sessions: the client keeps a lease alive with heartbeats, so the server can tell when it has gone away.",
            "Sequencer (fencing token): every lock grant carries a monotonically increasing number that the protected resource checks.",
            "Watch notifications: clients learn about changes without polling, which is what makes it usable for configuration and membership.",
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "A lock service cannot fix a paused client by itself",
          text: "A client that pauses longer than its session and then resumes will believe it still holds the lock. Chubby's answer is the sequencer: the lock is granted with an increasing token, and the resource that the lock protects must reject writes carrying an older token. Without that check, the lock is advisory only.",
        },
        {
          kind: "table",
          caption: "What each piece is responsible for",
          columns: ["Component", "Responsibility", "What it does not guarantee"],
          rows: [
            ["Paxos", "Agreement on the next value", "Liveness under a bad leader; usefulness"],
            ["Chubby sessions", "Detecting client death", "That the client stops acting"],
            ["Sequencers", "Rejecting stale lock holders", "Anything if the resource ignores them"],
            ["Lock service", "Mutual exclusion for coordination", "Data-plane performance"],
          ],
        },
      ],
    },
    checks: [
      {
        id: "p3-cons-1",
        kind: "mcq",
        prompt: "Operation B begins after operation A has returned. A linearizable system must:",
        options: [
          "Allow either order if they are fast enough",
          "Reflect A's effect in B's result",
          "Only reflect A if replicas are synchronised",
          "Reject B until replication completes",
        ],
        answer: "Reflect A's effect in B's result",
        hint: "This is the operational reading of 'single copy, real-time order'.",
        explanation:
          "Real-time order is part of linearizability. If B started after A finished, no legal single-copy execution can place B before A.",
      },
      {
        id: "p3-cons-2",
        kind: "mcq",
        prompt: "Why does consensus need a majority rather than a plurality?",
        options: [
          "Majorities are faster",
          "Any two majorities overlap, so a decision cannot be forgotten by a later vote",
          "Pluralities are impossible to compute",
          "It reduces message count",
        ],
        answer: "Any two majorities overlap, so a decision cannot be forgotten by a later vote",
        hint: "Consider two successive votes with disjoint voters.",
        explanation:
          "The overlap is the memory. Without it, a later quorum could be unaware of an earlier decision and contradict it.",
      },
      {
        id: "p3-cons-3",
        kind: "mcq",
        prompt: "What does Chubby's sequencer (fencing token) protect against?",
        options: [
          "Message loss",
          "A client acting on a lock it no longer holds because it was paused",
          "Disk failure",
          "Slow consensus rounds",
        ],
        answer: "A client acting on a lock it no longer holds because it was paused",
        hint: "The client's belief can be stale even when the server's state is correct.",
        explanation:
          "The server cannot stop a paused client from resuming. Ordering tokens let the protected resource reject the stale holder's writes.",
      },
      {
        id: "p3-cons-4",
        kind: "mcq",
        prompt: "Why is Chubby deliberately coarse-grained and low-throughput?",
        options: [
          "Hardware limitations",
          "Because locking is rare, so consensus stays off the hot path while reliability is maximised",
          "Because Paxos is slow",
          "To save disk",
        ],
        answer: "Because locking is rare, so consensus stays off the hot path while reliability is maximised",
        hint: "Think about how often a system needs to elect a master or change a config.",
        explanation:
          "Packaging consensus as a rarely-used lock service means the expensive part is not on the data path, and the service can be tuned purely for reliability.",
      },
    ],
    review: [
      {
        id: "p3-cons-r1",
        kind: "numeric",
        prompt: "A 5-node consensus cluster. What is the smallest majority?",
        answer: 3,
        hint: "floor(5/2) + 1.",
        explanation: "floor(5/2) + 1 = 3. Two such sets must share at least one node.",
      },
    ],
    defense: {
      prompt:
        "You have a lock service and a shared storage volume. Explain why holding the lock is not sufficient, using a pause-and-resume sequence.",
      rubric: [
        "Describes the pause, the session expiry, and a second client acquiring the lock.",
        "Explains that the resumed client still believes it holds the lock.",
        "Uses fencing tokens checked by the storage resource to reject the stale writer.",
      ],
    },
  },

  {
    topicId: "raft",
    lesson: {
      estimatedMinutes: 25,
      objectives: [
        "Trace an election from timeout to majority, including term increments.",
        "Explain the log-matching property and the current-term commit rule.",
        "Explain why a candidate with a stale log cannot win.",
        "Distinguish a 3 | 2 split from a true 2 | 3 split and predict the outcome of each.",
      ],
      sources: ["raft", "ddia-9"],
      blocks: [
        {
          kind: "prose",
          text: "Raft decomposes consensus into three explicit sub-problems — leader election, log replication, and safety — and gives each its own rules. That decomposition is the paper's actual contribution: it is not a faster algorithm, it is an algorithm you can implement correctly by following the instructions.",
        },
        {
          kind: "flow",
          title: "The lifecycle",
          steps: ["Follower", "Election timeout", "Candidate (term + 1, self-vote)", "RequestVote to peers", "Majority → Leader", "AppendEntries heartbeats"],
        },
        { kind: "heading", text: "Elections" },
        {
          kind: "prose",
          text: "Followers expect periodic heartbeats. When a follower's randomized election timeout expires (typically 150–300 ms, randomized specifically to avoid simultaneous candidacies) it increments its term, votes for itself, and requests votes. A candidate that gathers a majority becomes leader for that term and immediately sends heartbeats to establish authority.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Terms are the logical clock",
          text: "Every RPC carries a term. Any node seeing a higher term updates its own and reverts to follower. This one rule, applied everywhere, eliminates most stale-leader problems: an isolated old leader learns about the new term as soon as it can talk to anyone again.",
        },
        {
          kind: "prose",
          text: "A vote is granted only if three conditions hold: the term is at least the voter's, the voter has not already voted in this term, and the candidate's log is at least as up-to-date as the voter's — comparing the last log term, then the last log index. That third condition is the election restriction, and it is the load-bearing part of Raft's safety argument.",
        },
        {
          kind: "formula",
          label: "Log up-to-date test",
          expression: "(lastTerm_candidate, lastIndex_candidate) ≥ (lastTerm_voter, lastIndex_voter)  lexicographically",
          note: "Higher last term wins; ties are broken by index. This is why a node missing committed entries cannot be elected.",
        },
        { kind: "heading", text: "Log replication" },
        {
          kind: "prose",
          text: "The leader appends the client command to its log and sends AppendEntries with the previous entry's index and term. A follower accepts only if it has a matching entry at that position — the log-matching property. On mismatch it rejects, and the leader decrements nextIndex for that follower and retries, walking backwards until the logs converge. This repair loop is why Raft tolerates arbitrary follower divergence.",
        },
        {
          kind: "prose",
          text: "Commitment requires a majority. The leader advances its commit index only for an entry from its current term that a majority has stored. Entries from earlier terms commit indirectly, once a current-term entry commits. That rule is subtle and necessary: a leader cannot know whether an old-term entry is actually replicated on a majority without committing something in its own term.",
        },
        { kind: "heading", text: "The partition case the syllabus singles out" },
        {
          kind: "prose",
          text: "In a five-voter cluster, losing contact with two followers leaves the leader with itself and two followers — three voters, which is a majority. The leader keeps committing. This is a 3 | 2 split, and the two isolated nodes cannot elect a new leader because two votes is not a majority of five.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "The trap in the scenario",
          text: "'The leader is separated from two of four followers' is NOT automatically a minority. With five voters, the leader plus two remaining followers is three — a majority. Only a true {A,B} | {C,D,E} split puts the old leader in the minority, and only then does it stop committing and does the other side elect a new leader.",
        },
        {
          kind: "table",
          caption: "Predicting the outcome of a split",
          columns: ["Split in a 5-voter cluster", "Old leader's side", "Result"],
          rows: [
            ["3 | 2 (leader + 2 followers | 2 followers)", "Majority", "Leader keeps committing; the 2 cannot elect anyone"],
            ["2 | 3 (leader + 1 follower | 3 followers)", "Minority", "Leader cannot commit; the 3 elect a new leader in a higher term"],
            ["1 | 4 (leader alone)", "Minority", "Leader cannot commit; new leader elected immediately"],
          ],
        },
        {
          kind: "prose",
          text: "When the partition heals, the old minority leader encounters a higher term and steps down. Its uncommitted suffix is truncated by the new leader's AppendEntries because it does not match the new leader's log at that position. Committed entries are never truncated, because a committed entry exists on a majority, and any newly elected leader must have a log at least as up-to-date as a majority — which means it must contain everything committed.",
        },
        {
          kind: "tryIt",
          simulation: "raft",
          instruction:
            "Start with 5 voters and no partition. Run a few ticks to establish a leader and commit entries. Then split {A,B} | {C,D,E}, set a heal tick, and watch the old leader step down and its uncommitted entries disappear.",
        },
      ],
    },
    checks: [
      {
        id: "p3-raft-1",
        kind: "numeric",
        prompt: "A 5-voter cluster loses contact between the leader and two followers. How many voters are on the leader's side, including itself?",
        answer: 3,
        hint: "One leader plus the followers it can still reach.",
        explanation:
          "Three. That is a majority of five, so the leader keeps committing — this is a 3 | 2 split, not a minority.",
      },
      {
        id: "p3-raft-2",
        kind: "mcq",
        prompt: "Why can a candidate that is missing committed entries never win an election?",
        options: [
          "It has a lower term",
          "Voters reject it because its log is not at least as up-to-date as theirs",
          "It cannot send RequestVote",
          "It will time out immediately",
        ],
        answer: "Voters reject it because its log is not at least as up-to-date as theirs",
        hint: "This is the election restriction from the paper.",
        explanation:
          "A committed entry lives on a majority. Any winning candidate must get votes from a majority, so it must be at least as up-to-date as at least one node holding that entry — hence it must have the entry.",
      },
      {
        id: "p3-raft-3",
        kind: "mcq",
        prompt: "Why does a leader commit only entries from its current term directly?",
        options: [
          "Older entries are invalid",
          "An old-term entry can be overwritten unless a current-term entry commits, which proves majority replication",
          "It reduces network traffic",
          "Followers cannot store old entries",
        ],
        answer: "An old-term entry can be overwritten unless a current-term entry commits, which proves majority replication",
        hint: "The commit rule is about proving a majority holds it.",
        explanation:
          "Committing a current-term entry is the proof that a majority has replicated the log up to that point, which carries all earlier entries with it. This is why older entries commit indirectly.",
      },
      {
        id: "p3-raft-4",
        kind: "mcq",
        prompt: "A follower rejects AppendEntries. What does the leader do?",
        options: [
          "Steps down immediately",
          "Decrements nextIndex for that follower and retries with an earlier entry",
          "Removes the follower from the cluster",
          "Truncates its own log",
        ],
        answer: "Decrements nextIndex for that follower and retries with an earlier entry",
        hint: "The leader walks backwards to find the point of divergence.",
        explanation:
          "This repair loop converges the logs by finding the last index where they agree. It is how Raft recovers from arbitrary follower divergence.",
      },
      {
        id: "p3-raft-5",
        kind: "mcq",
        prompt: "After a partition heals, what happens to the old minority leader's uncommitted entries?",
        options: [
          "They are preserved because they were written first",
          "They are truncated when the new leader's AppendEntries reveals a mismatch",
          "They are committed by the new leader automatically",
          "They are moved to a new term without truncation",
        ],
        answer: "They are truncated when the new leader's AppendEntries reveals a mismatch",
        hint: "Only committed entries are protected.",
        explanation:
          "Uncommitted entries on a minority leader were never accepted by a majority, so they are not part of the log. The new leader's log wins and the suffix is discarded.",
      },
    ],
    review: [
      {
        id: "p3-raft-r1",
        kind: "mcq",
        prompt: "A 5-voter cluster with 2 nodes isolated. Can the isolated side ever commit a write?",
        options: [
          "Yes, if it has the old leader",
          "No — two votes is not a majority of five",
          "Yes, after a timeout",
          "Only for reads",
        ],
        answer: "No — two votes is not a majority of five",
        hint: "Count the votes required.",
        explanation:
          "A majority of five is three. Two voters cannot elect a leader and cannot commit, regardless of which nodes they are.",
      },
    ],
    defense: {
      prompt:
        "Walk through a full leader failover in a 5-voter cluster where the leader is isolated with one follower. Name every message, every term change, and what happens to in-flight writes.",
      rubric: [
        "Correctly identifies the split as a minority (2 of 5) and the other side as a majority (3 of 5).",
        "Traces: timeout, term increment, RequestVote with log-freshness check, majority, AppendEntries.",
        "States that uncommitted writes on the old leader are truncated, and explains why committed ones cannot be.",
      ],
    },
  },
];
