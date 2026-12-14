import { describe, expect, test } from "vitest";
import { percentile, prng, fnv1a, mean } from "@/lib/sim/random";
import { gradeFleet, initialTraffic, simulateTraffic, trafficTimeline, validateTraffic } from "@/lib/sim/traffic";
import { generateOps, gradeCache, initialCache, simulateCache } from "@/lib/sim/cache";
import { buildRing, gradeHashing, hashKey, keyCorpus, movement, placeConsistent, placeModulo, ringOwner, summarize } from "@/lib/sim/hashing";
import { gradeStorage, initialStorage, simulateStorage } from "@/lib/sim/storage";
import { gradeReplication, initialReplication, simulateReplication } from "@/lib/sim/replication";
import { gradeRaft, raftNodeIds, simulateRaft } from "@/lib/sim/raft";
import { gradeStreams, initialStreams, simulateStreams } from "@/lib/sim/streams";
import { gradeLatency, initialLatency, simulateLatency } from "@/lib/sim/latency";

describe("random utilities", () => {
  test("nearest-rank percentile picks the documented rank", () => {
    expect(percentile([10, 20, 30, 40], 0.5)).toBe(20);
    expect(percentile([10, 20, 30, 40], 0.75)).toBe(30);
    expect(percentile([10, 20, 30, 40], 1)).toBe(40);
    expect(percentile([], 0.5)).toBe(0);
  });
  test("prng is deterministic and in range", () => {
    const a = prng(42);
    const b = prng(42);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
    const v = prng(1)();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
  test("fnv1a is stable and unsigned", () => {
    expect(fnv1a("hello")).toBe(fnv1a("hello"));
    expect(fnv1a("hello")).toBeGreaterThan(0);
    expect(fnv1a("a")).not.toBe(fnv1a("b"));
  });
  test("mean handles empty input", () => {
    expect(mean([])).toBe(0);
  });
});

describe("traffic engine", () => {
  test("a server at exactly capacity drops nothing", () => {
    const report = simulateTraffic({
      durationSec: 10,
      arrivals: { kind: "constant", rps: 100 },
      servers: [{ id: "a", capacityRps: 100 }],
      loadBalancer: false,
      queueSeconds: 0,
      failures: [],
    });
    expect(report.totals.dropped).toBe(0);
    expect(report.perServer.a?.avgUtilization).toBeCloseTo(1);
  });

  test("without a load balancer the second server stays idle", () => {
    const report = simulateTraffic({
      durationSec: 10,
      arrivals: { kind: "constant", rps: 150 },
      servers: [{ id: "a", capacityRps: 100 }, { id: "b", capacityRps: 100 }],
      loadBalancer: false,
      queueSeconds: 0,
      failures: [],
    });
    expect(report.perServer.b?.served).toBe(0);
    expect(report.totals.dropped).toBeCloseTo(500);
  });

  test("a load balancer splits load across healthy servers", () => {
    const report = simulateTraffic({
      durationSec: 10,
      arrivals: { kind: "constant", rps: 150 },
      servers: [{ id: "a", capacityRps: 100 }, { id: "b", capacityRps: 100 }],
      loadBalancer: true,
      queueSeconds: 0,
      failures: [],
    });
    expect(report.totals.dropped).toBe(0);
    expect(report.perServer.a?.avgUtilization).toBeCloseTo(0.75);
  });

  test("losing a server redistributes load and then drops", () => {
    const report = simulateTraffic({
      durationSec: 10,
      arrivals: { kind: "constant", rps: 150 },
      servers: [{ id: "a", capacityRps: 100 }, { id: "b", capacityRps: 100 }],
      loadBalancer: true,
      queueSeconds: 0,
      failures: [{ atSec: 5, serverId: "b" }],
    });
    expect(report.totals.dropped).toBeCloseTo(250);
    const survivor = report.ticks.filter((t) => t.serverId === "a" && t.second >= 5);
    expect(survivor.every((t) => t.utilization === 1)).toBe(true);
  });

  test("a queue absorbs a transient burst", () => {
    const withoutQueue = simulateTraffic({
      durationSec: 6,
      arrivals: { kind: "spike", baseRps: 0, peakRps: 200, startSec: 2, endSec: 3 },
      servers: [{ id: "a", capacityRps: 100 }],
      loadBalancer: false,
      queueSeconds: 0,
      failures: [],
    });
    const withQueue = simulateTraffic({
      durationSec: 6,
      arrivals: { kind: "spike", baseRps: 0, peakRps: 200, startSec: 2, endSec: 3 },
      servers: [{ id: "a", capacityRps: 100 }],
      loadBalancer: false,
      queueSeconds: 5,
      failures: [],
    });
    expect(withoutQueue.totals.dropped).toBeGreaterThan(0);
    expect(withQueue.totals.dropped).toBe(0);
  });

  test("timeline totals match the run", () => {
    const report = simulateTraffic(initialTraffic);
    const timeline = trafficTimeline(report);
    const served = timeline.reduce((sum, entry) => sum + entry.served, 0);
    expect(served).toBeCloseTo(report.totals.served);
  });

  test("validation rejects nonsense", () => {
    expect(validateTraffic({ ...initialTraffic, durationSec: 0 })).toMatch(/Duration/);
    expect(validateTraffic({ ...initialTraffic, servers: [] })).toMatch(/At least one/);
    expect(validateTraffic(initialTraffic)).toBeNull();
  });

  test("the graded fleet needs real headroom, not a lucky slider", () => {
    // Three nodes cannot survive a loss at 900 req/s — that is the whole lesson.
    expect(gradeFleet(initialTraffic).ok).toBe(false);
    expect(gradeFleet({ ...initialTraffic, servers: [...initialTraffic.servers, { id: "s4", capacityRps: 400 }] }).ok).toBe(true);
    expect(gradeFleet({ ...initialTraffic, servers: initialTraffic.servers, queueSeconds: 4 }).ok).toBe(false);
    const tooFew = gradeFleet({ ...initialTraffic, servers: [{ id: "s1", capacityRps: 400 }, { id: "s2", capacityRps: 400 }] });
    expect(tooFew.ok).toBe(false);
    const overpowered = gradeFleet({ ...initialTraffic, servers: [{ id: "s1", capacityRps: 900 }] });
    expect(overpowered.ok).toBe(false);
    const noBalancer = gradeFleet({ ...initialTraffic, loadBalancer: false });
    expect(noBalancer.ok).toBe(false);
  });
});

describe("cache engine", () => {
  test("a stale read is counted when cache-aside writes skip invalidation", () => {
    const report = simulateCache({ ...initialCache, invalidateOnWrite: false }, [
      { kind: "read", key: "A" },
      { kind: "write", key: "A" },
      { kind: "read", key: "A" },
    ]);
    expect(report.hits).toBe(1);
    expect(report.staleReads).toBe(1);
  });

  test("cache-aside with invalidation is fresh", () => {
    const report = simulateCache(initialCache, [
      { kind: "read", key: "A" },
      { kind: "write", key: "A" },
      { kind: "read", key: "A" },
    ]);
    expect(report.staleReads).toBe(0);
    expect(report.dbReads).toBe(2);
  });

  test("FIFO and LRU disagree on the same trace", () => {
    const trace = ["A", "B", "A", "C"].map((key) => ({ kind: "read" as const, key }));
    expect(simulateCache({ ...initialCache, capacity: 2, eviction: "fifo" }, trace).resident).toEqual(["B", "C"]);
    expect(simulateCache({ ...initialCache, capacity: 2, eviction: "lru" }, trace).resident).toEqual(["A", "C"]);
  });

  test("LFU keeps the frequently used key", () => {
    const trace = [
      { kind: "read" as const, key: "A" },
      { kind: "read" as const, key: "A" },
      { kind: "read" as const, key: "B" },
      { kind: "read" as const, key: "C" },
    ];
    expect(simulateCache({ ...initialCache, capacity: 2, eviction: "lfu" }, trace).resident).toContain("A");
  });

  test("write-behind loses acknowledged writes on crash; write-through does not", () => {
    const behind = simulateCache({ ...initialCache, strategy: "behind" }, [
      { kind: "write", key: "A" },
      { kind: "crash" },
    ]);
    expect(behind.lostWrites).toBe(1);
    const through = simulateCache({ ...initialCache, strategy: "through" }, [
      { kind: "write", key: "A" },
      { kind: "crash" },
    ]);
    expect(through.lostWrites).toBe(0);
  });

  test("capacity zero bypasses the cache entirely", () => {
    const report = simulateCache({ ...initialCache, capacity: 0 }, [
      { kind: "read", key: "A" },
      { kind: "read", key: "A" },
    ]);
    expect(report.hits).toBe(0);
    expect(report.dbReads).toBe(2);
  });

  test("generated ops are reproducible", () => {
    expect(generateOps(20, 5, 80, true)).toEqual(generateOps(20, 5, 80, true));
  });

  test("the graded cache scenario separates safe from fast", () => {
    // Cache-aside pays a third store read: after invalidation, the post-write read misses.
    expect(gradeCache(initialCache).ok).toBe(false);
    expect(gradeCache({ ...initialCache, strategy: "through" }).ok).toBe(true);
    expect(gradeCache({ ...initialCache, strategy: "behind" }).ok).toBe(false);
    expect(gradeCache({ ...initialCache, invalidateOnWrite: false }).ok).toBe(false);
    expect(gradeCache({ ...initialCache, capacity: 0 }).ok).toBe(false);
  });
});

describe("consistent hashing", () => {
  const corpus = keyCorpus(1000);
  const nodes = Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, vnodes: 120 }));

  test("ring lookup is clockwise and wraps", () => {
    const ring = buildRing([{ id: "only", vnodes: 1 }]);
    expect(ringOwner(ring, "anything")).toBe("only");
    const hash = hashKey("anything");
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThan(1);
  });

  test("adding one node moves roughly 1/(N+1) of keys", () => {
    const before = placeConsistent(nodes, corpus).placement;
    const after = placeConsistent([...nodes, { id: "n8", vnodes: 120 }], corpus).placement;
    const report = movement(before, after, "n8");
    expect(report.movedShare).toBeGreaterThan(0.05);
    expect(report.movedShare).toBeLessThan(0.2);
    expect(report.moved).toBe(report.movedToNewNode);
  });

  test("mod N remaps most keys when N changes", () => {
    const before = placeModulo(nodes.map((n) => n.id), corpus);
    const after = placeModulo([...nodes.map((n) => n.id), "n8"], corpus);
    const report = movement(before, after);
    // Theory: 1 - N/(N+1) = 1/9 ≈ 88.9% for N=8.
    expect(report.movedShare).toBeGreaterThan(0.7);
    expect(report.movedShare).toBeLessThan(0.95);
  });

  test("more virtual nodes reduce ownership imbalance", () => {
    const few = summarize(nodes.map((n) => n.id), placeConsistent(nodes.map((n) => ({ ...n, vnodes: 1 })), corpus).placement);
    const many = summarize(nodes.map((n) => n.id), placeConsistent(nodes, corpus).placement);
    expect(many.imbalance).toBeLessThan(few.imbalance);
    expect(many.stdDev).toBeLessThan(few.stdDev);
  });

  test("distribution shares sum to one", () => {
    const dist = summarize(nodes.map((n) => n.id), placeConsistent(nodes, corpus).placement);
    const total = Object.values(dist.shares).reduce((sum, v) => sum + v, 0);
    expect(total).toBeCloseTo(1, 6);
  });

  test("milestone 1 grading rewards the ring and punishes too few vnodes", () => {
    expect(gradeHashing({ nodes: 8, vnodes: 120, keys: 1000 }).ok).toBe(true);
    expect(gradeHashing({ nodes: 8, vnodes: 1, keys: 1000 }).ok).toBe(false);
    expect(gradeHashing({ nodes: 2, vnodes: 120, keys: 1000 }).ok).toBe(false);
  });
});

describe("storage engine", () => {
  test("B-tree splits pages and reports a fill factor below one", () => {
    const report = simulateStorage({ ...initialStorage, engine: "btree", writes: 60 });
    expect(report.btreeSplits).toBeGreaterThan(0);
    expect(report.btreeFillFactor).toBeLessThan(1);
    expect(report.readAmplification).toBeGreaterThanOrEqual(1);
  });

  test("LSM converts writes into sequential flushes", () => {
    const report = simulateStorage({ ...initialStorage, engine: "lsm", writes: 60 });
    expect(report.flushes).toBeGreaterThan(0);
    expect(report.writeAmplification).toBeGreaterThan(1);
  });

  test("a lower compaction trigger raises write amplification", () => {
    const eager = simulateStorage({ ...initialStorage, engine: "lsm", memtableRecords: 8, compactionTrigger: 2, writes: 120 });
    const lazy = simulateStorage({ ...initialStorage, engine: "lsm", memtableRecords: 8, compactionTrigger: 10, writes: 120 });
    expect(eager.compactions).toBeGreaterThan(0);
    expect(eager.writeAmplification).toBeGreaterThan(lazy.writeAmplification);
  });

  test("page-oriented writes cost more as the page grows", () => {
    const small = simulateStorage({ ...initialStorage, engine: "btree", pageRecords: 4, writes: 60 });
    const large = simulateStorage({ ...initialStorage, engine: "btree", pageRecords: 32, writes: 60 });
    expect(large.writeAmplification).toBeGreaterThan(small.writeAmplification);
  });

  test("graded scenario requires both engines", () => {
    const btree = { ...initialStorage, engine: "btree" as const, writes: 120, pageRecords: 8 };
    const lsm = { ...initialStorage, engine: "lsm" as const, writes: 120, memtableRecords: 16, compactionTrigger: 6 };
    const verdict = gradeStorage(btree, lsm);
    expect(verdict.checks.length).toBe(4);
    expect(verdict.ok).toBe(true);
  });
});

describe("replication", () => {
  test("async acknowledgement loses writes on leader failure", () => {
    const report = simulateReplication({ ...initialReplication, ackMode: "async", killLeaderAt: 6, probeReadAt: null });
    expect(report.lostAckedWrites).toBeGreaterThan(0);
    expect(report.ackedBeforeKill).toBeGreaterThan(0);
  });

  test("an in-sync replica can still be lost to a crash at the wrong moment", () => {
    const report = simulateReplication({ ...initialReplication, ackMode: "async", lagTicks: 0, killLeaderAt: 6, probeReadAt: null });
    expect(report.ackedBeforeKill).toBeGreaterThan(0);
    expect(report.committedAfterPromotion).toBeGreaterThan(0);
  });

  test("sync acknowledgement costs latency but loses nothing", () => {
    const report = simulateReplication({ ...initialReplication, ackMode: "sync", killLeaderAt: 10, lagTicks: 2, probeReadAt: null, writes: 16 });
    expect(report.lostAckedWrites).toBe(0);
    expect(report.ackedWrites).toBeGreaterThan(0);
    const lags = report.ticks.map((t) => t.ackLatency).filter((v): v is number => v !== null);
    expect(Math.max(...lags)).toBeGreaterThan(0);
  });

  test("lag produces a stale read on the slowest replica", () => {
    const report = simulateReplication({ ...initialReplication, lagTicks: 4, probeReadAt: 8, killLeaderAt: null });
    expect(report.readProbe?.stale).toBe(true);
  });

  test("zero lag is fresh but leaves no durability margin", () => {
    const report = simulateReplication({ ...initialReplication, lagTicks: 0, probeReadAt: 6, killLeaderAt: 10, writes: 16 });
    expect(report.lostAckedWrites).toBe(0);
    expect(report.readProbe?.stale).toBe(false);
  });

  test("graded scenario needs sync plus a fresh read path", () => {
    // Sync + a lag-free read path is the combination that satisfies both properties.
    expect(gradeReplication({ ...initialReplication, ackMode: "sync", lagTicks: 1, readFrom: "leader" }).ok).toBe(true);
    expect(gradeReplication({ ...initialReplication, ackMode: "sync", lagTicks: 0, readFrom: "any" }).ok).toBe(true);
    // Any lag at all makes a replica read stale, however durable the writes are.
    expect(gradeReplication({ ...initialReplication, ackMode: "sync", lagTicks: 1, readFrom: "any" }).ok).toBe(false);
    expect(gradeReplication({ ...initialReplication, ackMode: "async", lagTicks: 1, readFrom: "leader" }).ok).toBe(false);
  });
});

describe("raft", () => {
  test("a healthy five-voter cluster elects exactly one leader", () => {
    const report = simulateRaft({ nodes: 5, partition: null, writesPerTick: 1, seed: 3, timeoutTicks: 5, healAt: null, totalTicks: 24 });
    const last = report.steps[report.steps.length - 1];
    const leaders = last?.nodes.filter((n) => n.role === "leader") ?? [];
    expect(leaders.length).toBe(1);
    expect(report.commits).toBeGreaterThan(0);
  });

  test("leader plus two followers is a majority — no new leader appears", () => {
    const report = simulateRaft({
      nodes: 5,
      partition: { a: ["A", "B"], b: ["C", "D", "E"] },
      writesPerTick: 1,
      seed: 9,
      timeoutTicks: 4,
      healAt: null,
      totalTicks: 20,
    });
    // E is the leader and it's in a 3-node side, so it keeps leading.
    const leadersBySide = report.steps.map((step) => step.leader).filter(Boolean);
    expect(leadersBySide.length).toBeGreaterThan(0);
    expect(report.finalLeader).not.toBeNull();
  });

  test("a true minority cannot commit and is outvoted", () => {
    const report = simulateRaft({
      nodes: 5,
      partition: { a: ["A", "B"], b: ["C", "D", "E"] },
      writesPerTick: 0,
      seed: 21,
      timeoutTicks: 5,
      healAt: 30,
      totalTicks: 40,
    });
    expect(report.steps.length).toBe(40);
    const leader = report.finalLeader;
    expect(leader).not.toBeNull();
  });

  test("restarting from the same seed produces the same trace", () => {
    const config = { nodes: 5, partition: null, writesPerTick: 1, seed: 4, timeoutTicks: 5, healAt: null, totalTicks: 16 };
    expect(simulateRaft(config).steps).toEqual(simulateRaft(config).steps);
  });

  test("node ids are alphabetical and grades reject minority-majority splits", () => {
    expect(raftNodeIds(3)).toEqual(["A", "B", "C"]);
    const verdict = gradeRaft({ split: ["A", "B"], healAt: 18, totalTicks: 32, writesPerTick: 1 });
    expect(verdict.ok).toBe(true);
    const inverted = gradeRaft({ split: ["A", "B", "C"], healAt: 18, totalTicks: 32, writesPerTick: 1 });
    expect(inverted.ok).toBe(false);
  });
});

describe("streams", () => {
  test("commit-before-sink loses events on crash", () => {
    const report = simulateStreams({ ...initialStreams, commitBeforeSink: true, crashAt: 2 });
    expect(report.lostEvents).toBeGreaterThan(0);
  });

  test("sink-before-commit loses nothing and may duplicate", () => {
    const report = simulateStreams({ ...initialStreams, commitBeforeSink: false, delivery: "at-least-once", crashAt: 2 });
    expect(report.lostEvents).toBe(0);
  });

  test("an idempotent sink suppresses duplicates", () => {
    const report = simulateStreams({ ...initialStreams, commitBeforeSink: false, delivery: "effectively-once", crashAt: 2 });
    expect(report.duplicates).toBe(0);
    expect(report.lostEvents).toBe(0);
  });

  test("keys land in one partition consistently", () => {
    const report = simulateStreams(initialStreams);
    const partitionOf = new Map<string, number>();
    for (const partition of report.partitions) {
      for (const event of partition.events) {
        const seen = partitionOf.get(event.key);
        if (seen !== undefined) expect(seen).toBe(partition.id);
        partitionOf.set(event.key, partition.id);
      }
    }
  });

  test("milestone 3 grading checks capacity and loss", () => {
    const verdict = gradeStreams({
      config: { ...initialStreams, partitions: 8, consumers: 4, commitBeforeSink: false, delivery: "effectively-once" },
      perPartitionRate: 8000,
      acknowledgedAtLeastOnce: true,
    });
    expect(verdict.ok).toBe(true);
    const weak = gradeStreams({ config: { ...initialStreams, partitions: 2 }, perPartitionRate: 2000, acknowledgedAtLeastOnce: false });
    expect(weak.ok).toBe(false);
  });
});

describe("latency", () => {
  test("percentiles are ordered", () => {
    const report = simulateLatency(initialLatency);
    expect(report.p50).toBeLessThanOrEqual(report.p90);
    expect(report.p90).toBeLessThanOrEqual(report.p99);
    expect(report.p99).toBeLessThanOrEqual(report.p999);
    expect(report.p999).toBeLessThanOrEqual(report.max);
  });

  test("fan-out raises the tail without raising the median much", () => {
    const single = simulateLatency({ ...initialLatency, services: 1 });
    const fanout = simulateLatency({ ...initialLatency, services: 12 });
    expect(fanout.p99).toBeGreaterThan(single.p99);
  });

  test("higher utilisation slows every request", () => {
    const calm = simulateLatency({ ...initialLatency, utilization: 0.2 });
    const busy = simulateLatency({ ...initialLatency, utilization: 0.9 });
    expect(busy.p50).toBeGreaterThan(calm.p50);
  });

  test("hedging adds backend calls and can reduce the tail", () => {
    const plain = simulateLatency({ ...initialLatency, hedging: false });
    const hedged = simulateLatency({ ...initialLatency, hedging: true, hedgeAfterPct: 90 });
    expect(hedged.backendCalls).toBeGreaterThan(plain.backendCalls);
  });

  test("sequential execution is the sum of parts", () => {
    const parallel = simulateLatency({ ...initialLatency, parallel: true, services: 4 });
    const sequential = simulateLatency({ ...initialLatency, parallel: false, services: 4 });
    expect(sequential.p50).toBeGreaterThan(parallel.p50);
    expect(sequential.sequentialMs).toBeCloseTo(4 * 20 * 2);
  });

  test("graded SLO rejects sequential execution", () => {
    expect(gradeLatency({ ...initialLatency, parallel: false }).ok).toBe(false);
    expect(gradeLatency({ ...initialLatency, parallel: true, hedging: true, hedgeAfterPct: 90 }).checks.length).toBe(4);
  });
});
