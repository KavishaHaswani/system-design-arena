/**
 * Latency — percentile fan-out, queueing, and request hedging.
 *
 * ASSUMPTIONS:
 * 1. Each backend service draws latency from a deterministic log-normal-ish
 *    distribution built from a seeded PRNG. The shape is calibrated to have a
 *    long right tail, which is what makes p99/p99.9 interesting.
 * 2. Fan-out is homogeneous: N identical shards are queried, and the user
 *    response is the SLOWEST of them (the "tail at scale" effect).
 * 3. Hedging fires a duplicate request when the first has not returned after
 *    `hedgeAfterPct` of the deadline. The user sees the MINIMUM of the two.
 *    Backend work therefore rises, which is the cost the learner must see.
 * 4. Utilisation is modelled with a simple M/M/1-style inflation factor
 *    1/(1-ρ) applied to service time; it is an illustration of queueing, not a
 *    queueing-theory result.
 * 5. Percentiles use nearest-rank over the actual sample. Same samples every run.
 */

import { mean, percentile, prng } from "./random";

export interface LatencyConfig {
  services: number;
  baseMs: number;
  tailFactor: number;
  utilization: number;
  hedging: boolean;
  hedgeAfterPct: number;
  samples: number;
  parallel: boolean;
}

export const initialLatency: LatencyConfig = {
  services: 4,
  baseMs: 20,
  tailFactor: 4,
  utilization: 0.5,
  hedging: false,
  hedgeAfterPct: 95,
  samples: 2000,
  parallel: true,
};

export interface LatencyReport {
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  p999: number;
  mean: number;
  max: number;
  /** Ratio of p99 to p50 — how much worse a slow request is than a typical one. */
  tailRatio: number;
  hedgeRate: number;
  backendCalls: number;
  sequentialMs: number;
  notes: string[];
}

export function validateLatency(config: LatencyConfig): string | null {
  if (!Number.isInteger(config.services) || config.services < 1 || config.services > 24) {
    return "Use 1–24 services.";
  }
  if (config.baseMs < 1 || config.baseMs > 500) return "Base latency must be 1–500 ms.";
  if (config.tailFactor < 1 || config.tailFactor > 12) return "Tail factor must be 1–12.";
  if (config.utilization < 0.05 || config.utilization > 0.98) return "Utilisation must be between 0.05 and 0.98.";
  if (config.samples < 200 || config.samples > 20000) return "Use 200–20,000 samples.";
  if (config.hedgeAfterPct < 50 || config.hedgeAfterPct > 99) return "Hedge threshold must be 50–99%.";
  return null;
}

/** Sample one service latency. Deterministic for a given (i, service) pair. */
function drawLatency(random: () => number, config: LatencyConfig): number {
  const queueFactor = 1 / (1 - config.utilization);
  const u = Math.max(1e-9, random());
  // Exponential spine for the body, plus a rare multiplicative tail event.
  const body = -Math.log(u);
  const spike = random() < 0.012 ? config.tailFactor * (0.6 + random()) : 1;
  return config.baseMs * queueFactor * (0.55 + 0.65 * body) * spike;
}

/**
 * The latency at which a hedged duplicate is fired: the `hedgeAfterPct`-th
 * percentile of a single backend call. Above this, waiting is more expensive than
 * duplicating the work.
 */
export function hedgeThresholdMs(config: LatencyConfig): number {
  const random = prng(9001);
  const sample: number[] = [];
  for (let i = 0; i < 3000; i++) sample.push(drawLatency(random, config));
  return percentile(sample, config.hedgeAfterPct / 100);
}

export function simulateLatency(config: LatencyConfig): LatencyReport {
  const invalid = validateLatency(config);
  if (invalid) throw new RangeError(invalid);

  const random = prng(config.samples * 31 + config.services * 17 + Math.round(config.baseMs));
  const userLatencies: number[] = [];
  let hedged = 0;
  let backendCalls = 0;

  for (let i = 0; i < config.samples; i++) {
    const serviceLatencies: number[] = [];
    for (let s = 0; s < config.services; s++) {
      serviceLatencies.push(drawLatency(random, config));
      backendCalls++;
    }

    if (config.parallel) {
      // Slowest of N shards, then optional hedge: if the slowest call is taking
      // longer than the hedge threshold, fire a duplicate and take the winner.
      // The threshold is expressed against a single-call latency distribution,
      // because that is the deadline a real client would use.
      let worst = Math.max(...serviceLatencies);
      if (config.hedging && worst > hedgeThresholdMs(config)) {
        hedged++;
        backendCalls++;
        worst = Math.min(worst, drawLatency(random, config));
      }
      userLatencies.push(worst);
    } else {
      const total = serviceLatencies.reduce((sum, v) => sum + v, 0);
      userLatencies.push(total);
    }
  }

  const sequentialMs = config.services * config.baseMs * (1 / (1 - config.utilization));

  return {
    p50: percentile(userLatencies, 0.5),
    p90: percentile(userLatencies, 0.9),
    p95: percentile(userLatencies, 0.95),
    p99: percentile(userLatencies, 0.99),
    p999: percentile(userLatencies, 0.999),
    mean: mean(userLatencies),
    max: Math.max(...userLatencies),
    tailRatio: percentile(userLatencies, 0.5) === 0 ? 0 : percentile(userLatencies, 0.99) / percentile(userLatencies, 0.5),
    hedgeRate: hedged / config.samples,
    backendCalls,
    sequentialMs,
    notes: [
      config.parallel
        ? `Fan-out of ${config.services}: each user request waits for the slowest of ${config.services} shards. This is why tail latency grows with fan-out even when every shard is healthy.`
        : `Sequential fan-out of ${config.services}: latencies add, so p50 alone is ${config.services}× a single call.`,
      config.hedging
        ? `Hedging fired on ${(100 * hedged / config.samples).toFixed(1)}% of requests and raised backend calls ${(100 * (backendCalls / (config.services * config.samples) - 1)).toFixed(1)}%. Tail improved; load did not.`
        : "Hedging is off: the p99 is whatever the unluckiest shard happened to do.",
      `Utilisation ${(config.utilization * 100).toFixed(0)}% inflates every service time by ~${(1 / (1 - config.utilization)).toFixed(1)}× before fan-out.`,
    ],
  };
}

export function timeline(config: LatencyConfig): { ms: number; density: number }[] {
  const report = simulateLatency({ ...config, samples: Math.min(config.samples, 6000) });
  const buckets = 26;
  const ceiling = report.max || 1;
  const counts = new Array<number>(buckets).fill(0);
  // Recompute a cheap histogram from percentiles is misleading; sample again.
  const random = prng(config.samples * 31 + config.services * 17 + Math.round(config.baseMs));
  for (let i = 0; i < 700; i++) {
    const serviceLatencies: number[] = [];
    for (let s = 0; s < config.services; s++) serviceLatencies.push(drawLatency(random, config));
    const value = config.parallel ? Math.max(...serviceLatencies) : serviceLatencies.reduce((a, b) => a + b, 0);
    const index = Math.min(buckets - 1, Math.floor((value / ceiling) * buckets));
    counts[index] = (counts[index] ?? 0) + 1;
  }
  return counts.map((count, index) => ({ ms: Math.round(((index + 0.5) / buckets) * ceiling), density: count }));
}

export interface LatencyVerdict {
  ok: boolean;
  checks: { label: string; ok: boolean; detail: string }[];
  message: string;
}

/**
 * Graded scenario: keep p99 under 250 ms at 4-way fan-out while 1% of requests
 * are slow. Sequential execution cannot pass. Hedging can, at a stated cost.
 */
export function gradeLatency(config: LatencyConfig): LatencyVerdict {
  const report = simulateLatency({ ...config, services: 4, samples: 4000 });
  const checks = [
    {
      label: "Four services are fanned out",
      ok: config.services === 4,
      detail: `${config.services} services configured.`,
    },
    {
      label: "p99 stays under 250 ms",
      ok: report.p99 <= 250,
      detail: `p99 ${report.p99.toFixed(1)} ms (p50 ${report.p50.toFixed(1)} ms).`,
    },
    {
      label: "Execution is parallel, not sequential",
      ok: config.parallel,
      detail: config.parallel ? "Parallel fan-out." : "Sequential calls add latency.",
    },
    {
      label: "If hedging is on, the added backend load is acknowledged",
      ok: !config.hedging || report.hedgeRate < 0.25,
      detail: config.hedging ? `hedged ${(report.hedgeRate * 100).toFixed(1)}% of requests.` : "hedging off.",
    },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    message: checks.every((c) => c.ok)
      ? `SLO met: p99 ${report.p99.toFixed(0)} ms at 4-way fan-out.`
      : "Not yet — p99 is dominated by the slowest shard.",
  };
}
