"use client";

import { useMemo, useState } from "react";
import {
  generateOps,
  gradeCache,
  initialCache,
  simulateCache,
  validateCache,
  type CacheConfig,
  type CacheOp,
  type Eviction,
  type WriteStrategy,
} from "@/lib/sim/cache";
import { AreaChart } from "./charts";
import { Note, Segmented, SeedControl, Slider, Toggle, Verdict } from "./controls";

const preset = (seed: number, readPercent: number, hotKeyBias: boolean): CacheOp[] =>
  generateOps(24, seed, readPercent, hotKeyBias);

export function CacheLab({ onGraded }: { onGraded?: (passed: boolean) => void }) {
  const [config, setConfig] = useState<CacheConfig>(initialCache);
  const [seed, setSeed] = useState(3);
  const [readPercent, setReadPercent] = useState(70);
  const [hotKeyBias, setHotKeyBias] = useState(true);
  const [crash, setCrash] = useState(true);

  const trace = useMemo(() => {
    const ops = preset(seed, readPercent, hotKeyBias);
    if (!crash) return ops;
    const at = Math.floor(ops.length * 0.6);
    return [...ops.slice(0, at), { kind: "crash" as const }, ...ops.slice(at)];
  }, [seed, readPercent, hotKeyBias, crash]);

  const error = validateCache(config);
  const report = useMemo(() => (error ? null : simulateCache(config, trace)), [config, trace, error]);
  const verdict = useMemo(() => gradeCache(config), [config]);

  const update = <K extends keyof CacheConfig>(key: K, value: CacheConfig[K]) =>
    setConfig((c) => ({ ...c, [key]: value }));

  const hitSeries = useMemo(() => {
    if (!report) return [];
    let hits = 0;
    let misses = 0;
    const h: number[] = [];
    const m: number[] = [];
    for (let i = 0; i < trace.length; i++) {
      const ev = report.events.find((e) => e.tick === i);
      if (ev?.note.startsWith("hit")) hits++;
      else if (ev?.note.startsWith("miss")) misses++;
      h.push(hits);
      m.push(misses);
    }
    return [
      { label: "cache hits", color: "#4fe0c0", values: h },
      { label: "store reads", color: "#f5b76a", values: m },
    ];
  }, [report, trace.length]);

  return (
    <div className="lab">
      <div className="lab-controls">
        <Slider label="Cache capacity" value={config.capacity} min={0} max={8} unit="keys" hint="0 bypasses the cache entirely." onChange={(v) => update("capacity", v)} />
        <Segmented<Eviction>
          label="Eviction policy"
          value={config.eviction}
          options={[
            { value: "lru", label: "LRU" },
            { value: "lfu", label: "LFU" },
            { value: "fifo", label: "FIFO" },
          ]}
          onChange={(v) => update("eviction", v)}
        />
        <Segmented<WriteStrategy>
          label="Write strategy"
          value={config.strategy}
          options={[
            { value: "aside", label: "Write-around" },
            { value: "through", label: "Write-through" },
            { value: "behind", label: "Write-behind" },
          ]}
          onChange={(v) => update("strategy", v)}
          hint="Where the durable copy is written, and when."
        />
        <Toggle
          label="Invalidate on write"
          checked={config.invalidateOnWrite}
          onChange={(v) => update("invalidateOnWrite", v)}
          hint="Write-around only. Off leaves a stale entry in place."
          disabled={config.strategy !== "aside"}
        />
        <Slider label="Read share" value={readPercent} min={20} max={95} step={5} unit="%" onChange={setReadPercent} />
        <Toggle label="Skewed key access" checked={hotKeyBias} onChange={setHotKeyBias} hint="A hot subset drives most traffic, as in production." />
        <Toggle label="Inject a crash" checked={crash} onChange={setCrash} hint="Drops the cache mid-run and exposes lost write-behind data." />
        <SeedControl seed={seed} onChange={setSeed} />
      </div>

      <div className="lab-output">
        {error ? (
          <p className="warning">{error}</p>
        ) : report ? (
          <>
            <div className="readout">
              <div>
                <small>Hit rate</small>
                <strong>{(report.hitRate * 100).toFixed(0)}%</strong>
              </div>
              <div>
                <small>Store reads</small>
                <strong>{report.dbReads}</strong>
              </div>
              <div>
                <small>Stale reads</small>
                <strong style={{ color: report.staleReads ? "var(--amber)" : undefined }}>{report.staleReads}</strong>
              </div>
              <div>
                <small>Lost writes</small>
                <strong style={{ color: report.lostWrites ? "var(--danger)" : undefined }}>{report.lostWrites}</strong>
              </div>
            </div>

            <AreaChart series={hitSeries} yLabel="Cumulative hits and misses" format={(v) => String(Math.round(v))} />

            <div className="timeline">
              {report.events.map((event) => (
                <div key={`${event.tick}-${event.note}`} className={`event ${event.severity}`}>
                  <span className="event-tick">{String(event.tick).padStart(2, "0")}</span>
                  <span className="event-kind">{event.op}</span>
                  <span>{event.note}</span>
                </div>
              ))}
            </div>

            <Verdict ok={verdict.ok} message={verdict.message} />
          </>
        ) : null}

        <Note>
          Model assumptions: one key per request, no concurrency, and a crash destroys the entire cache. Write-behind acknowledges
          from memory, so anything dirty at the crash is lost — that is the trade it makes for lower write latency.
        </Note>

        <button type="button" className="button secondary" onClick={() => onGraded?.(verdict.ok)}>
          Record simulator attempt
        </button>
      </div>
    </div>
  );
}
