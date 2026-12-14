"use client";

import { useMemo, useState } from "react";
import {
  gradeFleet,
  initialTraffic,
  simulateTraffic,
  trafficTimeline,
  validateTraffic,
  type TrafficConfig,
} from "@/lib/sim/traffic";
import { AreaChart } from "./charts";
import { Note, Segmented, Slider, Toggle, Verdict } from "./controls";

const buildServers = (count: number, capacity: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `s${i + 1}`, capacityRps: capacity }));

export function TrafficLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [nodeCount, setNodeCount] = useState(3);
  const [capacity, setCapacity] = useState(400);
  const [rps, setRps] = useState(600);
  const [spike, setSpike] = useState(false);
  const [peakRps, setPeakRps] = useState(1400);
  const [loadBalancer, setLoadBalancer] = useState(true);
  const [queueSeconds, setQueueSeconds] = useState(0);
  const [killSeconds, setKillSeconds] = useState<number | null>(null);

  const config: TrafficConfig = useMemo(
    () => ({
      ...initialTraffic,
      durationSec: 30,
      arrivals: spike
        ? { kind: "spike", baseRps: rps, peakRps, startSec: 10, endSec: 20 }
        : { kind: "constant", rps },
      servers: buildServers(nodeCount, capacity),
      loadBalancer,
      queueSeconds,
      failures: killSeconds === null ? [] : [{ atSec: killSeconds, serverId: "s1" }],
    }),
    [nodeCount, capacity, rps, spike, peakRps, loadBalancer, queueSeconds, killSeconds],
  );

  const error = validateTraffic(config);
  const result = useMemo(() => (error ? null : simulateTraffic(config)), [config, error]);
  const timeline = useMemo(() => (result ? trafficTimeline(result) : []), [result]);
  const verdict = useMemo(() => gradeFleet(config), [config]);

  const totalCapacity = nodeCount * capacity;

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Server count" value={nodeCount} min={1} max={8} onChange={setNodeCount} hint="Grade the fleet objective with 3–4 servers." />
        <Slider label="Capacity per server" value={capacity} min={50} max={600} step={50} unit="req/s" onChange={setCapacity} />
        <Slider label="Base arrivals" value={rps} min={100} max={2000} step={50} unit="req/s" onChange={setRps} />
        <Toggle label="Traffic spike" checked={spike} onChange={setSpike} hint="Peak between seconds 10 and 20." />
        {spike && <Slider label="Peak arrivals" value={peakRps} min={500} max={4000} step={100} unit="req/s" onChange={setPeakRps} />}
        <Toggle label="Load balancer" checked={loadBalancer} onChange={setLoadBalancer} hint="Off pins all traffic to s1 — a single point of failure." />
        <Slider label="Queue depth" value={queueSeconds} min={0} max={10} unit="s of backlog" onChange={setQueueSeconds} hint="A backlog defers drops; it does not create capacity." />
        <Segmented<string>
          label="Failure injection"
          value={killSeconds === null ? "none" : String(killSeconds)}
          options={[
            { value: "none", label: "Healthy" },
            { value: "6", label: "Kill s1 @6s" },
            { value: "12", label: "Kill s1 @12s" },
          ]}
          onChange={(v) => setKillSeconds(v === "none" ? null : Number(v))}
        />
      </div>

      <div className="lab-output">
        {error ? (
          <p className="warning">{error}</p>
        ) : result ? (
          <>
            <div className="readout">
              <div>
                <small>Arrived</small>
                <strong>{Math.round(result.totals.arrived).toLocaleString()}</strong>
              </div>
              <div>
                <small>Served</small>
                <strong>{Math.round(result.totals.served).toLocaleString()}</strong>
              </div>
              <div>
                <small>Dropped</small>
                <strong style={{ color: result.totals.dropped > 0 ? "var(--danger)" : undefined }}>
                  {Math.round(result.totals.dropped).toLocaleString()}
                </strong>
              </div>
              <div>
                <small>Peak utilisation</small>
                <strong>{(result.peakUtilization * 100).toFixed(0)}%</strong>
              </div>
            </div>

            <AreaChart
              yLabel="Requests per second"
              series={[
                { label: "arrived", color: "#7dd3fc", values: timeline.map((t) => t.arrived) },
                { label: "served", color: "#4fe0c0", values: timeline.map((t) => t.served) },
                { label: "dropped", color: "#f87171", values: timeline.map((t) => t.dropped) },
              ]}
            />

            <div className="server-grid">
              {Object.entries(result.perServer).map(([id, totals]) => {
                const server = config.servers.find((s) => s.id === id);
                const util = totals.avgUtilization;
                return (
                  <div key={id} className={`server-card${util > 0.95 ? " hot" : ""}`}>
                    <span className="eyebrow dim">{id.toUpperCase()}</span>
                    <small>{server?.capacityRps} req/s cap</small>
                    <div className="util">
                      <i style={{ width: `${Math.min(100, util * 100)}%` }} />
                    </div>
                    <small>
                      {(util * 100).toFixed(0)}% avg · {Math.round(totals.dropped)} dropped
                    </small>
                  </div>
                );
              })}
            </div>

            <p className="control-note">
              Total nominal capacity {totalCapacity.toLocaleString()} req/s. With one server lost,{" "}
              {((totalCapacity - capacity) / Math.max(1, rps)).toFixed(2)}× the base arrival rate can still be served.
            </p>

            <Verdict ok={verdict.ok} message={verdict.message} />
          </>
        ) : null}

        <Note>
          Assumptions: 1-second ticks, uniform arrival spread, round-robin balancing across healthy servers, permanent failures.
          Queue depth is measured in seconds of a server&apos;s own capacity. No retries, no connection overhead, no tail latency —
          the latency simulator models those.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
