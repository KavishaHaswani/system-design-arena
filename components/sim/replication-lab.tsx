"use client";

import { useMemo, useState } from "react";
import {
  gradeReplication,
  initialReplication,
  simulateReplication,
  validateReplication,
  type ReplicationConfig,
} from "@/lib/sim/replication";
import { AreaChart } from "./charts";
import { Note, Segmented, Slider, Toggle, Verdict } from "./controls";

export function ReplicationLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [config, setConfig] = useState<ReplicationConfig>(initialReplication);
  const update = <K extends keyof ReplicationConfig>(key: K, value: ReplicationConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));

  const error = validateReplication(config);
  const report = useMemo(() => (error ? null : simulateReplication(config)), [config, error]);
  const verdict = useMemo(() => gradeReplication(config), [config]);

  const series = useMemo(() => {
    if (!report) return [];
    const ids = ["leader", ...report.replicas.map((r) => r.id)];
    const palette = ["#4fe0c0", "#a99bff", "#7dd3fc", "#f5b76a", "#f472b6"];
    return ids.map((id, i) => ({
      label: id,
      color: palette[i % palette.length]!,
      values: report.ticks.map((tick) => tick.applied[id] ?? 0),
    }));
  }, [report]);

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Followers" value={config.followers} min={1} max={4} onChange={(v) => update("followers", v)} />
        <Slider label="Replication lag" value={config.lagTicks} min={0} max={4} unit="ticks" onChange={(v) => update("lagTicks", v)} />
        <Segmented<"sync" | "async">
          label="Acknowledgement"
          value={config.ackMode}
          options={[
            { value: "async", label: "Async" },
            { value: "sync", label: "Sync" },
          ]}
          onChange={(v) => update("ackMode", v)}
          hint="Sync waits for every follower; async acknowledges the leader's local write."
        />
        <Segmented<"leader" | "any">
          label="Reads served from"
          value={config.readFrom}
          options={[
            { value: "leader", label: "Leader" },
            { value: "any", label: "Any replica" },
          ]}
          onChange={(v) => update("readFrom", v)}
        />
        <Slider label="Writes" value={config.writes} min={4} max={20} onChange={(v) => update("writes", v)} />
        <Slider
          label="Probe read at tick"
          value={config.probeReadAt ?? 0}
          min={0}
          max={20}
          unit={config.probeReadAt === null ? "(off)" : ""}
          onChange={(v) => update("probeReadAt", v)}
        />
        <Toggle
          label="Kill the leader"
          checked={config.killLeaderAt !== null}
          onChange={(v) => update("killLeaderAt", v ? 10 : null)}
          hint="A follower is promoted; writes acknowledged but not replicated are lost."
        />
        {config.killLeaderAt !== null && (
          <Slider label="Kill at tick" value={config.killLeaderAt} min={1} max={20} onChange={(v) => update("killLeaderAt", v)} />
        )}
      </div>

      <div className="lab-output">
        {error ? (
          <p className="warning">{error}</p>
        ) : report ? (
          <>
            <div className="readout">
              <div>
                <small>Acknowledged</small>
                <strong>{report.ackedWrites}</strong>
              </div>
              <div>
                <small>Lost acknowledged</small>
                <strong style={{ color: report.lostAckedWrites ? "var(--danger)" : undefined }}>{report.lostAckedWrites}</strong>
              </div>
              <div>
                <small>Promoted</small>
                <strong>{report.promoted ?? "—"}</strong>
              </div>
              <div>
                <small>Max lag</small>
                <strong>{report.maxLag} ticks</strong>
              </div>
            </div>

            <AreaChart yLabel="Applied writes per node" series={series} format={(v) => String(Math.round(v))} />

            {report.readProbe && (
              <p className={report.readProbe.stale ? "warning" : "control-note"}>
                Read at tick {config.probeReadAt} on {report.readProbe.node}: saw {report.readProbe.sees} of {report.readProbe.truth}{" "}
                writes{report.readProbe.stale ? " — STALE." : " — fresh."}
              </p>
            )}

            <div className="timeline">
              {report.ticks.map((tick) => (
                <div key={tick.tick} className="event info">
                  <span className="event-tick">{String(tick.tick).padStart(2, "0")}</span>
                  <span className="event-kind">{tick.writeIndex === null ? "—" : `w${tick.writeIndex}`}</span>
                  <span>
                    {tick.note ?? "replicated"} · {Object.entries(tick.applied).map(([k, v]) => `${k}=${v}`).join(" ")}
                    {tick.ackLatency !== null ? ` · ack ${tick.ackLatency}t` : ""}
                  </span>
                </div>
              ))}
            </div>

            <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />
          </>
        ) : null}

        <Note>
          Assumptions: one write per tick issued by the leader; a follower applies a write exactly <code>lagTicks</code> after it
          is issued; sync acknowledgement waits for all followers, so its ack latency equals the lag. Kill = the leader stops
          accepting writes and the most up-to-date follower is promoted. There is no automatic re-replication afterwards.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
