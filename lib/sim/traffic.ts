/**
 * Traffic & Load Balancing — steady-state and time-series capacity model.
 *
 * ASSUMPTIONS (deliberately stated; this is a teaching model, not a benchmark):
 * 1. Time is discretised into 1-second ticks. Arrivals are spread uniformly
 *    across ticks (fractional requests are allowed — we model rates, not sockets).
 * 2. A server serves at most `capacityRps` per tick. Work that exceeds capacity
 *    is queued up to `queueLimit` ticks of backlog; anything beyond is dropped.
 * 3. With a load balancer, traffic splits evenly across healthy servers
 *    (round-robin approximation). Real LBs use least-connections, hash, or
 *    random-two-choices; those differ under skew, which the lesson discusses.
 * 4. Without a load balancer all traffic is pinned to the first server — this is
 *    how the simulator demonstrates a single point of failure.
 * 5. Failures are permanent for the run and take effect at the start of a tick.
 * 6. No retries, no connection setup, no tail latency, no GC pauses. Those are
 *    modelled by the latency simulator instead.
 */

import { clamp } from "./random";

export type ArrivalPattern =
  | { kind: "constant"; rps: number }
  | { kind: "spike"; baseRps: number; peakRps: number; startSec: number; endSec: number };

export interface TrafficServer {
  id: string;
  capacityRps: number;
}

export interface TrafficConfig {
  durationSec: number;
  arrivals: ArrivalPattern;
  servers: TrafficServer[];
  loadBalancer: boolean;
  /** Backlog a server may hold, expressed in seconds of its own capacity. */
  queueSeconds: number;
  failures: { atSec: number; serverId: string }[];
}

export interface ServerTick {
  second: number;
  serverId: string;
  healthy: boolean;
  arrived: number;
  served: number;
  dropped: number;
  queue: number;
  utilization: number;
}

export interface ServerTotals {
  served: number;
  dropped: number;
  avgUtilization: number;
  peakQueue: number;
}

export interface TrafficResult {
  ticks: ServerTick[];
  totals: { arrived: number; served: number; dropped: number };
  perServer: Record<string, ServerTotals>;
  /** Load carried by the largest healthy server relative to capacity, per second. */
  peakUtilization: number;
  /** Seconds in which at least one request was dropped. */
  overloadedSeconds: number;
}

export const initialTraffic: TrafficConfig = {
  durationSec: 40,
  arrivals: { kind: "constant", rps: 600 },
  servers: [
    { id: "s1", capacityRps: 400 },
    { id: "s2", capacityRps: 400 },
    { id: "s3", capacityRps: 400 },
  ],
  loadBalancer: true,
  queueSeconds: 0,
  failures: [],
};

const arrivalsAt = (pattern: ArrivalPattern, second: number): number => {
  if (pattern.kind === "constant") return pattern.rps;
  return second >= pattern.startSec && second < pattern.endSec ? pattern.peakRps : pattern.baseRps;
};

export function validateTraffic(config: TrafficConfig): string | null {
  if (!Number.isFinite(config.durationSec) || config.durationSec < 1 || config.durationSec > 600) {
    return "Duration must be between 1 and 600 seconds.";
  }
  if (config.servers.length === 0) return "At least one server is required.";
  if (config.servers.length > 12) return "This model supports at most 12 servers.";
  for (const server of config.servers) {
    if (!Number.isFinite(server.capacityRps) || server.capacityRps < 1) {
      return `Server ${server.id} must have a positive capacity.`;
    }
  }
  const peak = config.arrivals.kind === "constant"
    ? config.arrivals.rps
    : Math.max(config.arrivals.peakRps, config.arrivals.baseRps);
  if (!Number.isFinite(peak) || peak < 0) return "Arrival rate must be a non-negative number.";
  if (!Number.isFinite(config.queueSeconds) || config.queueSeconds < 0 || config.queueSeconds > 30) {
    return "Queue depth must be between 0 and 30 seconds of capacity.";
  }
  return null;
}

export function simulateTraffic(config: TrafficConfig): TrafficResult {
  const invalid = validateTraffic(config);
  if (invalid) throw new RangeError(invalid);

  const healthy = new Map(config.servers.map((s) => [s.id, true]));
  const queues = new Map(config.servers.map((s) => [s.id, 0]));
  const acc = new Map(
    config.servers.map((s) => [s.id, { served: 0, dropped: 0, utilSum: 0, peakQueue: 0 }]),
  );
  const ticks: ServerTick[] = [];
  let arrivedTotal = 0;
  let servedTotal = 0;
  let droppedTotal = 0;
  let peakUtilization = 0;
  let overloadedSeconds = 0;

  for (let second = 0; second < config.durationSec; second++) {
    for (const failure of config.failures) {
      if (failure.atSec === second) healthy.set(failure.serverId, false);
    }

    const arrived = arrivalsAt(config.arrivals, second);
    arrivedTotal += arrived;

    const alive = config.servers.filter((s) => healthy.get(s.id));
    const targets = config.loadBalancer ? alive : alive.slice(0, 1);
    const share = targets.length > 0 ? arrived / targets.length : 0;
    let droppedThisSecond = 0;

    for (const server of config.servers) {
      const online = healthy.get(server.id) ?? false;
      const receives = targets.some((s) => s.id === server.id);
      const inflow = receives ? share : 0;

      let queue = (queues.get(server.id) ?? 0) + inflow;
      const served = Math.min(server.capacityRps, queue);
      queue -= served;
      const limit = server.capacityRps * config.queueSeconds;
      const dropped = Math.max(0, queue - limit);
      queue = Math.min(queue, limit);
      queues.set(server.id, queue);

      const utilization = served / server.capacityRps;
      const serverAcc = acc.get(server.id);
      if (serverAcc) {
        serverAcc.served += served;
        serverAcc.dropped += dropped;
        serverAcc.utilSum += utilization;
        serverAcc.peakQueue = Math.max(serverAcc.peakQueue, queue);
      }
      servedTotal += served;
      droppedTotal += dropped;
      droppedThisSecond += dropped;
      if (online) peakUtilization = Math.max(peakUtilization, utilization);

      ticks.push({
        second,
        serverId: server.id,
        healthy: online,
        arrived: inflow,
        served,
        dropped,
        queue,
        utilization: clamp(utilization, 0, 1),
      });
    }

    if (droppedThisSecond > 0.0001) overloadedSeconds++;
  }

  const perServer: Record<string, ServerTotals> = {};
  for (const server of config.servers) {
    const serverAcc = acc.get(server.id);
    if (!serverAcc) continue;
    perServer[server.id] = {
      served: serverAcc.served,
      dropped: serverAcc.dropped,
      avgUtilization: serverAcc.utilSum / config.durationSec,
      peakQueue: serverAcc.peakQueue,
    };
  }

  return {
    ticks,
    totals: { arrived: arrivedTotal, served: servedTotal, dropped: droppedTotal },
    perServer,
    peakUtilization,
    overloadedSeconds,
  };
}

/** Aggregate per-second totals for charting (all servers combined). */
export function trafficTimeline(result: TrafficResult) {
  const bySecond = new Map<number, { second: number; arrived: number; served: number; dropped: number }>();
  for (const tick of result.ticks) {
    const entry = bySecond.get(tick.second) ?? { second: tick.second, arrived: 0, served: 0, dropped: 0 };
    entry.arrived += tick.arrived;
    entry.served += tick.served;
    entry.dropped += tick.dropped;
    bySecond.set(tick.second, entry);
  }
  return [...bySecond.values()].sort((a, b) => a.second - b.second);
}

/** Total capacity currently online. */
export function healthyCapacity(config: TrafficConfig, offline: readonly string[]): number {
  return config.servers
    .filter((s) => !offline.includes(s.id))
    .reduce((sum, s) => sum + s.capacityRps, 0);
}

export interface FleetVerdict {
  ok: boolean;
  worstDrop: number;
  worstCapacity: number;
  message: string;
}

/**
 * Graded scenario: at 900 req/s, the fleet must serve every request while any
 * single server is offline, and may not exceed 4 servers at 400 req/s each.
 * The grader replaces arrivals and failures, so passing requires real headroom
 * rather than a favourable slider position.
 */
export function gradeFleet(config: TrafficConfig): FleetVerdict {
  const demand = 900;
  const perNodeMax = 400;
  const nodeLimit = 4;
  const nodeCount = config.servers.length;
  if (nodeCount < 3) {
    return { ok: false, worstDrop: Infinity, worstCapacity: 0, message: `Three nodes at 400 req/s only reach 800 req/s after a loss. Use at least 3 nodes (this fleet has ${nodeCount}).` };
  }
  if (nodeCount > nodeLimit) {
    return { ok: false, worstDrop: Infinity, worstCapacity: 0, message: `Use at most ${nodeLimit} servers; this fleet has ${nodeCount}.` };
  }
  if (config.servers.some((s) => s.capacityRps > perNodeMax)) {
    return { ok: false, worstDrop: Infinity, worstCapacity: 0, message: `No server may exceed ${perNodeMax} req/s; that would hide the horizontal-scaling exercise.` };
  }
  if (config.servers.some((s) => s.capacityRps < 1)) {
    return { ok: false, worstDrop: Infinity, worstCapacity: 0, message: "Every server needs a positive capacity." };
  }
  if (!config.loadBalancer) {
    return { ok: false, worstDrop: demand, worstCapacity: 0, message: "Without a load balancer the fleet cannot use more than one server." };
  }
  // Queueing must stay off: a backlog only defers the drop past the window.
  if (config.queueSeconds > 0) {
    return { ok: false, worstDrop: Infinity, worstCapacity: 0, message: "Set queue depth to 0. A backlog in front of a saturated fleet is not headroom." };
  }

  let worstDrop = 0;
  let worstCapacity = Infinity;
  const base: TrafficConfig = {
    ...config,
    durationSec: 10,
    arrivals: { kind: "constant", rps: demand },
    queueSeconds: 0,
    failures: [],
  };
  for (let i = 0; i < nodeCount; i++) {
    const failedId = config.servers[i]?.id;
    if (!failedId) continue;
    const result = simulateTraffic({ ...base, failures: [{ atSec: 0, serverId: failedId }] });
    worstDrop = Math.max(worstDrop, result.totals.dropped);
    worstCapacity = Math.min(worstCapacity, healthyCapacity(config, [failedId]));
  }
  const ok = worstDrop < 0.001 && worstCapacity >= demand;
  return {
    ok,
    worstDrop,
    worstCapacity,
    message: ok
      ? `Survives every single-node loss: ${worstCapacity} req/s online at the worst moment, zero drops at ${demand} req/s.`
      : `At ${demand} req/s the worst single-node outage leaves ${worstCapacity} req/s online and drops ${Math.round(worstDrop)} req/s.`,
  };
}
