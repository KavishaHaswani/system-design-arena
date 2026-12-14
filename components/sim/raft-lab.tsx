"use client";

import { useMemo, useState } from "react";
import {
  gradeRaft,
  initialRaft,
  raftNodeIds,
  simulateRaft,
  validateRaft,
  type RaftConfig,
} from "@/lib/sim/raft";
import { Segmented, Slider, Note, Verdict } from "./controls";

const IDS = raftNodeIds(5);

const PRESETS: { label: string; split: string[] | null }[] = [
  { label: "Healthy 5", split: null },
  { label: "3 | 2", split: ["c", "d"] },
  { label: "2 | 3", split: ["c", "d", "e"] },
  { label: "1 | 4", split: ["e"] },
];

export function RaftLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [split, setSplit] = useState<string[] | null>(["c", "d"]);
  const [healAt, setHealAt] = useState(14);
  const [totalTicks, setTotalTicks] = useState(26);
  const [writesPerTick, setWritesPerTick] = useState(1);
  const [seed, setSeed] = useState(initialRaft.seed);
  const [playhead, setPlayhead] = useState<number | null>(null);

  const config: RaftConfig = useMemo(
    () => ({
      ...initialRaft,
      seed,
      writesPerTick,
      totalTicks,
      healAt: Number.isFinite(healAt) ? healAt : null,
      partition: split ? { a: IDS.filter((id) => !split.includes(id)), b: split } : null,
    }),
    [split, healAt, totalTicks, writesPerTick, seed],
  );

  const error = validateRaft(config);
  const report = useMemo(() => (error ? null : simulateRaft(config)), [config, error]);
  const step = report ? (report.steps[Math.min(playhead ?? report.steps.length - 1, report.steps.length - 1)] ?? null) : null;

  const verdict = useMemo(() => {
    if (!split) return { ok: false, checks: [], message: "Choose a partition to grade the failover scenario." };
    return gradeRaft({ split, healAt, totalTicks, writesPerTick });
  }, [split, healAt, totalTicks, writesPerTick]);

  return (
    <div className="lab">
      <div className="lab-controls">
        <Segmented
          label="Partition split"
          value={split ? [...split].sort().join(",") : "none"}
          options={PRESETS.map((p) => ({ value: p.split ? [...p.split].sort().join(",") : "none", label: p.label }))}
          onChange={(v) => setSplit(v === "none" ? null : v.split(","))}
          hint="The right-hand label is the size of the isolated minority/majority side."
        />
        <Slider label="Heal partition at tick" value={healAt} min={4} max={totalTicks} onChange={setHealAt} />
        <Slider label="Run length" value={totalTicks} min={12} max={48} onChange={setTotalTicks} />
        <Slider label="Client writes per tick" value={writesPerTick} min={0} max={3} onChange={setWritesPerTick} />
        <div className="control">
          <span className="control-label">
            Election timeout
            <output>{config.timeoutTicks * 50}–{(config.timeoutTicks + 1) * 50} ms</output>
          </span>
          <small>
            Each follower draws a randomised timeout of {config.timeoutTicks}–{config.timeoutTicks + 1} ticks (at 50 ms/tick, 150–300 ms as in
            the Raft paper). Randomisation is what prevents split votes.
          </small>
        </div>
        <div className="control">
          <span className="control-label">Random seed<output>{seed}</output></span>
          <button type="button" className="button secondary" onClick={() => setSeed((s) => s + 1)}>
            Next seed
          </button>
        </div>
      </div>

      <div className="lab-output">
        {error ? <p className="warning">{error}</p> : report ? (
          <>
            <div className="replica-strip">
              {(step?.nodes ?? []).map((node) => {
                const role = node.role;
                return (
                  <div key={node.id} className={`replica ${role}${step && step.reachable[node.id] === "b" ? " isolated" : ""}`}>
                    <span className="eyebrow dim">{node.id.toUpperCase()}</span>
                    <strong>{role}</strong>
                    <small>term {node.term}</small>
                    <small>commit {node.commitIndex}</small>
                    <span className="replica-bar">
                      <i style={{ height: `${Math.min(100, (node.log.length / 12) * 100)}%` }} />
                    </span>
                    <small>{node.log.length} entries</small>
                  </div>
                );
              })}
            </div>

            <div className="scrub">
              <input
                type="range"
                min={0}
                max={(report.steps.length ?? 1) - 1}
                value={playhead ?? report.steps.length - 1}
                onChange={(e) => setPlayhead(Number(e.target.value))}
                aria-label="Timeline position"
              />
              <button type="button" className="button ghost" onClick={() => setPlayhead(null)}>
                Live end
              </button>
            </div>

            {step && (
              <div className="stack-sm">
                <span className="eyebrow dim">
                  TICK {step.tick} {step.leader ? `· leader ${step.leader.toUpperCase()}` : "· no leader"} · commit {step.leaderCommit}
                </span>
                <div className="timeline">
                  {step.events.map((event, i) => (
                    <div key={i} className={`event ${event.tone}`}>
                      <span className="event-tick">t{step.tick}</span>
                      <span>{event.text}</span>
                    </div>
                  ))}
                  {step.events.length === 0 && <div className="event info">No state change this tick.</div>}
                </div>
              </div>
            )}

            <div className="readout">
              <div>
                <small>Final leader</small>
                <strong>{report.finalLeader ?? "none"}</strong>
              </div>
              <div>
                <small>Committed entries</small>
                <strong>{report.commits}</strong>
              </div>
              <div>
                <small>Rolled back</small>
                <strong>{report.rolledBack}</strong>
              </div>
              <div>
                <small>Terms observed</small>
                <strong>{report.termsSeen.length}</strong>
              </div>
            </div>

            <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />

            <div className="timeline">
              {report.notes.map((note, i) => (
                <div key={i} className="event warn">
                  <span className="event-tick">!</span>
                  <span>{note}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <Note>
          Assumptions: 5 voters, one tick = 50 ms of modelled time, randomised election timeouts, one-hop log replication,
          commit requires a majority of the full cluster (not of the reachable set), and the minority side keeps a stale leader
          until it is healed. A minority leader can accept writes from clients but cannot commit them — they are discarded at the
          heal, which is exactly the stale-write hazard the milestone asks you to demonstrate.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
