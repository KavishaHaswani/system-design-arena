"use client";

import { useMemo, useState } from "react";
import {
  gradeStorage,
  initialStorage,
  simulateStorage,
  validateStorage,
  type StorageConfig,
} from "@/lib/sim/storage";
import { Meters } from "./charts";
import { Note, Slider, Verdict } from "./controls";

function Timeline({ config }: { config: StorageConfig }) {
  const report = useMemo(() => simulateStorage(config), [config]);
  return (
    <div className="stack-sm">
      <div className="readout">
        <div>
          <small>{config.engine === "btree" ? "Page splits" : "Flushes"}</small>
          <strong>{config.engine === "btree" ? report.btreeSplits : report.flushes}</strong>
        </div>
        <div>
          <small>{config.engine === "btree" ? "Fill factor" : "SSTables"}</small>
          <strong>{config.engine === "btree" ? `${(report.btreeFillFactor * 100).toFixed(0)}%` : report.sstables}</strong>
        </div>
        <div>
          <small>Compactions</small>
          <strong>{config.engine === "btree" ? "—" : report.compactions}</strong>
        </div>
        <div>
          <small>Write amp.</small>
          <strong>{report.writeAmplification.toFixed(2)}×</strong>
        </div>
        <div>
          <small>Read amp.</small>
          <strong>{report.readAmplification.toFixed(2)}×</strong>
        </div>
      </div>
      <div className="steps">
        {report.timeline.map((step) => (
          <div key={step.step} className="step">
            <span className="event-tick">{String(step.step).padStart(2, "0")}</span>
            <div>
              <strong>{step.label}</strong>
              <small>{step.detail}</small>
            </div>
          </div>
        ))}
      </div>
      <Meters
        items={[
          {
            label: "Write amplification",
            value: report.writeAmplification,
            max: 20,
            detail:
              config.engine === "btree"
                ? "Each page rewrite costs a full page: 1 + page capacity."
                : "Memtable flush plus compaction rewrites; grows with compaction levels.",
            tone: config.engine === "btree" ? "#f5b76a" : "#4fe0c0",
          },
          {
            label: "Read amplification",
            value: report.readAmplification,
            max: 20,
            detail:
              config.engine === "btree"
                ? "Tree depth: one page read per level."
                : "SSTables scanned when a key is not in the memtable or Bloom filter.",
            tone: "#7dd3fc",
          },
        ]}
      />
    </div>
  );
}

export function StorageLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [writeShare, setWriteShare] = useState(70);
  const [pageRecords, setPageRecords] = useState(8);
  const [memtableRecords, setMemtableRecords] = useState(16);
  const [compactionTrigger, setCompactionTrigger] = useState(3);
  const [writes, setWrites] = useState(40);

  const btree: StorageConfig = useMemo(
    () => ({ ...initialStorage, engine: "btree", pageRecords, writes, reads: 12 }),
    [pageRecords, writes],
  );
  const lsm: StorageConfig = useMemo(
    () => ({
      engine: "lsm",
      pageRecords,
      memtableRecords,
      compactionTrigger,
      writes,
      reads: 12,
    }),
    [pageRecords, memtableRecords, compactionTrigger, writes],
  );

  const error = validateStorage(btree) ?? validateStorage(lsm);
  const verdict = useMemo(() => gradeStorage(btree, lsm), [btree, lsm]);

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Write share of workload" value={writeShare} min={5} max={95} step={5} unit="%" onChange={setWriteShare} hint="Advice only: the graded scenario fixes the record volume." />
        <Slider label="Records per page / memtable flush" value={pageRecords} min={4} max={32} step={2} onChange={setPageRecords} hint="Smaller pages split more often, so more space is wasted on half-full pages." />
        <Slider label="Memtable capacity (records)" value={memtableRecords} min={8} max={64} step={8} onChange={setMemtableRecords} />
        <Slider label="Compaction trigger (SSTables)" value={compactionTrigger} min={2} max={10} onChange={setCompactionTrigger} />
        <Slider label="Logical writes" value={writes} min={20} max={200} step={10} onChange={setWrites} />
        <p className="control-note">
          Recommendation for {writeShare}% writes: {writeShare >= 60 ? "LSM — sequential writes avoid page splits." : "B-tree — fewer SSTables to read on lookup."} The simulator exists to show the cost you accept either way.
        </p>
      </div>

      <div className="lab-output">
        {error ? (
          <p className="warning">{error}</p>
        ) : (
          <>
            <div className="lab-split">
              <div className="panel inset stack-sm">
                <span className="eyebrow">B-tree · update in place</span>
                <Timeline config={btree} />
              </div>
              <div className="panel inset stack-sm">
                <span className="eyebrow">LSM-tree · append, then merge</span>
                <Timeline config={lsm} />
              </div>
            </div>
            <Verdict ok={verdict.ok} message={verdict.message} checks={verdict.checks} />
          </>
        )}

        <Note>
          Assumptions: a B-tree write costs one full page rewrite plus a split when the page is full, so write amplification is
          1 + page capacity; an LSM write costs one memtable flush plus one rewrite per compaction level it passes through.
          Read amplification counts pages or SSTables touched for a single key lookup. Values are records, not bytes.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
