"use client";

import { useMemo, useState } from "react";
import {
  assignPartitions,
  gradeStreams,
  initialStreams,
  simulateStreams,
  validateStreams,
  type StreamConfig,
} from "@/lib/sim/streams";
import { Note, Segmented, Slider, Toggle, Verdict } from "./controls";

export function StreamsLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [config, setConfig] = useState<StreamConfig>(initialStreams);
  const [perPartitionRate, setPerPartitionRate] = useState(8000);
  const [acknowledged, setAcknowledged] = useState(true);
  const [playhead, setPlayhead] = useState<number | null>(null);

  const update = <K extends keyof StreamConfig>(key: K, value: StreamConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));

  const error = validateStreams(config);
  const report = useMemo(() => (error ? null : simulateStreams(config)), [config, error]);
  const tick = report ? (report.ticks[Math.min(playhead ?? report.ticks.length - 1, report.ticks.length - 1)] ?? null) : null;
  const verdict = useMemo(
    () => gradeStreams({ config, perPartitionRate, acknowledgedAtLeastOnce: acknowledged }),
    [config, perPartitionRate, acknowledged],
  );

  const assignments = assignPartitions(config.partitions, Math.max(1, config.consumers));
  const headroom = config.partitions * perPartitionRate;

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Partitions" value={config.partitions} min={1} max={16} onChange={(v) => update("partitions", v)} />
        <Slider
          label="Consumers in the group"
          value={config.consumers}
          min={1}
          max={16}
          onChange={(v) => update("consumers", v)}
          hint="One partition is owned by at most one consumer, so extra consumers sit idle."
        />
        <Slider label="Consumers that crash" value={config.faultyConsumers} min={0} max={4} onChange={(v) => update("faultyConsumers", v)} />
        <Slider label="Events per partition" value={config.eventsPerPartition} min={10} max={80} step={5} onChange={(v) => update("eventsPerPartition", v)} />
        <Slider label="Crash at tick" value={config.crashAt ?? 3} min={0} max={8} onChange={(v) => update("crashAt", v)} />
        <Segmented<StreamConfig["delivery"]>
          label="Delivery semantics"
          value={config.delivery}
          options={[
            { value: "at-least-once", label: "At-least-once" },
            { value: "effectively-once", label: "Effectively-once" },
          ]}
          onChange={(v) => update("delivery", v)}
          hint="Effectively-once deduplicates by event id; at-least-once relies on an idempotent sink."
        />
        <Toggle
          label="Commit offset before sink write"
          checked={config.commitBeforeSink}
          onChange={(v) => update("commitBeforeSink", v)}
          hint="The classic silent-loss ordering. Turning this on should lose events."
        />
        <Slider label="Throughput per partition" value={perPartitionRate} min={1000} max={15000} step={500} unit="ev/s" onChange={setPerPartitionRate} />
        <Toggle label="At-least-once acknowledged in the design doc" checked={acknowledged} onChange={setAcknowledged} hint="Duplicates are only acceptable if the sink is documented as idempotent." />
      </div>

      <div className="lab-output">
        {error ? <p className="warning">{error}</p> : report ? (
          <>
            <div className="readout">
              <div>
                <small>Events</small>
                <strong>{report.totalEvents}</strong>
              </div>
              <div>
                <small>Sunk (distinct)</small>
                <strong>{report.distinctSunk}</strong>
              </div>
              <div>
                <small>Lost</small>
                <strong style={{ color: report.lostEvents ? "var(--danger)" : undefined }}>{report.lostEvents}</strong>
              </div>
              <div>
                <small>Duplicates</small>
                <strong style={{ color: report.duplicates ? "var(--amber)" : undefined }}>{report.duplicates}</strong>
              </div>
              <div>
                <small>Headroom</small>
                <strong style={{ color: headroom >= 50000 ? "var(--mint)" : "var(--amber)" }}>{(headroom / 1000).toFixed(0)}k/s</strong>
              </div>
            </div>

            <div className="partitions">
              {(tick?.partitions ?? report.partitions).map((partition) => {
                const owner = partition.owner ?? assignments.find((list) => list.includes(partition.id))?.[0];
                const backlog = (partition.endOffset - partition.sunkOffset) / Math.max(1, partition.endOffset);
                return (
                  <div key={partition.id} className={`partition${partition.owner === null ? " unowned" : ""}`}>
                    <span className="eyebrow dim">p{partition.id}</span>
                    <small>{partition.owner ?? "unowned"}</small>
                    <div className="lag">
                      <i style={{ width: `${Math.min(100, backlog * 100)}%` }} />
                    </div>
                    <small>
                      {partition.sunkOffset}/{partition.endOffset}
                    </small>
                  </div>
                );
              })}
            </div>

            <div className="scrub">
              <input
                type="range"
                min={0}
                max={Math.max(0, report.ticks.length - 1)}
                value={playhead ?? report.ticks.length - 1}
                onChange={(e) => setPlayhead(Number(e.target.value))}
                aria-label="Timeline position"
              />
              <button type="button" className="button ghost" onClick={() => setPlayhead(null)}>
                Live end
              </button>
            </div>

            {tick && (
              <div className="timeline">
                <div className="event info">
                  <span className="event-tick">t{tick.tick}</span>
                  <span>
                    sink {tick.sinkCount} · duplicates {tick.duplicates} · lag {tick.lag} · unsunk {tick.unsunk}
                  </span>
                </div>
                {tick.log.map((line, i) => (
                  <div key={i} className="event info">
                    <span className="event-tick">·</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            )}

            <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />
          </>
        ) : null}

        <Note>
          Assumptions: partitions are assigned round-robin to consumers; a crashed consumer&apos;s partitions are rebalanced to
          survivors at the next tick; commit-after-sink is the safe ordering. With commit-before-sink, an event accepted by the log
          but not yet written when the consumer dies is never delivered — the pipeline under-counts silently, which is precisely
          the failure the milestone asks you to find.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
