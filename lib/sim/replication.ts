/**
 * Replication — single-leader log replication with configurable lag, quorum
 * acknowledgement, and leader failure.
 *
 * ASSUMPTIONS:
 * 1. Discrete ticks. The leader accepts at most one write per tick.
 * 2. Replication lag is a fixed `lagTicks` delay: a follower applies write #w at
 *    tick (acceptedTick(w) + lagTicks). In production lag is bursty and
 *    long-tailed, which is why it must be an SLO rather than a constant.
 * 3. `async` acknowledges a write when the leader appends it. `sync` acknowledges
 *    only once a majority of nodes has applied it, so acknowledgement latency
 *    includes the lag.
 * 4. Reads can be routed to any replica. A read at tick t sees exactly the writes
 *    that replica has applied by then — that is how a stale read is produced.
 * 5. Leader failure is permanent for the run. The surviving replica with the
 *    longest log is promoted; acknowledged writes that it does not hold are lost.
 * 6. No partitions, no split brain, no clock skew. Those hazards live in the Raft
 *    simulator, which models terms and elections properly.
 */

export type AckMode = "async" | "sync";

export interface ReplicationConfig {
  followers: number;
  lagTicks: number;
  ackMode: AckMode;
  writes: number;
  /** Tick at which the leader dies, or null for a healthy run. */
  killLeaderAt: number | null;
  /** Tick at which we perform a read. */
  probeReadAt: number | null;
  /**
   * Where the read goes. "leader" is always fresh but puts read load on the
   * leader; "any" spreads load and can be stale while replicas lag.
   */
  readFrom: "leader" | "any";
}

export const initialReplication: ReplicationConfig = {
  followers: 2,
  lagTicks: 3,
  ackMode: "async",
  writes: 12,
  killLeaderAt: null,
  probeReadAt: 8,
  readFrom: "any",
};

export interface ReplicaState {
  id: string;
  role: "leader" | "follower";
  applied: number;
  alive: boolean;
}

export interface ReplicationTick {
  tick: number;
  writeIndex: number | null;
  ackLatency: number | null;
  applied: Record<string, number>;
  readProbe?: { node: string; sees: number; truth: number; stale: boolean };
  note?: string;
}

export interface ReplicationReport {
  replicas: ReplicaState[];
  ticks: ReplicationTick[];
  ackedWrites: number;
  lostAckedWrites: number;
  ackedBeforeKill: number;
  maxLag: number;
  finalApplied: Record<string, number>;
  readProbe?: { node: string; sees: number; truth: number; stale: boolean };
  promoted: string | null;
  committedAfterPromotion: number;
  notes: string[];
}

export function validateReplication(config: ReplicationConfig): string | null {
  if (!Number.isInteger(config.followers) || config.followers < 1 || config.followers > 6) {
    return "Use 1–6 followers.";
  }
  if (!Number.isInteger(config.lagTicks) || config.lagTicks < 0 || config.lagTicks > 12) {
    return "Lag must be 0–12 ticks.";
  }
  if (!Number.isInteger(config.writes) || config.writes < 1 || config.writes > 60) {
    return "Write count must be 1–60.";
  }
  return null;
}

export function simulateReplication(config: ReplicationConfig): ReplicationReport {
  const invalid = validateReplication(config);
  if (invalid) throw new RangeError(invalid);

  const ids = ["leader", ...Array.from({ length: config.followers }, (_, i) => `f${i + 1}`)];
  const totalNodes = config.followers + 1;
  const majority = Math.floor(totalNodes / 2) + 1;
  const killAt = config.killLeaderAt;
  const lastWriteTick = killAt === null
    ? config.writes - 1
    : Math.min(config.writes - 1, killAt - 1);
  const totalTicks = Math.max(config.writes + config.lagTicks + 4, (config.probeReadAt ?? 0) + 2, (killAt ?? 0) + config.lagTicks + 4);

  /** Write #index (1-based) was accepted at this tick, or null if never accepted. */
  const acceptedTick = (index: number): number | null =>
    index >= 1 && index <= config.writes && index - 1 <= lastWriteTick ? index - 1 : null;

  /**
   * Tick at which a follower durable-applies write #index, or Infinity if it never
   * does. A follower can only receive an entry while the leader is alive, so once
   * the leader dies every entry not yet delivered is gone — that is the durability
   * hole asynchronous replication actually has.
   */
  const followerApplyTick = (index: number): number => {
    const accepted = acceptedTick(index);
    if (accepted === null) return Number.POSITIVE_INFINITY;
    const delivery = accepted + config.lagTicks;
    if (killAt !== null && delivery >= killAt) return Number.POSITIVE_INFINITY;
    return delivery;
  };

  /** How many writes a node has applied at a given tick. */
  const appliedAt = (nodeId: string, tick: number): number => {
    let count = 0;
    for (let w = 1; w <= config.writes; w++) {
      if (nodeId === "leader") {
        if ((acceptedTick(w) ?? Number.POSITIVE_INFINITY) <= tick) count++;
      } else if (followerApplyTick(w) <= tick) {
        count++;
      }
    }
    return count;
  };

  const ackedAt: number[] = []; // acked write indexes, in order
  const ackedIndex = new Map<number, number>(); // write index → ack tick
  const ticks: ReplicationTick[] = [];
  let maxLag = 0;
  let readProbe: ReplicationReport["readProbe"];
  let ackedBeforeKill = 0;

  for (let tick = 0; tick < totalTicks; tick++) {
    const applied: Record<string, number> = {};
    for (const id of ids) applied[id] = appliedAt(id, tick);

    // Acknowledgement. Async acks on append; sync acks once a majority holds the
    // entry, which happens `lagTicks` later — so acknowledgement latency is the
    // price of durability, and it is reported rather than hidden.
    const index = tick + 1;
    const writeIndex = acceptedTick(index) === tick ? index : null;
    const holdersOf = (w: number) =>
      ids.filter((id) =>
        id === "leader" ? (acceptedTick(w) ?? Number.POSITIVE_INFINITY) <= tick : followerApplyTick(w) <= tick,
      ).length;

    for (let w = 1; w <= config.writes; w++) {
      const accepted = acceptedTick(w);
      if (accepted === null || accepted > tick || ackedAt.includes(w)) continue;
      if (config.ackMode === "async" || holdersOf(w) >= majority) {
        ackedAt.push(w);
        ackedIndex.set(w, tick);
      }
    }

    if (killAt !== null && tick >= killAt) ackedBeforeKill = ackedAt.filter((w) => (acceptedTick(w) ?? 0) < killAt).length;

    let probe: ReplicationTick["readProbe"];
    if (config.probeReadAt === tick) {
      // The freshest writable view is what the leader holds at this tick.
      const truth = appliedAt("leader", tick);
      const candidates = config.readFrom === "leader" ? ["leader"] : ids.filter((id) => id !== "leader");
      // "any" is optimistic but honest: without a lag bound, the replica you read
      // from might be the slowest one. That is the worst case, and we show it.
      const slowest = candidates.reduce<string | null>((worst, id) => {
        if (!worst) return id;
        return (applied[id] ?? 0) < (applied[worst] ?? 0) ? id : worst;
      }, null);
      if (slowest) {
        const sees = applied[slowest] ?? 0;
        probe = { node: slowest, sees, truth, stale: sees < truth };
        readProbe = probe;
      }
    }

    for (const id of ids) {
      if (id === "leader") continue;
      maxLag = Math.max(maxLag, Math.max(0, (applied.leader ?? 0) - (applied[id] ?? 0)));
    }

    ticks.push({
      tick,
      writeIndex,
      ackLatency: [...ackedIndex.entries()]
        .filter(([, at]) => at === tick)
        .reduce<number | null>((max, [w, at]) => Math.max(max ?? 0, at - (acceptedTick(w) ?? at)), null),
      applied,
      readProbe: probe,
      note: killAt !== null && tick === killAt ? "leader killed — no further writes accepted" : undefined,
    });
  }

  const promoted = ids
    .filter((id) => id !== "leader")
    .reduce<string | null>((best, id) => {
      if (!best) return id;
      return (appliedAt(id, totalTicks - 1) ?? 0) > (appliedAt(best, totalTicks - 1) ?? 0) ? id : best;
    }, null);
  const committedAfterPromotion = promoted ? appliedAt(promoted, totalTicks - 1) : 0;

  const lostAckedWrites = ackedAt.filter(
    (w) => (acceptedTick(w) ?? 0) < (killAt ?? Infinity) && w > committedAfterPromotion,
  ).length;

  const replicas: ReplicaState[] = ids.map((id) => ({
    id,
    role: id === "leader" ? "leader" : "follower",
    applied: appliedAt(id, totalTicks - 1),
    alive: id === "leader" ? killAt === null : true,
  }));

  const notes: string[] = [];
  notes.push(
    config.ackMode === "async"
      ? `Async acknowledgement returns the instant the leader appends. With ${config.lagTicks} ticks of lag, a leader crash can retract an acknowledged write — the durability hole is real, not theoretical.`
      : `Sync acknowledgement waits for ${majority} of ${totalNodes} replicas, so every write pays about ${config.lagTicks} tick${config.lagTicks === 1 ? "" : "s"} of added write latency. That is the price of not losing acknowledged data.`,
  );
  if (config.readFrom === "leader") {
    notes.push("Reads are routed to the leader: always fresh, but every read consumes leader capacity, which is the bottleneck replication was meant to relieve.");
  }
  if (readProbe && readProbe.stale) {
    notes.push(`Read at tick ${config.probeReadAt} on ${readProbe.node} saw ${readProbe.sees} of ${readProbe.truth} writes — a stale read caused by ${config.lagTicks} ticks of lag.`);
  }
  if (killAt !== null) {
    notes.push(`${promoted ?? "no replica"} was promoted holding ${committedAfterPromotion} entries; ${lostAckedWrites} acknowledged write${lostAckedWrites === 1 ? "" : "s"} did not survive.`);
  }
  if (maxLag > 0) notes.push(`Peak replication lag: ${maxLag} ticks.`);

  return {
    replicas,
    ticks,
    ackedWrites: ackedAt.length,
    lostAckedWrites,
    ackedBeforeKill,
    maxLag,
    finalApplied: Object.fromEntries(ids.map((id) => [id, appliedAt(id, totalTicks - 1)])),
    readProbe,
    promoted,
    committedAfterPromotion,
    notes,
  };
}

export interface ReplicationVerdict {
  ok: boolean;
  checks: { label: string; ok: boolean; detail: string }[];
  message: string;
}

/**
 * Graded scenario: keep reads fresh AND survive leader failure without losing
 * acknowledged writes. Only sync acknowledgement + bounded lag satisfies both,
 * which is the trade-off the learner must be able to state.
 */
export function gradeReplication(config: ReplicationConfig): ReplicationVerdict {
  const healthy = simulateReplication({ ...config, killLeaderAt: null, probeReadAt: 6, writes: 16 });
  const failed = simulateReplication({ ...config, killLeaderAt: 10, probeReadAt: null, writes: 16 });
  const checks = [
    {
      label: "The graded read is fresh",
      ok: healthy.readProbe ? !healthy.readProbe.stale : false,
      detail: healthy.readProbe
        ? `read on ${healthy.readProbe.node} (${config.readFrom}) saw ${healthy.readProbe.sees}/${healthy.readProbe.truth} writes at tick 6.`
        : "no probe was produced.",
    },
    {
      label: "No write acknowledged before the crash is lost",
      ok: failed.lostAckedWrites === 0,
      detail: `${failed.ackedBeforeKill} writes acknowledged before tick 10; ${failed.lostAckedWrites} lost; ${failed.committedAfterPromotion} entries survived on ${failed.promoted}.`,
    },
    {
      label: "The cluster still acknowledges every write in the healthy run",
      ok: healthy.ackedWrites >= 16,
      detail: `${healthy.ackedWrites}/16 acknowledged with ${config.ackMode} acknowledgement and lag ${config.lagTicks}.`,
    },
    {
      label: "At least three replicas, so a majority exists after one loss",
      ok: config.followers >= 2,
      detail: `${config.followers + 1} replicas total, majority ${Math.floor((config.followers + 1) / 2) + 1}.`,
    },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    message: checks.every((c) => c.ok)
      ? "Durability and freshness both hold — and the write latency you paid for it is visible in the ack-latency trace."
      : "Not yet: with these settings, freshness, durability and write latency cannot all be satisfied.",
  };
}
