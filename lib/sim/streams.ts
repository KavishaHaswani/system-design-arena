/**
 * Event Streaming — partitioned log, consumer group, offsets, rebalancing,
 * at-least-once vs effectively-once processing, and replay.
 * Backs Milestone 3's checkpoint arithmetic.
 *
 * ASSUMPTIONS:
 * 1. A topic has P partitions; a key maps to a partition by stable hash, so
 *    per-key ordering holds within a partition (this is Kafka's actual guarantee).
 * 2. Consumers in a group own disjoint partitions. When the group size changes,
 *    partitions are reassigned (simplified range assignor, no cooperative rebalance).
 * 3. Processing is modelled at batch granularity. A crash between "processed" and
 *    "offset committed" causes reprocessing — that is at-least-once, and it is the
 *    behaviour the learner is asked to reason about.
 * 4. Idempotency is a switch: when on, a duplicate event id is dropped at the sink,
 *    simulating an idempotent write / dedupe table. Off, duplicates count twice.
 * 5. Replication factor and broker failures are not modelled here; durability is
 *    assumed for acknowledged appends. That boundary is stated in the copy.
 */

import { fnv1a } from "./random";

export type Delivery = "at-least-once" | "effectively-once";

export interface StreamConfig {
  partitions: number;
  /** Working consumers. Must not exceed the partition count to avoid idle members. */
  consumers: number;
  /** Consumers that die part-way through the run (simultaneous crash). */
  faultyConsumers: number;
  eventsPerPartition: number;
  /** Tick at which the faulty consumers die, or null for a healthy run. */
  crashAt: number | null;
  delivery: Delivery;
  /** Persist the offset BEFORE the sink write — the ordering that loses data. */
  commitBeforeSink: boolean;
}

export const initialStreams: StreamConfig = {
  partitions: 4,
  consumers: 2,
  faultyConsumers: 1,
  eventsPerPartition: 25,
  crashAt: 3,
  delivery: "at-least-once",
  commitBeforeSink: false,
};

export interface StreamEvent {
  id: string;
  key: string;
  partition: number;
  offset: number;
}

export interface PartitionState {
  id: number;
  owner: string | null;
  endOffset: number;
  committedOffset: number;
  /** Offset whose sink write was durably completed. */
  sunkOffset: number;
  events: StreamEvent[];
}

export interface StreamTick {
  tick: number;
  log: string[];
  partitions: PartitionState[];
  sinkCount: number;
  duplicates: number;
  lag: number;
  /** Accepted by the log but never written to the sink by the end of the run. */
  unsunk: number;
}

export interface StreamReport {
  partitions: PartitionState[];
  ticks: StreamTick[];
  totalEvents: number;
  sunkEvents: number;
  distinctSunk: number;
  duplicates: number;
  lostEvents: number;
  maxLag: number;
  notes: string[];
}

export function validateStreams(config: StreamConfig): string | null {
  if (!Number.isInteger(config.partitions) || config.partitions < 1 || config.partitions > 12) {
    return "Use 1–12 partitions.";
  }
  if (!Number.isInteger(config.consumers) || config.consumers < 1 || config.consumers > 8) {
    return "Use 1–8 consumers.";
  }
  if (config.consumers > config.partitions) {
    return "More consumers than partitions leaves members idle — this lab caps consumers at the partition count.";
  }
  if (!Number.isInteger(config.faultyConsumers) || config.faultyConsumers < 0 || config.faultyConsumers > config.consumers) {
    return "Faulty consumers must be between 0 and the consumer count.";
  }
  if (!Number.isInteger(config.eventsPerPartition) || config.eventsPerPartition < 1 || config.eventsPerPartition > 200) {
    return "Use 1–200 events per partition.";
  }
  return null;
}

export function buildTopic(config: StreamConfig): PartitionState[] {
  const total = config.partitions * config.eventsPerPartition;
  const keys = ["user-1", "user-2", "user-3", "user-4", "user-5", "user-6", "user-7", "user-8"];
  const partitions: PartitionState[] = Array.from({ length: config.partitions }, (_, id) => ({
    id,
    owner: null,
    endOffset: config.eventsPerPartition,
    committedOffset: 0,
    sunkOffset: 0,
    events: [],
  }));
  for (let i = 0; i < total; i++) {
    const key = keys[i % keys.length] ?? "user-1";
    // A stable key→partition map guarantees per-key ordering, which is Kafka's
    // real guarantee. Note this means one hot key pins one partition.
    const partitionIndex = fnv1a(key) % config.partitions;
    const partition = partitions[partitionIndex];
    if (!partition) continue;
    partition.events.push({ id: `e${i}`, key, partition: partitionIndex, offset: partition.events.length });
  }
  return partitions;
}

/** Simplified range assignor: partition p belongs to consumer p % N. */
export function assignPartitions(partitions: number, consumers: number): number[][] {
  const groups: number[][] = Array.from({ length: consumers }, () => []);
  for (let p = 0; p < partitions; p++) groups[p % consumers]?.push(p);
  return groups;
}

export function simulateStreams(config: StreamConfig): StreamReport {
  const invalid = validateStreams(config);
  if (invalid) throw new RangeError(invalid);

  const partitions = buildTopic(config);
  const sink = new Set<string>();
  let duplicates = 0;
  let sunkEvents = 0;
  let activeConsumers = config.consumers;
  const batch = Math.max(1, Math.ceil(config.eventsPerPartition / 4));
  const totalTicks = 10;
  const ticks: StreamTick[] = [];

  const assign = (log: string[]) => {
    // Drop partitions owned by consumers that have died, then re-spread.
    const groups = assignPartitions(config.partitions, activeConsumers);
    for (const partition of partitions) partition.owner = null;
    groups.forEach((owned, index) => {
      for (const p of owned) {
        const partition = partitions[p];
        if (partition) partition.owner = `c${index + 1}`;
      }
    });
    log.push(`REBALANCE → ${activeConsumers} consumer${activeConsumers === 1 ? "" : "s"}; ${config.partitions} partitions reassigned`);
  };

  const initialLog: string[] = [];
  assign(initialLog);
  initialLog.length = 0;

  for (let tick = 0; tick < totalTicks; tick++) {
    const log: string[] = [];

    // Fatal fault: one round of crashes, then no further rebalancing. A real
    // deployment would restart them; this lab shows the *gap*, not the recovery.
    if (config.crashAt !== null && tick === config.crashAt && config.faultyConsumers > 0) {
      const survivors = Math.max(0, config.consumers - config.faultyConsumers);
      log.push(`CRASH ${config.faultyConsumers} consumer${config.faultyConsumers === 1 ? "" : "s"} at tick ${tick}, mid-batch`);

      // The batch that was in flight when the process died.
      for (const partition of partitions) {
        if (!partition.owner) continue;
        const inFlight = Math.min(batch, partition.events.length - partition.committedOffset);
        if (inFlight <= 0) continue;
        if (config.commitBeforeSink) {
          // Offsets were persisted first: the log believes this work is finished,
          // so nothing will ever replay it. This is silent loss.
          partition.committedOffset += inFlight;
          log.push(`LOST p${partition.id}: ${inFlight} offset${inFlight === 1 ? "" : "s"} committed, sink write never happened`);
        } else if (partition.committedOffset >= batch) {
          // The offset commit was in flight: the batch is reprocessed on restart.
          partition.committedOffset -= inFlight;
          log.push(`REPLAY p${partition.id} from offset ${partition.committedOffset}`);
        }
      }

      activeConsumers = survivors;
      if (survivors > 0) {
        assign(log);
      } else {
        for (const partition of partitions) partition.owner = null;
        log.push("NO SURVIVING CONSUMERS — every partition is unowned, ingestion stalls");
      }
    }

    for (const partition of partitions) {
      if (!partition.owner) continue;
      const pending = partition.events.length - partition.committedOffset;
      const take = Math.min(batch, pending);
      if (take <= 0) continue;
      const slice = partition.events.slice(partition.committedOffset, partition.committedOffset + take);

      if (config.commitBeforeSink) {
        // Offset first: a crash in the window between these two lines loses work
        // permanently, because nothing will ever replay it.
        partition.committedOffset += take;
      }

      for (const event of slice) {
        if (sink.has(event.id)) {
          if (config.delivery === "effectively-once") {
            log.push(`SKIP ${event.id} (p${partition.id}) suppressed by idempotent sink`);
          } else {
            duplicates++;
            log.push(`DUP  ${event.id} (p${partition.id}) reprocessed after replay`);
          }
        }
        sink.add(event.id);
        sunkEvents++;
      }
      if (!config.commitBeforeSink) partition.committedOffset += take;
      partition.sunkOffset = Math.min(partition.committedOffset, partition.events.length);
    }

    const unsunk = partitions.reduce((sum, p) => sum + (p.events.length - p.sunkOffset), 0);
    const lag = partitions.reduce((sum, p) => sum + (p.events.length - p.committedOffset), 0);
    ticks.push({
      tick,
      log,
      partitions: partitions.map((p) => ({ ...p, events: [...p.events] })),
      sinkCount: sunkEvents,
      duplicates,
      lag,
      unsunk,
    });
  }

  const totalEvents = partitions.reduce((sum, p) => sum + p.events.length, 0);
  const notes: string[] = [];
  notes.push(
    config.commitBeforeSink
      ? "Committing the offset before the sink write turns a crash into silent data loss: the log thinks the work is done."
      : "Writing the sink before committing the offset makes a crash replay work — at-least-once by construction, with duplicates as the cost.",
  );
  notes.push(
    config.delivery === "effectively-once"
      ? "An idempotent sink keyed on event id absorbs replays, so a SUM aggregate stays correct."
      : `${duplicates} duplicate deliveries reached the sink. A naive SUM would double-count every one.`,
  );
  notes.push(
    `${config.partitions} partitions across ${config.consumers} consumer${config.consumers === 1 ? "" : "s"}: a consumer group cannot usefully exceed the partition count, and one key cannot exceed one partition.`,
  );

  return {
    partitions,
    ticks,
    totalEvents,
    sunkEvents,
    distinctSunk: sink.size,
    duplicates,
    lostEvents: totalEvents - sink.size,
    maxLag: Math.max(...ticks.map((t) => t.lag)),
    notes,
  };
}

export interface StreamVerdict {
  ok: boolean;
  checks: { label: string; ok: boolean; detail: string }[];
  message: string;
}

/**
 * Milestone 3 arithmetic plus the failure boundary.
 * Scenario: 50,000 clicks/s, sub-second dashboards, no loss of acknowledged clicks.
 * The learner configures partitions/consumers and must show:
 *   - throughput headroom over 50k/s at their stated per-partition rate,
 *   - a crash with zero lost events,
 *   - duplicate suppression OR an explicitly acknowledged at-least-once design.
 */
export function gradeStreams(input: {
  config: StreamConfig;
  perPartitionRate: number;
  acknowledgedAtLeastOnce: boolean;
}): StreamVerdict {
  const report = simulateStreams(input.config);
  const headroom = input.config.partitions * input.perPartitionRate;
  const checks = [
    {
      label: "Partition throughput exceeds 50,000 events/s",
      ok: headroom >= 50000,
      detail: `${input.config.partitions} × ${input.perPartitionRate.toLocaleString()} = ${headroom.toLocaleString()} events/s.`,
    },
    {
      label: "Nothing accepted by the log is missing from the sink",
      ok: report.lostEvents === 0,
      detail: `${report.lostEvents} event${report.lostEvents === 1 ? "" : "s"} of ${report.totalEvents} never reached the sink (offset committed before the write, or partitions left unowned).`,
    },
    {
      label: "Duplicates are suppressed, or at-least-once is stated explicitly",
      ok: report.duplicates === 0 || input.acknowledgedAtLeastOnce,
      detail: `${report.duplicates} duplicates observed; delivery mode is ${input.config.delivery}.`,
    },
    {
      label: "Commit-before-sink is disabled (the ordering that causes silent loss)",
      ok: !input.config.commitBeforeSink,
      detail: input.config.commitBeforeSink ? "Offset committed before the sink write." : "Sink write precedes the offset commit.",
    },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    message: checks.every((c) => c.ok)
      ? `Pipeline verified: ${headroom.toLocaleString()} events/s headroom, ${report.distinctSunk}/${report.totalEvents} distinct events sunk, no silent loss.`
      : "Not yet — a crash, an unowned partition, or a capacity shortfall breaks the contract.",
  };
}
