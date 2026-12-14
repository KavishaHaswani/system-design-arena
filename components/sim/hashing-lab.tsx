"use client";

import { useMemo, useState } from "react";
import {
  buildRing,
  gradeHashing,
  keyCorpus,
  movement,
  placeConsistent,
  placeModulo,
  ringOwner,
  summarize,
} from "@/lib/sim/hashing";
import { BarList } from "./charts";
import { Note, Segmented, Slider, Verdict } from "./controls";

const nodeIds = (count: number) => Array.from({ length: count }, (_, i) => `n${i + 1}`);

function RingView({ nodes, vnodes, ring }: { nodes: string[]; vnodes: number; ring: ReturnType<typeof buildRing> }) {
  const size = 260;
  const c = size / 2;
  const r = c - 22;
  const points = ring.points.slice(0, Math.min(ring.points.length, 240));
  const palette = ["#4fe0c0", "#a99bff", "#f5b76a", "#7dd3fc", "#f472b6", "#facc15", "#94a3b8", "#34d399", "#fb923c"];
  return (
    <figure className="ring">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Hash ring with ${nodes.length} nodes and ${vnodes} virtual nodes each`}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="#1b2735" strokeWidth="10" />
        <circle cx={c} cy={c} r={r} fill="none" stroke="#22303f" strokeWidth="1" strokeDasharray="2 6" />
        {points.map((p, i) => {
          const angle = p.position * Math.PI * 2 - Math.PI / 2;
          const nodeIndex = nodes.indexOf(p.nodeId);
          return (
            <line
              key={i}
              x1={c + Math.cos(angle) * (r - 5)}
              y1={c + Math.sin(angle) * (r - 5)}
              x2={c + Math.cos(angle) * (r + 5)}
              y2={c + Math.sin(angle) * (r + 5)}
              stroke={palette[nodeIndex % palette.length]}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          );
        })}
        <text x={c} y={c - 4} textAnchor="middle" fill="#e7eef7" fontSize="13" fontFamily="monospace">
          {nodes.length}×{vnodes}
        </text>
        <text x={c} y={c + 13} textAnchor="middle" fill="#5d7189" fontSize="9" fontFamily="monospace">
          VIRTUAL POINTS
        </text>
      </svg>
      <figcaption className="legend">
        {nodes.map((node, i) => (
          <span key={node}>
            <i style={{ background: palette[i % palette.length] }} aria-hidden="true" />
            {node}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

export function HashingLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [nodes, setNodes] = useState(8);
  const [vnodes, setVnodes] = useState(120);
  const [keys, setKeys] = useState(1000);
  const [scheme, setScheme] = useState<"consistent" | "modulo">("consistent");
  const [replicaCount, setReplicaCount] = useState(1);
  const [comparison, setComparison] = useState<null | {
    before: number;
    after: number;
    moved: number;
    fraction: number;
    ringMoved: number;
    ringFraction: number;
    toNewNode: number;
  }>(null);

  const ids = nodeIds(nodes);
  const corpus = useMemo(() => keyCorpus(keys), [keys]);
  const ringNodes = useMemo(() => ids.map((id) => ({ id, vnodes: replicaCount })), [ids, replicaCount]);

  const consistent = useMemo(() => placeConsistent(ringNodes, corpus), [ringNodes, corpus]);
  const modulo = useMemo(() => placeModulo(ids, corpus), [ids, corpus]);
  const placement = scheme === "consistent" ? consistent.placement : modulo;
  const distribution = useMemo(() => summarize(ids, placement), [ids, placement]);
  const ring = useMemo(() => buildRing(ringNodes), [ringNodes]);
  const verdict = useMemo(() => gradeHashing({ nodes, vnodes: replicaCount, keys }), [nodes, replicaCount, keys]);

  const addNode = () => {
    const nextId = `n${nodes + 1}`;
    const nextIds = [...ids, nextId];
    const nextRingNodes = [...ringNodes, { id: nextId, vnodes: replicaCount }];
    const nextConsistent = placeConsistent(nextRingNodes, corpus).placement;
    const nextModulo = placeModulo(nextIds, corpus);
    const consistentMove = movement(consistent.placement, nextConsistent, nextId);
    const moduloMove = movement(modulo, nextModulo, nextId);
    setComparison({
      before: nodes,
      after: nodes + 1,
      moved: consistentMove.moved,
      fraction: consistentMove.movedShare,
      toNewNode: consistentMove.movedToNewNode,
      ringMoved: moduloMove.moved,
      ringFraction: moduloMove.movedShare,
    });
  };

  const sampleKey = "img/0421.jpg";

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Physical nodes" value={nodes} min={3} max={24} onChange={setNodes} hint="Nodes own ranges of the ring, not fixed slices." />
        <Slider
          label="Virtual nodes per node"
          value={replicaCount}
          min={1}
          max={200}
          step={1}
          onChange={setReplicaCount}
          hint="More vnodes → more even ownership and smaller, more numerous ranges."
        />
        <Slider label="Keys in corpus" value={keys} min={200} max={5000} step={100} onChange={setKeys} />
        <Segmented
          label="Placement function"
          value={scheme}
          options={[
            { value: "consistent", label: "Hash ring" },
            { value: "modulo", label: "hash mod N" },
          ]}
          onChange={setScheme}
        />
        <div className="control">
          <span className="control-label">Join a node</span>
          <button type="button" className="button secondary" onClick={addNode}>
            Add n{nodes + 1} and measure movement
          </button>
          <small>
            Ring target: about {((1 / (nodes + 1)) * 100).toFixed(1)}% of keys move (1/(N+1)). Modulo target: about{" "}
            {((1 - nodes / (nodes + 1)) * 100).toFixed(1)}%.
          </small>
        </div>
        <button type="button" className="button ghost" onClick={() => setComparison(null)}>
          Clear measurement
        </button>
      </div>

      <div className="lab-output">
        <div className="lab-split">
          <RingView nodes={ids} vnodes={replicaCount} ring={ring} />
          <div className="stack-sm">
            <div className="readout">
              <div>
                <small>Imbalance</small>
                <strong>{distribution.imbalance.toFixed(2)}×</strong>
              </div>
              <div>
                <small>Mean share</small>
                <strong>{(distribution.mean * 100).toFixed(1)}%</strong>
              </div>
              <div>
                <small>Max share</small>
                <strong>{(distribution.maxShare * 100).toFixed(1)}%</strong>
              </div>
            </div>
            <BarList
              items={ids.map((id) => ({ label: id, value: distribution.shares[id] ?? 0 }))}
              format={(v) => `${(v * 100).toFixed(1)}%`}
              marker={distribution.mean}
              markerLabel="even share"
            />
          </div>
        </div>

        <div className="readout">
          <div>
            <small>Sample key</small>
            <strong className="mono">{sampleKey}</strong>
          </div>
          <div>
            <small>Ring owner</small>
            <strong>{ringOwner(ring, sampleKey) ?? "—"}</strong>
          </div>
          <div>
            <small>hash mod N owner</small>
            <strong>{moduloOwnerLabel(sampleKey, ids)}</strong>
          </div>
          <div>
            <small>keys / node</small>
            <strong>{Math.round(distribution.mean * keys)}</strong>
          </div>
        </div>

        {comparison && (
          <div className="panel inset stack-sm">
            <span className="eyebrow">Join N = {comparison.before} → {comparison.after}</span>
            <div className="compare-move">
              <div>
                <span>Hash ring</span>
                <strong>{comparison.moved}</strong>
                <small>{(comparison.fraction * 100).toFixed(1)}% of keys moved</small>
              </div>
              <div>
                <span>hash mod N</span>
                <strong>{comparison.ringMoved}</strong>
                <small>{(comparison.ringFraction * 100).toFixed(1)}% of keys moved</small>
              </div>
            </div>
            <p className="control-note">
              {comparison.toNewNode} of {comparison.moved} ring-reassigned keys landed on n{comparison.after}. Every key the
              ring moved must land on the new node; a key that moved to an existing node would be a partitioning bug.
            </p>
          </div>
        )}

        <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />

        <Note>
          Assumptions: FNV-1a hashes mapped onto a 32-bit ring, each virtual point owning the clockwise range that follows it,
          and a uniform key corpus. Real rings additionally weight nodes by capacity and keep a replication factor per range.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}

function moduloOwnerLabel(key: string, ids: string[]): string {
  return placeModulo(ids, [key])[0]?.owner ?? "—";
}
