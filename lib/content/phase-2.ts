import type { TopicContent } from "@/lib/curriculum/types";

export const PHASE_2_CONTENT: TopicContent[] = [
  {
    topicId: "storage-engines",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Explain why a B-tree pays write amplification and an LSM-tree pays read amplification.",
        "Trace a write through a memtable, an SSTable flush and a compaction.",
        "Compute write amplification for a page-oriented engine as page size grows.",
        "Choose row versus column layout for a stated analytical query.",
      ],
      sources: ["ddia-3"],
      blocks: [
        {
          kind: "prose",
          text: "A storage engine's job is to turn logical records into bytes and back, fast. There are only two families that matter in practice, and they differ in the single most consequential physical choice available: whether you update data in place or append it. That choice dictates your read cost, your write cost, your space overhead and your failure modes.",
        },
        { kind: "heading", text: "B-trees: update in place, fixed-size pages" },
        {
          kind: "prose",
          text: "A B-tree keeps records sorted in fixed-size pages — classically 4 KB. To find a key you descend from the root, one page read per level. To write a key, you find the leaf page containing it, modify it, and write the whole page back. That is the crucial detail: disks and SSDs are read and written in blocks, not bytes, so a single-record update costs a whole-page write plus a write-ahead log record for crash recovery.",
        },
        {
          kind: "formula",
          label: "Page-oriented write cost",
          expression: "physical slots written ≈ 1 (WAL) + page capacity, per logical update",
          note: "Grow the page and each update rewrites more. That is why page size is a throughput decision, not just a space decision.",
        },
        {
          kind: "prose",
          text: "When a page is full and you need to insert in the middle, it splits into two half-full pages and the parent gets a new pointer. Those half-empty pages are the space overhead: a freshly split tree sits near 50% occupancy and drifts up as inserts fill the gaps. A split also rewrites both halves and the parent, which is a burst of write amplification on top of the steady-state cost.",
        },
        {
          kind: "list",
          items: [
            "Reads are predictable: logarithmic in the number of pages, one page per level, usually with the upper levels cached.",
            "Every key exists in exactly one place, so range scans are a straightforward in-order walk.",
            "Write amplification comes from page rewrites and splits. Space amplification comes from half-full pages.",
          ],
        },
        { kind: "heading", text: "LSM-trees: append, then merge" },
        {
          kind: "prose",
          text: "A log-structured merge tree refuses to modify anything in place. A write goes into an in-memory balanced structure (the memtable) and, for durability, into an append-only log. When the memtable reaches a threshold it is written out as an immutable sorted file — an SSTable — and a fresh memtable takes over. Because every write is an append, the disk head never seeks, which is why write-heavy workloads favour this design.",
        },
        {
          kind: "prose",
          text: "The bill arrives at read time and at compaction time. A point read must consult the memtable and then each SSTable newest-first until it finds the key, so read amplification grows with the number of files. Compaction — merging SSTables and discarding overwritten versions — bounds that number, but compaction rewrites live data, and that rewrite is where LSM write amplification actually comes from.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Compaction is a scheduling problem, not a detail",
          text: "If compaction cannot keep up with write volume, the number of SSTables grows without bound and read latency degrades. If it runs too aggressively, it competes with foreground writes for I/O. Real engines expose this as a knob precisely because there is no universally correct setting.",
        },
        {
          kind: "table",
          caption: "The two families, honestly compared",
          columns: ["Property", "B-tree", "LSM-tree"],
          rows: [
            ["Write path", "In-place page rewrite + WAL", "Append to memtable and log, then flush"],
            ["Write amplification", "High: ~1 + page capacity per update, plus splits", "Lower, but compaction rewrites live data"],
            ["Read amplification", "Low and predictable (tree depth)", "Depends on SSTable count; Bloom filters help"],
            ["Space overhead", "Half-full pages after splits", "Multiple versions until compaction"],
            ["Best for", "Read-heavy, update-heavy, predictable latency", "Write-heavy ingest, time-series, log data"],
          ],
        },
        { kind: "heading", text: "OLTP versus OLAP: the layout question" },
        {
          kind: "prose",
          text: "OLTP workloads touch a few records by key and need row layout: all the columns of a record are adjacent, so one read gets everything. OLAP workloads scan millions of rows but touch a few columns, so row layout is pathological — you read every column to use three. Column-oriented layout stores each column contiguously, which makes a scan cheap and compresses well because a column holds values of one type with low cardinality.",
        },
        {
          kind: "table",
          caption: "Row versus column layout",
          columns: ["Query", "Row layout", "Column layout"],
          rows: [
            ["Fetch one order by id", "Excellent — one contiguous read", "Poor — must gather a column value from every column file"],
            ["Sum revenue over 10M rows by month", "Poor — reads every column", "Excellent — reads two columns and compresses well"],
            ["Update one field on one row", "Cheap", "Expensive — rewrite column blocks"],
          ],
        },
        {
          kind: "tryIt",
          simulation: "storage",
          instruction:
            "Run the B-tree at a 8-record page and note splits, fill factor and write amplification. Switch to LSM with the same write count and compare. Then lower the compaction trigger and watch LSM write amplification climb.",
        },
      ],
    },
    checks: [
      {
        id: "p2-store-1",
        kind: "mcq",
        prompt: "Why does a B-tree rewrite an entire page for a single-record update?",
        options: [
          "Because the engine is inefficient",
          "Because storage devices read and write in blocks, so a page is the smallest writable unit",
          "Because B-trees are not sorted",
          "Because the WAL is disabled",
        ],
        answer: "Because storage devices read and write in blocks, so a page is the smallest writable unit",
        hint: "Think about the physical granularity of I/O, not the logical record size.",
        explanation:
          "The hardware cannot write 40 bytes into a 4 KB block. The page is the unit of I/O, so an in-place update costs a full page write plus a WAL record.",
      },
      {
        id: "p2-store-2",
        kind: "mcq",
        prompt: "Where does an LSM-tree's write amplification primarily come from?",
        options: [
          "Rewriting the memtable on every write",
          "Compaction rewriting live records as SSTables merge",
          "Random disk seeks",
          "Reading SSTables at query time",
        ],
        answer: "Compaction rewriting live records as SSTables merge",
        hint: "The individual write is an append. What happens later?",
        explanation:
          "Appends are cheap. The cost arrives when compaction merges files and rewrites every live record into a new SSTable, potentially repeatedly as data moves down the levels.",
      },
      {
        id: "p2-store-3",
        kind: "mcq",
        prompt: "A nightly job scans 200M rows and aggregates three columns. Which layout is appropriate?",
        options: [
          "Row-oriented, because rows are simpler",
          "Column-oriented, because the query touches few columns of many rows",
          "B-tree, because it is sorted",
          "Either — layout does not affect scans",
        ],
        answer: "Column-oriented, because the query touches few columns of many rows",
        hint: "Which layout avoids reading columns you do not need?",
        explanation:
          "Columnar layout reads only the three needed columns and compresses each well. Row layout would read all columns for every row, most of it discarded.",
      },
      {
        id: "p2-store-4",
        kind: "numeric",
        prompt: "A B-tree with 16-record pages and no splits writes one logical update. How many record slots are physically written (WAL + page)?",
        answer: 17,
        unit: "slots",
        hint: "1 + page capacity.",
        explanation:
          "One WAL record plus a whole 16-slot page = 17 physical slots for a single logical update. That ratio is the lever the page-size knob controls.",
      },
    ],
    review: [
      {
        id: "p2-store-r1",
        kind: "mcq",
        prompt: "An LSM engine accumulates many SSTables and compaction falls behind. What is the direct symptom?",
        options: [
          "Writes become impossible",
          "Point reads slow down because more files must be consulted",
          "The memtable overflows silently",
          "Page splits increase",
        ],
        answer: "Point reads slow down because more files must be consulted",
        hint: "Read amplification is a function of file count.",
        explanation:
          "Each additional SSTable is another candidate to check newest-first. Bloom filters reduce the cost per check but the count still governs worst-case latency.",
      },
    ],
    defense: {
      prompt:
        "Pick a workload you know (ingest-heavy or scan-heavy) and defend a storage engine choice using read and write amplification, not reputation.",
      rubric: [
        "States the workload's dominant operation with a rough ratio.",
        "Quantifies read and write amplification for the chosen engine, even approximately.",
        "Names the cost being accepted (compaction stalls, space overhead, page splits).",
      ],
    },
  },

  {
    topicId: "gfs",
    lesson: {
      estimatedMinutes: 18,
      objectives: [
        "Explain why GFS separates the metadata path from the data path.",
        "Justify 64 MB chunks in terms of metadata size and access pattern.",
        "Explain record append and the duplicates it permits.",
        "Describe what a single master does not become a bottleneck for.",
      ],
      sources: ["gfs"],
      blocks: [
        {
          kind: "prose",
          text: "GFS was designed in 2003 for a workload Google knew intimately: very large files, mostly appends, read sequentially, written once, and running on commodity machines that fail constantly. Every design choice follows from that workload. If your workload is small random writes, GFS is the wrong system and reading it as a general-purpose file system will teach you the wrong lesson.",
        },
        { kind: "heading", text: "One master, many chunkservers" },
        {
          kind: "prose",
          text: "Files are split into 64 MB chunks. Each chunk is replicated on three chunkservers by default. A single master holds the namespace and the chunk-to-server mapping, but it never carries file data. Clients ask the master which chunkservers hold a chunk, then read directly from a chunkserver. That separation is the central move: the control plane handles metadata, the data plane handles bytes, and the data plane is where the volume is.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why 64 MB is enormous by design",
          text: "A large chunk makes the master's metadata small (one entry per 64 MB, not per 4 KB), reduces the number of client-master interactions, and keeps most reads on a single chunkserver over a long sequential scan. The cost is internal fragmentation for small files and hot chunks for very hot files — both real, both accepted.",
        },
        {
          kind: "flow",
          title: "A read",
          steps: ["Client asks master", "Master returns chunk handle + locations", "Client caches mapping", "Client reads bytes from nearest chunkserver"],
        },
        {
          kind: "prose",
          text: "The lease mechanism keeps the master out of the write path for the data itself. The master grants a lease to one replica for a chunk; that replica becomes the primary and sequences mutations; other replicas follow in a pipeline. The master's involvement is periodic and small, so its throughput ceiling is metadata operations, not bytes.",
        },
        { kind: "heading", text: "Record append and its duplicates" },
        {
          kind: "prose",
          text: "GFS offers an atomic append operation rather than a general write-at-offset. Record append is at-least-once: if a replica fails mid-append, the client retries and some replicas may end up with the record twice. The paper is explicit that consumers must tolerate duplicates and padding. That is a deliberate trade: for a log of crawled documents, a duplicate is cheap and a lost record is expensive.",
        },
        {
          kind: "compare",
          leftTitle: "What GFS optimises",
          rightTitle: "What it gives up",
          rows: [
            ["Sequential append throughput on commodity disks", "Small random writes", "Batch and append; never seek randomly"],
            ["A tiny metadata footprint from 64 MB chunks", "Small-file efficiency", "Expect fragmentation and hot-spotting on single hot files"],
            ["At-least-once append semantics", "Exactly-once append", "Make consumers idempotent, or deduplicate downstream"],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "The single master is a real risk, and the paper says so",
          text: "GFS relies on shadow masters for read-only availability during master failure, and on fast restart of the master from its operation log. There is no automated election in the original design — that is precisely the gap Chubby, and later systems like Spanner, exist to close.",
        },
      ],
    },
    checks: [
      {
        id: "p2-gfs-1",
        kind: "mcq",
        prompt: "Why does the GFS master not become a data throughput bottleneck?",
        options: [
          "It replicates all data itself",
          "It only serves metadata; clients read and write chunk data directly to chunkservers",
          "It caches every file in memory",
          "Chunks are small",
        ],
        answer: "It only serves metadata; clients read and write chunk data directly to chunkservers",
        hint: "Where do the actual bytes flow?",
        explanation:
          "The master handles the namespace and chunk locations. Bulk data moves directly between client and chunkservers, so the master's load scales with file and chunk counts, not bytes transferred.",
      },
      {
        id: "p2-gfs-2",
        kind: "numeric",
        prompt: "A 1 TB file stored in 64 MB chunks needs how many chunk entries in the master's metadata? (1 TB = 10⁶ MB, ignore the last partial chunk)",
        answer: 15625,
        unit: "chunks",
        tolerance: 1,
        hint: "1,000,000 / 64.",
        explanation:
          "10⁶ MB / 64 MB ≈ 15,625 chunk entries. With 4 KB chunks it would be 256,000 entries — 16× more metadata for the same bytes.",
      },
      {
        id: "p2-gfs-3",
        kind: "mcq",
        prompt: "Record append in GFS can produce duplicate records. What is the correct client strategy?",
        options: [
          "Assume exactly-once and count on it",
          "Tolerate duplicates and padding, and deduplicate downstream",
          "Disable replication to avoid duplicates",
          "Use smaller chunks",
        ],
        answer: "Tolerate duplicates and padding, and deduplicate downstream",
        hint: "The paper states the guarantee explicitly. Build to the stated guarantee.",
        explanation:
          "At-least-once means duplicates are possible by design. The consumer must be idempotent or deduplicate; assuming exactly-once is how you get inflated counts.",
      },
    ],
    review: [
      {
        id: "p2-gfs-r1",
        kind: "mcq",
        prompt: "What is the primary reason GFS chooses such large chunks?",
        options: [
          "To make writes slower",
          "To keep the master's metadata small and reduce metadata interactions",
          "Because disks have 64 MB blocks",
          "To avoid replication",
        ],
        answer: "To keep the master's metadata small and reduce metadata interactions",
        hint: "The master's cost scales with the number of entries.",
        explanation:
          "Fewer, larger chunks mean fewer metadata entries and fewer client-master round trips, at the cost of fragmentation and hot chunks.",
      },
    ],
    defense: {
      prompt:
        "Your product needs to store millions of 50 KB user avatars. Explain why GFS-style 64 MB chunks are a poor fit and what you would do instead.",
      rubric: [
        "Identifies the fragmentation and metadata consequences of a small-file workload.",
        "Proposes an alternative (object store with bundle/packing, smaller chunk sizes, CDN edge).",
        "Quantifies or estimates the waste.",
      ],
    },
  },

  {
    topicId: "bigtable",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Describe the Bigtable data model including the timestamp dimension.",
        "Trace a write through the commit log, memtable and SSTable.",
        "Explain what tablets are and why splitting matters.",
        "Explain Chubby's role in the bootstrapping path.",
      ],
      sources: ["bigtable", "chubby"],
      blocks: [
        {
          kind: "prose",
          text: "Bigtable is a sparse, distributed, persistent multi-dimensional sorted map. That sentence is precise and worth unpacking, because each adjective is a design decision: sparse means absent columns cost nothing; sorted means range scans are efficient and row order is the primary access path; multi-dimensional means a cell is addressed by (row, column, timestamp).",
        },
        {
          kind: "code",
          language: "text",
          caption: "The model, concretely",
          code: `row key            column family:qualifier       timestamp        value
"com.cnn.www"      contents:html                  t3               "<html>…"
"com.cnn.www"      anchor:cnnsi.com               t9               "CNN"
"com.cnn.www"      anchor:my.look.ca              t8               "CNN.com"

Row keys are sorted. All reads and writes of one row are atomic.
Column families are the unit of physical locality and compression.`,
        },
        {
          kind: "prose",
          text: "The row key determines placement: Bigtable maintains rows in lexicographic order and splits a table into tablets, each a contiguous range of rows served by one tablet server. That is range partitioning. It makes range scans cheap and creates the hot-spot problem: a row key with a monotonic prefix (a timestamp, a sequential id) sends all writes to the last tablet. The standard fix is to prefix a hash or reverse the timestamp.",
        },
        { kind: "heading", text: "The write path" },
        {
          kind: "flow",
          title: "A Bigtable write",
          steps: ["Write appended to commit log (GFS)", "Write into in-memory memtable", "Memtable full → frozen", "Frozen memtable flushed as an SSTable (GFS)", "Minor/major compaction merges SSTables"],
        },
        {
          kind: "prose",
          text: "This is the LSM pattern from the storage engine world, with GFS providing durability. The commit log is what makes the memtable safe: without it, a tablet-server crash would lose every unflushed write. Reads merge the memtable with the SSTables it shadows — which is the same read-amplification cost, mitigated by Bloom filters and locality groups.",
        },
        {
          kind: "prose",
          text: "Locality groups let you group column families that are accessed together so they are stored in separate SSTables. That is a physical-layout decision expressed in the data model, and it is the reason Bigtable's 'column family' concept exists at all rather than just 'column'.",
        },
        { kind: "heading", text: "Chubby: what is a lock service doing here?" },
        {
          kind: "prose",
          text: "Someone has to hold the authoritative list of tablet locations, and that someone must not be a single unmonitored process. Bigtable uses Chubby for exactly two things in this path: electing a single live master, and storing the bootstrap pointer to the root tablet. Chubby is a Paxos-backed lock service with sessions, so its answers are consistent and it can tell a client its lock is still valid via a session heartbeat.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Chubby is deliberately coarse-grained",
          text: "It is not a high-throughput store. It holds a small amount of data and is optimised for reliability and consistency, because its entire job is to be the one thing that cannot disagree with itself. That is why it is trusted for master election — including by GFS.",
        },
        {
          kind: "callout",
          tone: "warning",
          title: "A session does not make the lock automatic",
          text: "A paused process can believe it still holds a lock after its session expired. That is why clients that act under a lock must also present a fencing token — a monotonically increasing number the protected resource checks — so stale holders cannot write.",
        },
      ],
    },
    checks: [
      {
        id: "p2-bt-1",
        kind: "mcq",
        prompt: "In Bigtable, what does 'sparse' mean in practice?",
        options: [
          "Data is stored on few disks",
          "Absent columns in a row consume no storage",
          "Rows are stored unsorted",
          "Only one column family per table",
        ],
        answer: "Absent columns in a row consume no storage",
        hint: "Think of the web-crawl example where most pages have no anchor column.",
        explanation:
          "The map is sparse: a cell exists only if written. With millions of possible columns and rows containing only a few, this is what makes the wide-column model practical.",
      },
      {
        id: "p2-bt-2",
        kind: "mcq",
        prompt: "A monotonic row-key prefix (an increasing timestamp) is a bad choice because:",
        options: [
          "It breaks the sort order",
          "All writes land on the last tablet, creating a hot spot",
          "It prevents compaction",
          "SSTables cannot store timestamps",
        ],
        answer: "All writes land on the last tablet, creating a hot spot",
        hint: "Rows are range-partitioned in sorted order.",
        explanation:
          "Range partitioning means sequential keys go to the same tablet. Prefixing with a hash (or reversing the timestamp) spreads the writes across tablets.",
      },
      {
        id: "p2-bt-3",
        kind: "mcq",
        prompt: "What does the commit log provide that the memtable alone cannot?",
        options: [
          "Lower latency",
          "Durability across a tablet-server crash",
          "Compression",
          "Consistent reads",
        ],
        answer: "Durability across a tablet-server crash",
        hint: "The memtable lives in volatile memory.",
        explanation:
          "The memtable is memory. The commit log on GFS is what lets a new tablet server rebuild the memtable after a crash, which is what makes the write durable before it is flushed.",
      },
      {
        id: "p2-bt-4",
        kind: "mcq",
        prompt: "Which two jobs does Bigtable ask Chubby to do?",
        options: [
          "Store user data and run queries",
          "Elect a master and hold the bootstrap pointer to the root tablet",
          "Compress SSTables and run compaction",
          "Serve reads and replicate chunks",
        ],
        answer: "Elect a master and hold the bootstrap pointer to the root tablet",
        hint: "Chubby is a lock service, not storage.",
        explanation:
          "Chubby provides exactly one live master and a consistent place for the root-tablet location. Everything else in the data path is tabletservers over GFS.",
      },
    ],
    review: [
      {
        id: "p2-bt-r1",
        kind: "mcq",
        prompt: "Why do locality groups exist?",
        options: [
          "To replicate data",
          "To store column families that are read together in separate, adjacent files",
          "To reduce the number of tablets",
          "To enable cross-row transactions",
        ],
        answer: "To store column families that are read together in separate, adjacent files",
        hint: "It is a physical layout decision expressed in the schema.",
        explanation:
          "Locality groups keep related column families together on disk so a read pattern touches one region instead of many — less read amplification for that access pattern.",
      },
    ],
    defense: {
      prompt:
        "Choose a row key for a time-series table where you need both fast recent-range scans and even write distribution. Explain the key design and the cost it imposes on range queries.",
      rubric: [
        "Recognises the hot-spot risk from monotonic keys.",
        "Proposes a key structure that spreads writes (bucketed prefix, hash prefix, reversed timestamp).",
        "States the cost to range-scan efficiency honestly.",
      ],
    },
  },

  {
    topicId: "dynamo",
    lesson: {
      estimatedMinutes: 22,
      objectives: [
        "Explain how consistent hashing with virtual nodes distributes keys.",
        "Compute quorum sizes and explain the R + W > N rule.",
        "Describe vector clocks and what they can and cannot order.",
        "Explain sloppy quorum and hinted handoff as availability mechanisms.",
        "Reproduce the milestone measurement: key movement under mod N versus a ring.",
      ],
      sources: ["dynamo", "sdi-5"],
      blocks: [
        {
          kind: "prose",
          text: "Dynamo's requirement was not speed or elegance — it was that the shopping cart must accept a write even when machines and network links are failing. Amazon made a deliberate, explicit choice: availability first, consistency eventually. Every mechanism in the paper is in service of that choice, and reading it any other way produces confusion about what the paper recommends.",
        },
        { kind: "heading", text: "Partitioning: the ring and its virtual nodes" },
        {
          kind: "prose",
          text: "Naive partitioning is hash(key) mod N. It is simple, perfectly balanced, and catastrophically unstable: change N and almost every key changes owner. For N = 10 growing to 11, only about 1/11 of keys keep their server; roughly 91% move. For a petabyte-scale store, that is a migration event every time you add capacity.",
        },
        {
          kind: "formula",
          label: "Key movement under modulo partitioning",
          expression: "moved ≈ 1 − N/(N+1) = 1/(N+1)",
          note: "For N = 8 this is 1/9 ≈ 11%… of the keys that did NOT move. The moved fraction is 1 − 8/9 ≈ 88.9%. Read the formula direction carefully.",
        },
        {
          kind: "prose",
          text: "Consistent hashing puts both keys and nodes on the same circular space. A key belongs to the first node clockwise from it. Adding a node only affects the arc between the new node and its predecessor, so only about 1/(N+1) of keys move — and every moved key moves to the new node, which means migration is a copy to one server rather than a reshuffle across all of them.",
        },
        {
          kind: "formula",
          label: "Key movement under consistent hashing",
          expression: "moved ≈ 1/(N+1)   and all of them land on the new node",
          note: "Compare directly: for N = 8, about 11% versus about 89%.",
        },
        {
          kind: "callout",
          tone: "gotcha",
          title: "One hash cell per node is still unbalanced",
          text: "With a single position per node, arcs vary wildly in size and some nodes own twice their share. Virtual nodes fix this: each physical node claims many ring positions, so its total arc converges toward the mean by the law of large numbers. Measured at 120 vnodes per node, the max-to-mean ownership ratio is typically within ~1.5×; at one vnode it can exceed 3×.",
        },
        {
          kind: "prose",
          text: "Virtual nodes fix *statistical* imbalance, not a *semantic* hot key. If one image is requested a thousand times more often than the others, the node(s) owning that key are hot regardless of how evenly the key space is divided. The fixes are replication of that key, a request-local cache, or splitting the key deliberately (sharding the counter).",
        },
        { kind: "heading", text: "Replication and quorums" },
        {
          kind: "prose",
          text: "Each key is replicated to N nodes — the first N distinct physical nodes clockwise on the ring, walking past virtual nodes belonging to the same physical node. Reads and writes specify how many replicas must respond: R and W. The classic rule is R + W > N, which guarantees a read quorum and a write quorum overlap in at least one node that has seen the latest write.",
        },
        {
          kind: "table",
          caption: "Quorum configurations for N = 3",
          columns: ["Configuration", "R + W > N?", "Behaviour"],
          rows: [
            ["W=1, R=1", "No", "Fastest; a read can miss the write entirely"],
            ["W=2, R=2", "Yes (4 > 3)", "Balanced; common default"],
            ["W=3, R=1", "Yes (4 > 3)", "Write-heavy; all replicas must respond or the write fails"],
            ["W=1, R=3", "Yes (4 > 3)", "Read-heavy; one reachable node is enough to write, then read all"],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "R + W > N gives read-your-write overlap, not linearizability",
          text: "Quorum intersection guarantees that *some* node in the read quorum has the latest version. It does not force the read to return it without version reconciliation, and concurrent writes to the same key can still diverge. That is why vector clocks exist in this same paper.",
        },
        { kind: "heading", text: "Availability under failure: sloppy quorum and hinted handoff" },
        {
          kind: "prose",
          text: "Strict quorums fail when too many of a key's home replicas are unreachable. Dynamo relaxes the membership: if the preferred nodes are down, writes go to the next nodes on the ring, and those nodes hold a hint — a note that says 'this replica belongs to node X, give it back when X returns'. That is sloppy quorum with hinted handoff. Writes keep succeeding; the cost is that the durability of a write now depends on nodes that were never meant to hold it.",
        },
        { kind: "heading", text: "Conflict resolution: vector clocks" },
        {
          kind: "prose",
          text: "A vector clock is a list of (node, counter) pairs accumulated as a version passes through coordinators. Comparing two clocks gives three outcomes: one strictly dominates the other (causal order — discard the older), they are equal (same version), or they are concurrent (genuine conflict, hand both to the application).",
        },
        {
          kind: "table",
          caption: "Comparing vector clocks",
          columns: ["Comparison", "Meaning", "Action"],
          rows: [
            ["A dominates B", "A causally follows B", "Keep A"],
            ["A equals B", "Same version", "Keep either"],
            ["Neither dominates", "Concurrent writes", "Application merges (e.g. union the cart)"],
          ],
        },
        {
          kind: "prose",
          text: "The shopping cart resolution is instructive and honest: Dynamo hands both versions to the application, which unions the items and re-writes the merged cart. 'Add to cart' commutes; 'remove from cart' does not, and Amazon's answer was to make removal a tombstone the merge respects. That is application-level conflict resolution, not a database feature.",
        },
        {
          kind: "tryIt",
          simulation: "hashing",
          instruction:
            "Start with 8 nodes and 1 vnode each; note the imbalance. Raise vnodes to 120 and watch it drop. Then add a ninth node and compare key movement under the ring against the mod N baseline shown in the panel.",
        },
      ],
    },
    checks: [
      {
        id: "p2-dyn-1",
        kind: "numeric",
        prompt: "N = 8 nodes using mod N partitioning grow to 9. What percentage of keys change owner? (one decimal)",
        answer: 88.9,
        unit: "%",
        tolerance: 1,
        hint: "Keys keep their owner only if hash % 8 == hash % 9. That fraction is 8/9.",
        explanation:
          "About 8/9 of keys keep their owner, so about 1/9 ≈ 11.1% stay and 88.9% move — the reshuffle consistent hashing exists to avoid.",
      },
      {
        id: "p2-dyn-2",
        kind: "numeric",
        prompt: "N = 8 nodes on a consistent ring grow to 9. What percentage of keys move (expected)? (one decimal)",
        answer: 11.1,
        unit: "%",
        tolerance: 2,
        hint: "Only the new node's arc changes hands: 1/(N+1).",
        explanation:
          "About 1/9 ≈ 11.1% of keys move, and every one of them moves to the new node. That is an 8× reduction in migration cost.",
      },
      {
        id: "p2-dyn-3",
        kind: "mcq",
        prompt: "With N = 3 replicas, which (R, W) pair does NOT guarantee read-your-write overlap?",
        options: ["R=2, W=2", "R=1, W=3", "R=3, W=1", "R=1, W=1"],
        answer: "R=1, W=1",
        hint: "Check R + W > N.",
        explanation:
          "1 + 1 = 2, which is not greater than 3. The read quorum and write quorum can be disjoint sets of nodes, so a read can miss the write entirely.",
      },
      {
        id: "p2-dyn-4",
        kind: "mcq",
        prompt: "Two vector clocks for the same key are concurrent (neither dominates). What does Dynamo do?",
        options: [
          "Discard the older one by wall-clock timestamp",
          "Return both versions and let the application resolve the conflict",
          "Reject both writes",
          "Elect a leader to serialise them",
        ],
        answer: "Return both versions and let the application resolve the conflict",
        hint: "Dynamo is an AP system: it does not refuse and does not coordinate.",
        explanation:
          "Concurrent versions are surfaced to the client, which merges them (for a cart, union of items). Resolution is pushed to the application by design.",
      },
      {
        id: "p2-dyn-5",
        kind: "mcq",
        prompt: "What is hinted handoff?",
        options: [
          "A cache warm-up technique",
          "A fallback replica temporarily holds a write for an unavailable home replica and forwards it when that node recovers",
          "A way to reduce vector clock size",
          "A compaction strategy",
        ],
        answer: "A fallback replica temporarily holds a write for an unavailable home replica and forwards it when that node recovers",
        hint: "Availability is preserved by relaxing which nodes are 'allowed' to accept the write.",
        explanation:
          "Sloppy quorum routes to the next healthy nodes, which store a hint. Availability is preserved; the trade is that durability now depends on nodes outside the key's home replica set.",
      },
    ],
    review: [
      {
        id: "p2-dyn-r1",
        kind: "numeric",
        prompt: "N = 3 replicas, W = 2. What is the minimum R that satisfies R + W > N?",
        answer: 2,
        hint: "R > 3 − 2.",
        explanation: "R + 2 > 3 requires R ≥ 2.",
      },
    ],
    defense: {
      prompt:
        "You are sizing a cache cluster with 12 nodes and 256 vnodes each. A colleague proposes 1 vnode per node to save memory. Quantify the disagreement and explain what neither configuration fixes.",
      rubric: [
        "Quantifies the imbalance at low vnode counts (max/mean ratio, standard deviation of ownership).",
        "Explains the law-of-large-numbers mechanism behind virtual nodes.",
        "Correctly states that neither fixes a semantically hot key.",
      ],
    },
  },

  {
    topicId: "spanner",
    lesson: {
      estimatedMinutes: 20,
      objectives: [
        "Explain what TrueTime provides and why an uncertainty interval is enough.",
        "Trace commit-wait and derive why it produces external consistency.",
        "Explain how a read-only transaction avoids locking.",
        "State the cost of Spanner's consistency and when it is the wrong choice.",
      ],
      sources: ["spanner"],
      blocks: [
        {
          kind: "prose",
          text: "Spanner's claim is narrow and enormous: globally distributed transactions that are externally consistent — a stronger statement than serializable, because it adds real-time ordering. If transaction T2 starts after T1 commits anywhere on Earth, T2 must observe T1. Achieving that across continents normally requires coordination on every commit. Spanner buys the ordering with hardware instead.",
        },
        { kind: "heading", text: "TrueTime: an interval, not a timestamp" },
        {
          kind: "prose",
          text: "Every machine has a clock, and every clock is wrong. The usual engineering response is to pretend the error is small. Spanner's response is to measure it: TrueTime returns an interval [earliest, latest] that is guaranteed to contain the true time. The width is ε, the bounded uncertainty, derived from GPS receivers and atomic clocks in each datacenter.",
        },
        {
          kind: "formula",
          label: "TrueTime",
          expression: "TT.now() = [t_earliest, t_latest],  with t_latest − t_earliest = 2ε",
          note: "The guarantee is a bound, not accuracy. That distinction is what makes the rest of the design provable.",
        },
        {
          kind: "callout",
          tone: "insight",
          title: "Why an interval is more useful than a precise-but-wrong timestamp",
          text: "With a bounded interval you can wait until you are certain a timestamp is in the past. With an unbounded error you can never be certain, which is exactly the corner Lamport's logical clocks were invented to avoid.",
        },
        { kind: "heading", text: "Commit-wait: buying the ordering with latency" },
        {
          kind: "prose",
          text: "When a transaction commits, Spanner assigns it a timestamp equal to the TrueTime interval's latest bound. Before acknowledging the commit, it waits until TrueTime's earliest bound exceeds that timestamp — that is, it waits out the uncertainty. Only then can it be certain that any later transaction anywhere will receive a larger timestamp.",
        },
        {
          kind: "flow",
          title: "The commit path",
          steps: ["Acquire locks", "Choose commit timestamp t = TT.latest", "Replicate via Paxos", "Wait until TT.earliest > t", "Acknowledge"],
        },
        {
          kind: "prose",
          text: "The wait is typically a few milliseconds because ε is small, but it is a real, permanent addition to write latency. This is the honest trade at the centre of the paper: Spanner spends write latency and expensive clock infrastructure to buy externally consistent global transactions. A system that cannot afford either should not choose this design.",
        },
        { kind: "heading", text: "Snapshot reads without locks" },
        {
          kind: "prose",
          text: "Read-only transactions choose a timestamp and read a consistent snapshot at that time, using multi-version storage. No locks are needed for reads, which is why Spanner can serve read-only traffic across regions without coordinating with writers. A read-write transaction must acquire locks, which means cross-region latency for cross-region data — and that is the real cost model: reads are cheap and distributed, cross-region writes are not.",
        },
        {
          kind: "table",
          caption: "Spanner versus Dynamo on the same question",
          columns: ["Question", "Dynamo", "Spanner"],
          rows: [
            ["Write during a partition", "Accepted (sloppy quorum, hinted handoff)", "Requires a Paxos majority per tablet group"],
            ["Consistency", "Eventual; caller merges concurrent versions", "External (serializable + real-time order)"],
            ["Clock assumption", "Wall clocks avoided for correctness", "Bounded uncertainty used to order globally"],
            ["Cost", "Cheap commodity hardware", "Atomic clocks, GPS, higher write latency"],
          ],
        },
        {
          kind: "callout",
          tone: "warning",
          title: "Do not generalise TrueTime",
          text: "You probably do not have GPS-synchronised atomic clocks in every region. Without a bound on clock error, commit-wait is not provably correct. That is why most systems reach for Raft-based coordination and serializable isolation rather than copying Spanner's timestamp scheme.",
        },
      ],
    },
    checks: [
      {
        id: "p2-sp-1",
        kind: "mcq",
        prompt: "What does TrueTime actually return?",
        options: [
          "The exact current time",
          "An interval guaranteed to contain the true time, with a bounded width",
          "A logical clock counter",
          "A vector clock",
        ],
        answer: "An interval guaranteed to contain the true time, with a bounded width",
        hint: "The word 'bounded' is the whole point.",
        explanation:
          "TT.now() returns [earliest, latest]. The guarantee that true time lies within the interval, with a known maximum width, is what makes commit-wait provable.",
      },
      {
        id: "p2-sp-2",
        kind: "mcq",
        prompt: "Why does Spanner wait before acknowledging a commit?",
        options: [
          "To batch writes",
          "So that no future transaction can receive a smaller timestamp than this commit",
          "To let replicas catch up on reads",
          "To reduce lock contention",
        ],
        answer: "So that no future transaction can receive a smaller timestamp than this commit",
        hint: "The wait converts 'probably later' into 'certainly later'.",
        explanation:
          "Commit-wait waits out the uncertainty interval so the commit timestamp is provably in the past. Any later transaction must then receive a strictly greater timestamp, which is external consistency.",
      },
      {
        id: "p2-sp-3",
        kind: "mcq",
        prompt: "Why can Spanner serve read-only transactions at a chosen timestamp without acquiring locks?",
        options: [
          "Because reads are always consistent by default",
          "Because it reads a multi-version snapshot at that timestamp",
          "Because it disables replication for reads",
          "Because it uses vector clocks",
        ],
        answer: "Because it reads a multi-version snapshot at that timestamp",
        hint: "What makes a past state readable without blocking current writers?",
        explanation:
          "Multi-version storage keeps older versions, so a read can pick a timestamp and see exactly the state as of then without coordinating with in-flight writes.",
      },
      {
        id: "p2-sp-4",
        kind: "mcq",
        prompt: "Which two costs does Spanner's consistency model impose?",
        options: [
          "Cheaper hardware and lower write latency",
          "Commit-wait latency and expensive clock infrastructure",
          "More conflict resolution and larger vector clocks",
          "Higher read amplification and compaction stalls",
        ],
        answer: "Commit-wait latency and expensive clock infrastructure",
        hint: "The ordering comes from somewhere.",
        explanation:
          "Every write pays the commit-wait, and the bound on ε requires atomic clocks and GPS per datacenter. That is the stated price of externally consistent global transactions.",
      },
    ],
    review: [
      {
        id: "p2-sp-r1",
        kind: "mcq",
        prompt: "A team without GPS-synchronised clocks copies Spanner's commit-wait scheme. What is the flaw?",
        options: [
          "Commit-wait is too slow",
          "Without a bound on clock error, waiting cannot prove the timestamp is in the past",
          "Paxos cannot be used with commit-wait",
          "Multi-version storage is incompatible",
        ],
        answer: "Without a bound on clock error, waiting cannot prove the timestamp is in the past",
        hint: "The correctness argument depends on ε being bounded.",
        explanation:
          "Commit-wait's proof relies on a known maximum clock error. Without it, the wait duration is a guess and external consistency is not guaranteed.",
      },
    ],
    defense: {
      prompt:
        "A team wants Spanner-style external consistency but has no bounded clock infrastructure. Propose a defensible alternative and state precisely what you give up.",
      rubric: [
        "Names a mechanism that does not require bounded clocks (Raft-based ordering, single-region authority, hybrid logical clocks).",
        "States the concrete cost (cross-region write latency, reduced availability during partition).",
        "Avoids claiming external consistency is free or that logical clocks give real-time ordering.",
      ],
    },
  },
];
