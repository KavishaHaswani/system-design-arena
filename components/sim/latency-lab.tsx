"use client";

import { useMemo, useState } from "react";
import {
  gradeLatency,
  hedgeThresholdMs,
  initialLatency,
  simulateLatency,
  timeline,
  validateLatency,
  type LatencyConfig,
} from "@/lib/sim/latency";
import { AreaChart } from "./charts";
import { Note, Slider, Toggle, Verdict } from "./controls";

export function LatencyLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [config, setConfig] = useState<LatencyConfig>(initialLatency);
  const update = <K extends keyof LatencyConfig>(key: K, value: LatencyConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));

  const error = validateLatency(config);
  const report = useMemo(() => (error ? null : simulateLatency(config)), [config, error]);
  const histogram = useMemo(() => (error ? [] : timeline(config)), [config, error]);
  const threshold = hedgeThresholdMs(config);
  const verdict = useMemo(() => gradeLatency(config), [config]);

  const percentiles = report
    ? [
        { label: "p50", value: report.p50 },
        { label: "p90", value: report.p90 },
        { label: "p95", value: report.p95 },
        { label: "p99", value: report.p99 },
        { label: "p99.9", value: report.p999 },
      ]
    : [];

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Fan-out (services per request)" value={config.services} min={1} max={10} onChange={(v) => update("services", v)} />
        <Slider label="Base latency" value={config.baseMs} min={5} max={80} step={5} unit="ms" onChange={(v) => update("baseMs", v)} />
        <Slider label="Tail factor (slow-server multiplier)" value={config.tailFactor} min={2} max={12} onChange={(v) => update("tailFactor", v)} hint="A slow instance takes this many times the median." />
        <Slider label="Utilisation" value={config.utilization} min={0.1} max={0.95} step={0.05} onChange={(v) => update("utilization", v)} hint="Above ~80% queueing dominates the tail." />
        <Toggle label="Parallel fan-out" checked={config.parallel} onChange={(v) => update("parallel", v)} hint="Sequential calls add the slowest shard's latency N times over." />
        <Toggle label="Hedged requests" checked={config.hedging} onChange={(v) => update("hedging", v)} hint="Re-issue to a second replica when the first is slow." />
        {config.hedging && <Slider label="Hedge after percentile" value={config.hedgeAfterPct} min={50} max={99} onChange={(v) => update("hedgeAfterPct", v)} />}
      </div>

      <div className="lab-output">
        {error ? (
          <p className="warning">{error}</p>
        ) : report ? (
          <>
            <div className="readout">
              {percentiles.map((p) => (
                <div key={p.label}>
                  <small>{p.label}</small>
                  <strong style={{ color: p.label === "p99" ? "var(--amber)" : undefined }}>{p.value.toFixed(1)} ms</strong>
                </div>
              ))}
            </div>
            <div className="readout">
              <div>
                <small>Tail ratio (p99/p50)</small>
                <strong>{report.tailRatio.toFixed(1)}×</strong>
              </div>
              <div>
                <small>Sequential time</small>
                <strong>{report.sequentialMs.toFixed(1)} ms</strong>
              </div>
              <div>
                <small>Hedge rate</small>
                <strong>{(report.hedgeRate * 100).toFixed(1)}%</strong>
              </div>
              <div>
                <small>Backend calls / request</small>
                <strong>{report.backendCalls.toFixed(2)}</strong>
              </div>
              {config.hedging && (
                <div>
                  <small>Hedge threshold</small>
                  <strong>{threshold.toFixed(1)} ms</strong>
                </div>
              )}
            </div>

            <AreaChart
              yLabel="Latency distribution"
              series={[{ label: "samples per bucket", color: "#7dd3fc", values: histogram.map((h) => h.density) }]}
              format={(v) => v.toFixed(2)}
            />
            <p className="x-axis"><span>0 ms</span><span>latency buckets →</span><span>{histogram.at(-1)?.ms.toFixed(0)} ms</span></p>

            <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />
          </>
        ) : null}

        <Note>
          Assumptions: each shard draws a latency from a log-normal-ish distribution whose spread widens with utilisation (the
          M/G/1 tail effect). A request&apos;s latency is the max over shards — the reason fan-out amplifies tails. Hedging fires when
          the first response exceeds the {threshold.toFixed(0)} ms threshold and adds a second backend call for that request;
          hedging is a bet that the extra load is cheaper than the tail.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
