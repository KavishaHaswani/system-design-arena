"use client";

import { useId, useMemo, useState } from "react";
import { AlertTriangle, Check, RotateCcw, ShieldCheck, Zap } from "lucide-react";
import { generateOps, initialCache, simulateCache, type CacheConfig } from "@/lib/sim/cache";
import { fnv1a, prng } from "@/lib/sim/random";

/* ───────────────────────── shared scene chrome ───────────────────────── */

export function SceneShell({
  label,
  title,
  caption,
  children,
}: {
  label: string;
  title: string;
  caption?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="scene">
      <header className="scene-head">
        <span className="scene-label">{label}</span>
        <strong>{title}</strong>
      </header>
      <div className="scene-body">{children}</div>
      {caption ? <figcaption className="scene-caption">{caption}</figcaption> : null}
    </figure>
  );
}

/* ───────────────────────── 1. the shop architecture ───────────────────────── */

interface Component {
  id: "frontend" | "app" | "db";
  name: string;
  role: string;
  holds: string;
  fails: string;
  protectedBy: string;
  spof: boolean;
}

const COMPONENTS: Component[] = [
  {
    id: "frontend",
    name: "Frontend",
    role: "Draws the storefront in the customer's browser and sends requests to the app server.",
    holds: "Nothing permanent — only what the page is showing right now.",
    fails: "Customers see an empty page. No order or payment is lost, because nothing lives here.",
    protectedBy: "A CDN keeps serving cached pages while the origin is unhealthy.",
    spof: false,
  },
  {
    id: "app",
    name: "App server",
    role: "Turns a click into an order: checks stock, charges the card, writes the order row.",
    holds: "No data of its own — it is stateless. Every request carries what it needs.",
    fails: "If one instance dies, a load balancer sends traffic to the others. If it were the only one, the store stops.",
    protectedBy: "Run several, identical, behind a load balancer. A crashed one is replaced.",
    spof: false,
  },
  {
    id: "db",
    name: "Database",
    role: "The single source of truth for users, stock and orders. It is stateful.",
    holds: "Every order, every account, every stock count. If it is lost, the business is lost.",
    fails: "The store stops accepting orders — and this time redundancy was your only protection.",
    protectedBy: "Replicas, backups, and a tested failover. Nothing else in the picture can cover for it.",
    spof: true,
  },
];

const SHOP_POS: Record<Component["id"], { x: number; y: number }> = {
  frontend: { x: 70, y: 100 },
  app: { x: 250, y: 100 },
  db: { x: 430, y: 100 },
};

export function ShopArchitecture({ caption }: { caption?: string }) {
  const uid = useId().replace(/:/g, "");
  const [selected, setSelected] = useState<Component["id"]>("app");
  const [failed, setFailed] = useState<Component["id"] | null>(null);
  const active = COMPONENTS.find((c) => c.id === selected)!;
  const isFailed = failed === "db";

  return (
    <SceneShell label="EXPLORE · 01" title="Click a component to inspect it" caption={caption}>
      <div className="shop-wrap">
        <svg viewBox="0 0 540 210" className="shop-svg" role="group" aria-label="A shop: frontend, app server and database">
          <defs>
            <linearGradient id={`shop-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0d1b2a" />
              <stop offset="1" stopColor="#0a121c" />
            </linearGradient>
            <radialGradient id={`shop-glow-${uid}`} cx="50%" cy="50%">
              <stop offset="0" stopColor={isFailed ? "#f0819c" : "#4fe0c0"} stopOpacity="0.18" />
              <stop offset="1" stopColor="#4fe0c0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="540" height="210" rx="14" fill={`url(#shop-bg-${uid})`} />
          <circle cx="270" cy="100" r="150" fill={`url(#shop-glow-${uid})`} />

          {/* links */}
          {[
            [100, 150],
            [280, 330],
          ].map(([x1, x2]) => (
            <g key={`${x1}`}>
              <line x1={x1} y1="100" x2={x2} y2="100" stroke={isFailed && x2 === 330 ? "#5a2b36" : "#2c5560"} strokeWidth="2.5" strokeDasharray="1 6" strokeLinecap="round" />
            </g>
          ))}

          {COMPONENTS.map((c) => {
            const pos = SHOP_POS[c.id];
            const isSelected = selected === c.id;
            const isBroken = failed === c.id;
            return (
              <g
                key={c.id}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}${isBroken ? " (failed)" : ""}`}
                aria-pressed={isSelected}
                style={{ cursor: "pointer" }}
                onClick={() => setSelected(c.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(c.id);
                  }
                }}
              >
                <rect
                  x={pos.x - 60}
                  y={pos.y - 40}
                  width="120"
                  height="80"
                  rx="14"
                  fill={isBroken ? "#2a141c" : isSelected ? "#122a2e" : "#0f1f2c"}
                  stroke={isBroken ? "#f0819c" : isSelected ? "#4fe0c0" : "#26404f"}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                  style={{ transition: "stroke 140ms ease, fill 140ms ease" }}
                />
                {isSelected && !isBroken && (
                  <rect x={pos.x - 60} y={pos.y - 40} width="120" height="80" rx="14" fill="none" stroke="#4fe0c0" strokeOpacity="0.35" strokeWidth="7" />
                )}
                <text x={pos.x} y={pos.y - 6} textAnchor="middle" fill={isBroken ? "#f7c9d3" : "#e9f0fb"} fontSize="13.5" fontWeight="640" fontFamily="'Inter', system-ui, sans-serif">
                  {c.name}
                </text>
                <text x={pos.x} y={pos.y + 13} textAnchor="middle" fill={isBroken ? "#c77a8c" : "#7d98b0"} fontSize="9.5" fontFamily="ui-monospace, monospace" letterSpacing="0.08em">
                  {isBroken ? "FAULT" : c.spof ? "STATEFUL · SPOF" : "STATELESS"}
                </text>
                {c.spof && !isBroken && (
                  <g>
                    <circle cx={pos.x + 47} cy={pos.y - 28} r="5" fill="#f5b76a" />
                    <text x={pos.x + 47} y={pos.y - 24.5} textAnchor="middle" fill="#241a08" fontSize="8" fontWeight="700">!</text>
                  </g>
                )}
                {isBroken && (
                  <g>
                    <circle cx={pos.x + 47} cy={pos.y - 28} r="6" fill="#f0819c" />
                    <text x={pos.x + 47} y={pos.y - 24} textAnchor="middle" fill="#2b0f16" fontSize="9" fontWeight="700">✕</text>
                  </g>
                )}
              </g>
            );
          })}

          <text x="18" y="196" fill="#4e6379" fontSize="9" fontFamily="ui-monospace, monospace">
            {isFailed ? "● DATABASE OFFLINE — ORDERS CANNOT BE ACCEPTED" : "● ALL COMPONENTS HEALTHY"}
          </text>
        </svg>

        <div className="shop-controls">
          <button
            type="button"
            className={`button ${isFailed ? "secondary" : ""}`}
            onClick={() => setFailed(isFailed ? null : "db")}
          >
            {isFailed ? (
              <>
                <RotateCcw size={14} /> Repair the database
              </>
            ) : (
              <>
                <Zap size={14} /> Crash the database
              </>
            )}
          </button>
          <span className={`status-chip ${isFailed ? "bad" : "ok"}`}>
            {isFailed ? <AlertTriangle size={13} /> : <Check size={13} />}
            {isFailed ? "Customers cannot order" : "Store is serving"}
          </span>
        </div>
      </div>

      <div className="scene-inspect" aria-live="polite">
        <div className="inspect-head">
          <span className="scene-label">INSPECTING</span>
          <strong>{active.name}</strong>
          {active.spof && <span className="tag amber">single point of failure</span>}
        </div>
        <dl className="inspect-grid">
          <div>
            <dt>What it does</dt>
            <dd>{active.role}</dd>
          </div>
          <div>
            <dt>What it holds</dt>
            <dd>{active.holds}</dd>
          </div>
          <div>
            <dt>If it fails</dt>
            <dd>{active.fails}</dd>
          </div>
          <div>
            <dt>What protects it</dt>
            <dd>{active.protectedBy}</dd>
          </div>
        </dl>
      </div>
    </SceneShell>
  );
}

/* ───────────────────────── 2. fault lab: one DB vs two ───────────────────────── */

export function FaultLab({ caption }: { caption?: string }) {
  const [mode, setMode] = useState<"single" | "replicated">("single");
  const [faulted, setFaulted] = useState(false);
  const [failoverTick, setFailoverTick] = useState(0);

  const down = mode === "single" && faulted;
  const degraded = mode === "replicated" && faulted && failoverTick < 2;

  return (
    <SceneShell label="EXPLORE · 02" title="Same fault, two architectures" caption={caption}>
      <div className="fault-top">
        <div className="seg" role="group" aria-label="Architecture version">
          <button type="button" aria-pressed={mode === "single"} onClick={() => { setMode("single"); setFaulted(false); }}>
            Version A · one database
          </button>
          <button type="button" aria-pressed={mode === "replicated"} onClick={() => { setMode("replicated"); setFaulted(false); setFailoverTick(0); }}>
            Version B · primary + replica
          </button>
        </div>
      </div>

      <div className="fault-stage" data-down={down} data-degraded={degraded}>
        <div className="fault-node ok">
          <span>APP</span>
          <small>{down ? "cannot reach a database" : "serving requests"}</small>
        </div>
        <div className="fault-link" aria-hidden="true">
          <i className={down ? "broken" : degraded ? "recovering" : ""} />
        </div>
        <div className="fault-dbs">
          <button
            type="button"
            className={`fault-node db ${faulted ? "broken" : "ok"}`}
            onClick={() => setFaulted((f) => !f)}
            aria-label={faulted ? "Repair primary database" : "Crash primary database"}
          >
            <span>{mode === "single" ? "DATABASE" : "PRIMARY"}</span>
            <small>{faulted ? "offline" : mode === "single" ? "the only copy" : "accepting writes"}</small>
          </button>
          {mode === "replicated" && (
            <button
              type="button"
              className={`fault-node db replica ${faulted && failoverTick >= 2 ? "promoted" : "standby"}`}
              onClick={() => setFailoverTick(2)}
              aria-label="Replica database"
            >
              <span>{failoverTick >= 2 && faulted ? "NEW PRIMARY" : "REPLICA"}</span>
              <small>{faulted ? (failoverTick >= 2 ? "promoted" : "taking over…") : "copying writes"}</small>
            </button>
          )}
        </div>
      </div>

      <div className="fault-verdict" aria-live="polite">
        {!faulted ? (
          <p className="fault-line ok">
            <ShieldCheck size={16} /> Both versions serve customers. Press a database to break it.
          </p>
        ) : down ? (
          <p className="fault-line bad">
            <AlertTriangle size={16} /> <strong>Service failure.</strong> One component faulted, and there was nothing behind it.
            Every customer request now fails.
          </p>
        ) : (
          <p className="fault-line warn">
            <AlertTriangle size={16} /> <strong>Brief pause, then recovery.</strong> The replica is promoted and requests resume. A
            fault happened; a failure did not.
          </p>
        )}
      </div>

      <div className="fault-actions">
        {faulted ? (
          <button type="button" className="button secondary" onClick={() => { setFaulted(false); setFailoverTick(0); }}>
            <RotateCcw size={14} /> Repair
          </button>
        ) : (
          <button type="button" className="button" onClick={() => { setFaulted(true); setFailoverTick(0); }}>
            <Zap size={14} /> Crash the database
          </button>
        )}
        {mode === "replicated" && faulted && failoverTick < 2 && (
          <button type="button" className="button" onClick={() => setFailoverTick(2)}>
            Let the failover finish
          </button>
        )}
      </div>
    </SceneShell>
  );
}

/* ───────────────────────── 3. the load-parameter experiment ───────────────────────── */

const DEMAND_SHAPES = [
  {
    id: "even" as const,
    label: "1M ordinary users post once",
    parameter: "Users",
    writes: 1_000_000,
    note: "One million writes spread evenly across the day. A single database can absorb this.",
    bottleneck: "Throughput",
  },
  {
    id: "celebrity" as const,
    label: "One celebrity with 10M followers posts",
    parameter: "Followers per user",
    writes: 10_000_000,
    note: "One post must appear in ten million timelines. The total is similar — but it lands all at once, on one key.",
    bottleneck: "Fan-out and hot keys",
  },
  {
    id: "payload" as const,
    label: "Every user uploads a 5 MB photo",
    parameter: "Payload size",
    writes: 1_000_000 * 5,
    note: "Now the bottleneck is not requests at all: it is bytes. Five terabytes of upload, whatever your request rate is.",
    bottleneck: "Bandwidth and storage",
  },
];

export function LoadParameterScene({ caption }: { caption?: string }) {
  const [shapeId, setShapeId] = useState<(typeof DEMAND_SHAPES)[number]["id"]>("even");
  const shape = DEMAND_SHAPES.find((s) => s.id === shapeId)!;
  const max = Math.max(...DEMAND_SHAPES.map((s) => s.writes));

  return (
    <SceneShell
      label="EXPLORE · 03"
      title="The same number of users, three different bottlenecks"
      caption={caption}
    >
      <div className="seg" role="group" aria-label="Demand shape">
        {DEMAND_SHAPES.map((s) => (
          <button key={s.id} type="button" aria-pressed={shapeId === s.id} onClick={() => setShapeId(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="load-param-grid">
        <div className="load-param-item">
          <span className="scene-label">THE LOAD PARAMETER</span>
          <strong>{shape.parameter}</strong>
        </div>
        <div className="load-param-item">
          <span className="scene-label">WHAT IT DRIVES</span>
          <strong>{shape.bottleneck}</strong>
        </div>
        <div className="load-param-item">
          <span className="scene-label">WORK PER EVENT</span>
          <strong>{(shape.writes / 1_000_000).toFixed(shape.writes < 10_000_000 ? 1 : 0)}M units</strong>
        </div>
      </div>

      <div className="load-bars">
        {DEMAND_SHAPES.map((s) => (
          <div key={s.id} className={`load-bar-row${s.id === shapeId ? " active" : ""}`}>
            <span>{s.label}</span>
            <span className="load-bar-track">
              <i style={{ width: `${(s.writes / max) * 100}%` }} />
            </span>
          </div>
        ))}
      </div>

      <p className="scene-note">
        <strong>{shape.bottleneck}</strong> is the bottleneck. {shape.note}
      </p>
      <p className="scene-note dim">
        A system that handles a million evenly spread users can still collapse on one user with ten million followers. That is why
        &ldquo;it scales&rdquo; means nothing until you name the parameter.
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 4. latency explorer ───────────────────────── */

function percentileOf(sorted: number[], p: number): number {
  const rank = Math.ceil(p * sorted.length);
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))] ?? 0;
}

export function LatencyExplorer({ caption }: { caption?: string }) {
  const [slowCount, setSlowCount] = useState(1);
  const [headline, setHeadline] = useState<"mean" | "p99">("mean");

  const samples = useMemo(() => {
    const list: number[] = [];
    for (let i = 0; i < 100 - slowCount; i++) list.push(10);
    if (slowCount >= 1) list.push(120);
    for (let i = 1; i < slowCount; i++) list.push(800);
    return list.sort((a, b) => a - b);
  }, [slowCount]);

  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const p50 = percentileOf(samples, 0.5);
  const p95 = percentileOf(samples, 0.95);
  const p99 = percentileOf(samples, 0.99);
  const max = samples[samples.length - 1] ?? 0;

  const bucket = (ms: number) => (ms <= 10 ? "fast" : ms <= 120 ? "slow" : "verySlow");
  const counts = samples.reduce(
    (acc, ms) => {
      acc[bucket(ms)]++;
      return acc;
    },
    { fast: 0, slow: 0, verySlow: 0 },
  );

  return (
    <SceneShell
      label="EXPLORE · 04"
      title="One sample of 100 requests — what does the dashboard show?"
      caption={caption}
    >
      <div className="lat-hist" aria-label="Latency histogram">
        {[
          { key: "fast", label: "≤ 10 ms", count: counts.fast, color: "#4fe0c0" },
          { key: "slow", label: "120 ms", count: counts.slow, color: "#f5b76a" },
          { key: "verySlow", label: "800 ms", count: counts.verySlow, color: "#f0819c" },
        ].map((row) => (
          <div key={row.key} className="lat-hist-row">
            <span className="lat-hist-label">{row.label}</span>
            <span className="lat-hist-track">
              <i style={{ width: `${Math.max(1.5, (row.count / 100) * 100)}%`, background: row.color }} />
            </span>
            <span className="lat-hist-count">{row.count}</span>
          </div>
        ))}
      </div>

      <div className="seg" role="group" aria-label="Headline metric">
        <button type="button" aria-pressed={headline === "mean"} onClick={() => setHeadline("mean")}>
          Dashboard shows the mean
        </button>
        <button type="button" aria-pressed={headline === "p99"} onClick={() => setHeadline("p99")}>
          Dashboard shows p99
        </button>
      </div>

      <div className={`lat-headline ${headline === "mean" ? "quiet" : "loud"}`} aria-live="polite">
        <span className="scene-label">{headline === "mean" ? "MEAN RESPONSE TIME" : "p99 RESPONSE TIME"}</span>
        <strong>{headline === "mean" ? `${mean.toFixed(0)} ms` : `${p99} ms`}</strong>
        <small>
          {headline === "mean"
            ? `A dashboard showing ${mean.toFixed(0)} ms looks healthy. ${slowCount} customer${slowCount === 1 ? "" : "s"} waited 120 ms or more — and the mean barely notices.`
            : `p99 says: 99% of requests were faster than ${p99} ms. One request in a hundred was slower. That is the number your slowest customer feels.`}
        </small>
      </div>

      <div className="lat-percentiles">
        {[
          ["p50", p50],
          ["p95", p95],
          ["p99", p99],
          ["max", max],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <small>{label}</small>
            <strong>{value} ms</strong>
          </div>
        ))}
      </div>

      <label className="quest-slider">
        <span>
          Requests slower than 10 ms
          <output>{slowCount} of 100</output>
        </span>
        <input
          type="range"
          min={0}
          max={5}
          step={1}
          value={slowCount}
          onChange={(e) => setSlowCount(Number(e.target.value))}
          aria-label="Number of slow requests out of 100"
        />
      </label>

      <p className="scene-note dim">
        Nearest-rank percentile: sort the samples, take the value at rank ⌈p × n⌉. With n = 100 and p = 0.99 that is the 99th value —
        the single worst sample is p100, not p99.
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 5. fan-out tail amplification ───────────────────────── */

export function FanoutTimeline({ caption }: { caption?: string }) {
  const [shards, setShards] = useState(20);
  const [slowPct, setSlowPct] = useState(1);
  const [run, setRun] = useState(0);

  const q = slowPct / 100;
  const probability = 1 - Math.pow(1 - q, shards);

  const outcome = useMemo(() => {
    const rand = prng(1337 + run * 97 + shards * 13 + slowPct * 7);
    const values: boolean[] = [];
    for (let i = 0; i < shards; i++) values.push(rand() < q);
    return { values, slow: values.filter(Boolean).length, waitedMs: values.some(Boolean) ? 800 : 10 };
  }, [run, shards, q]);

  const anySlow = outcome.slow > 0;

  return (
    <SceneShell
      label="EXPLORE · 05"
      title="A slow shard becomes a slow user request"
      caption={caption}
    >
      <div className="fanout-readout">
        <div>
          <span className="scene-label">CHANCE AT LEAST ONE SHARD IS SLOW</span>
          <strong className="fanout-big">{(probability * 100).toFixed(probability < 0.1 ? 1 : 0)}%</strong>
          <small>
            P = 1 − (1 − q)<sup>N</sup> = 1 − (1 − {q.toFixed(2)})<sup>{shards}</sup>
          </small>
        </div>
        <div className={`fanout-outcome ${anySlow ? "slow" : "fast"}`}>
          <span className="scene-label">THIS REQUEST WAITED</span>
          <strong>{outcome.waitedMs} ms</strong>
          <small>{anySlow ? `${outcome.slow} of ${shards} shards was slow — the user waits for the slowest.` : `All ${shards} shards answered fast.`}</small>
        </div>
      </div>

      <div className="fanout-grid" role="img" aria-label={`${shards} shards, ${outcome.slow} slow`}>
        {outcome.values.map((slow, i) => (
          <span key={i} className={`fanout-dot ${slow ? "slow" : "fast"}`} style={{ animationDelay: `${Math.min(i * 14, 320)}ms` }} />
        ))}
      </div>

      <div className="fanout-controls">
        <label className="quest-slider">
          <span>
            Shards per request
            <output>{shards}</output>
          </span>
          <input type="range" min={1} max={100} step={1} value={shards} onChange={(e) => setShards(Number(e.target.value))} aria-label="Shards per request" />
        </label>
        <label className="quest-slider">
          <span>
            Each shard is slow
            <output>{slowPct}% of the time</output>
          </span>
          <input type="range" min={0.5} max={5} step={0.5} value={slowPct} onChange={(e) => setSlowPct(Number(e.target.value))} aria-label="Percent of shards that are slow" />
        </label>
      </div>

      <button type="button" className="button secondary" onClick={() => setRun((r) => r + 1)}>
        <Zap size={14} /> Fire a new request
      </button>

      <p className="scene-note">
        {probability > 0.5
          ? `At ${shards} shards, more than half of all user requests hit at least one slow shard. The shards are 99% healthy — the user experience is a coin flip.`
          : `Tail risk grows with fan-out. Double the shards and you more than double the chance of waiting.`}
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 6. mod N vs ring (a taster) ───────────────────────── */

const HASH_KEYS = Array.from({ length: 24 }, (_, i) => `user-${i + 1}`);

function ownerMod(keys: string[], n: number): number[] {
  return keys.map((k) => fnv1a(k) % n);
}

export function HashSpread({ caption }: { caption?: string }) {
  const [nodes, setNodes] = useState(4);
  const [scheme, setScheme] = useState<"ring" | "mod">("mod");

  const before = useMemo(() => ownerMod(HASH_KEYS, nodes), [nodes]);
  const after = useMemo(() => ownerMod(HASH_KEYS, nodes + 1), [nodes]);
  const moved = before.filter((o, i) => o !== after[i]).length;

  // For the ring, a key moves only if it falls into the new node's arc, so
  // about 1/(N+1) move. We show that with the same corpus.
  const ringMoved = Math.round(HASH_KEYS.length / (nodes + 1));

  const shown = scheme === "mod" ? moved : ringMoved;

  return (
    <SceneShell
      label="EXPLORE · 06"
      title="Adding one server: how many keys move?"
      caption={caption}
    >
      <div className="seg" role="group" aria-label="Placement scheme">
        <button type="button" aria-pressed={scheme === "mod"} onClick={() => setScheme("mod")}>
          hash(key) mod N
        </button>
        <button type="button" aria-pressed={scheme === "ring"} onClick={() => setScheme("ring")}>
          Consistent-hashing ring
        </button>
      </div>

      <div className="hash-nodes" aria-hidden="true">
        {Array.from({ length: nodes + 1 }, (_, i) => (
          <div key={i} className={`hash-node${i === nodes ? " new" : ""}`}>
            <span>{i === nodes ? `n${nodes + 1} (new)` : `n${i + 1}`}</span>
            <div className="hash-keys">
              {HASH_KEYS.map((k, ki) => {
                const was = (scheme === "mod" ? before[ki] : ki % nodes) === i;
                const is = (scheme === "mod" ? after[ki] : ki % (nodes + 1)) === i;
                if (!was && !is) return null;
                const movedKey = scheme === "mod" ? was && !is : was && !is;
                return <i key={k} className={movedKey ? "moved" : "stay"} title={movedKey ? `${k} moved` : k} />;
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="hash-stat" aria-live="polite">
        <strong>{shown} of {HASH_KEYS.length} keys move</strong>
        <small>{Math.round((shown / HASH_KEYS.length) * 100)}% · theory: mod N moves N/(N+1) ≈ {Math.round((nodes / (nodes + 1)) * 100)}%, a ring moves 1/(N+1) ≈ {Math.round((100 / (nodes + 1)))}%</small>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="button secondary" onClick={() => setNodes((n) => Math.min(9, n + 1))}>
          Add a node ({nodes} → {nodes + 1})
        </button>
        <button type="button" className="button ghost" onClick={() => setNodes(4)}>
          Reset
        </button>
      </div>

      <p className="scene-note dim">
        With modulo hashing almost every key changes owner every time the cluster size changes. A ring only hands the new node its
        own slice — the idea worth 100 virtual nodes and a whole milestone later on.
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 7. cache hit-rate explorer ───────────────────────── */

export function CacheTiers({ caption }: { caption?: string }) {
  const [capacity, setCapacity] = useState(4);
  const [bias, setBias] = useState(true);

  const trace = useMemo(() => generateOps(80, 9, 70, bias), [bias]);
  const config: CacheConfig = { ...initialCache, capacity };
  const report = useMemo(() => simulateCache(config, trace), [config, trace]);
  const reads = report.hits + report.misses;
  const storeReads = report.dbReads;

  return (
    <SceneShell
      label="EXPLORE · 07"
      title="What a cache actually removes"
      caption={caption}
    >
      <label className="quest-slider">
        <span>
          Cache capacity
          <output>{capacity} keys</output>
        </span>
        <input type="range" min={1} max={10} step={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} aria-label="Cache capacity" />
      </label>
      <div className="seg" role="group" aria-label="Access pattern">
        <button type="button" aria-pressed={bias} onClick={() => setBias(true)}>
          Skewed traffic (a few hot keys)
        </button>
        <button type="button" aria-pressed={!bias} onClick={() => setBias(false)}>
          Uniform traffic
        </button>
      </div>

      <div className="cache-readout">
        <div className="cache-readout-item">
          <span className="scene-label">HIT RATE</span>
          <strong>{Math.round(report.hitRate * 100)}%</strong>
        </div>
        <div className="cache-readout-item">
          <span className="scene-label">READS SERVED</span>
          <strong>{reads}</strong>
        </div>
        <div className="cache-readout-item">
          <span className="scene-label">REACHED THE DATABASE</span>
          <strong className={storeReads > reads * 0.5 ? "warn" : ""}>{storeReads}</strong>
        </div>
      </div>

      <div className="cache-bars" aria-hidden="true">
        <div className="cache-bar">
          <span>From cache</span>
          <i style={{ width: `${report.hitRate * 100}%`, background: "#4fe0c0" }} />
          <b>{report.hits}</b>
        </div>
        <div className="cache-bar">
          <span>From database</span>
          <i style={{ width: `${(1 - report.hitRate) * 100}%`, background: "#f5b76a" }} />
          <b>{report.misses}</b>
        </div>
      </div>

      <p className="scene-note">
        {bias
          ? `Skewed traffic is what makes caching work: a small hot set serves most requests. At capacity ${capacity}, ${Math.round(report.hitRate * 100)}% of reads never reach the database.`
          : `With uniform traffic every key is equally likely, so the cache only helps by the fraction of the working set it can hold — ${Math.round(report.hitRate * 100)}% here. Caching is a bet on skew.`}
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 8. the nines ledger ───────────────────────── */

export function NinesLedger({ caption }: { caption?: string }) {
  const [nines, setNines] = useState(3);
  const pct = 100 - Math.pow(10, 2 - nines);
  const minutesPerYear = (1 - pct / 100) * 365 * 24 * 60;
  const minsPerDay = (1 - pct / 100) * 24 * 60;
  const minsPerMonth = (1 - pct / 100) * 30 * 24 * 60;

  const fmt = (minutes: number) => {
    if (minutes >= 60 * 24) return `${(minutes / (60 * 24)).toFixed(1)} days`;
    if (minutes >= 60) return `${(minutes / 60).toFixed(1)} hours`;
    if (minutes >= 1) return `${minutes.toFixed(1)} minutes`;
    return `${(minutes * 60).toFixed(1)} seconds`;
  };

  return (
    <SceneShell label="EXPLORE · 08" title="What each nine costs you in downtime" caption={caption}>
      <label className="quest-slider">
        <span>
          Availability target
          <output>{pct.toFixed(nines > 3 ? 3 : 1)}%</output>
        </span>
        <input type="range" min={2} max={6} step={1} value={nines} onChange={(e) => setNines(Number(e.target.value))} aria-label="Number of nines of availability" />
      </label>

      <div className="nines-grid">
        <div>
          <span className="scene-label">PER YEAR</span>
          <strong>{fmt(minutesPerYear)}</strong>
        </div>
        <div>
          <span className="scene-label">PER MONTH</span>
          <strong>{fmt(minsPerMonth)}</strong>
        </div>
        <div>
          <span className="scene-label">PER DAY</span>
          <strong>{fmt(minsPerDay)}</strong>
        </div>
      </div>

      <div className="nines-scale" aria-hidden="true">
        {[2, 3, 4, 5, 6].map((n) => (
          <div key={n} className={`nines-step${n <= nines ? " on" : ""}`} style={{ height: `${18 + (n - 2) * 14}%` }}>
            <span>{n}9</span>
          </div>
        ))}
      </div>

      <p className="scene-note">
        {nines <= 3
          ? "Two nines is a hobby project. Three nines is a single well-run server with backups. Each extra nine multiplies the engineering."
          : nines === 4
            ? "Four nines buys you about an hour of downtime a week — and it starts to require redundancy everywhere, plus tested failover."
            : "At five nines and beyond, you cannot take a machine down to fix it. Every deploy must be a rolling, reversible change."}
      </p>
    </SceneShell>
  );
}

/* ───────────────────────── 9. replication topology cards ───────────────────────── */

const TOPOLOGIES = [
  {
    id: "single",
    title: "Single-leader",
    writes: "All writes go to one leader; followers replay its log.",
    reads: "Reads fan out to any follower — possibly stale.",
    conflicts: "None: there is one order, decided by the leader.",
    good: "Most applications. The default choice.",
    cost: "Leader outage pauses writes until failover.",
  },
  {
    id: "multi",
    title: "Multi-leader",
    writes: "Several nodes accept writes and replicate to each other.",
    reads: "Any leader can serve reads locally.",
    conflicts: "Real conflicts. Resolved by last-write-wins, version vectors, or application rules.",
    good: "Multi-region writes, offline-capable clients.",
    cost: "Conflict resolution leaks into every feature.",
  },
  {
    id: "leaderless",
    title: "Leaderless (quorum)",
    writes: "The client writes to W replicas; a write succeeds when W acknowledge.",
    reads: "The client reads from R replicas and picks the newest version.",
    conflicts: "Concurrent versions exist; readers or a background process reconcile them.",
    good: "High write availability, no failover step.",
    cost: "You must reason about R + W > N and read repair.",
  },
];

export function ReplicationCards({ caption }: { caption?: string }) {
  const [picked, setPicked] = useState<string | null>(null);
  const active = TOPOLOGIES.find((t) => t.id === picked);

  return (
    <SceneShell label="EXPLORE · 09" title="Pick a replication topology" caption={caption}>
      <div className="topo-cards">
        {TOPOLOGIES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`topo-card${picked === t.id ? " active" : ""}`}
            aria-pressed={picked === t.id}
            onClick={() => setPicked(t.id)}
          >
            <span className="scene-label">{t.id.toUpperCase()}</span>
            <strong>{t.title}</strong>
            <small>{t.good}</small>
          </button>
        ))}
      </div>

      {active ? (
        <div className="topo-detail" aria-live="polite">
          <dl className="inspect-grid">
            <div>
              <dt>Writes</dt>
              <dd>{active.writes}</dd>
            </div>
            <div>
              <dt>Reads</dt>
              <dd>{active.reads}</dd>
            </div>
            <div>
              <dt>Conflicts</dt>
              <dd>{active.conflicts}</dd>
            </div>
            <div>
              <dt>The price you pay</dt>
              <dd>{active.cost}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="scene-note dim">Choose a topology to see what it buys and what it costs.</p>
      )}
    </SceneShell>
  );
}

/* ───────────────────────── 10. consensus majority ───────────────────────── */

export function ConsensusMajority({ caption }: { caption?: string }) {
  const [isolated, setIsolated] = useState<Set<number>>(new Set());
  const voters = [0, 1, 2, 3, 4];
  const reachable = voters.filter((v) => !isolated.has(v)).length;
  const hasMajority = reachable >= 3;

  const toggle = (v: number) =>
    setIsolated((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });

  return (
    <SceneShell
      label="EXPLORE · 10"
      title="Five voters: click to cut them off from the network"
      caption={caption}
    >
      <div className="vote-grid">
        {voters.map((v) => (
          <button
            key={v}
            type="button"
            className={`vote-node${isolated.has(v) ? " isolated" : " reachable"}`}
            aria-pressed={isolated.has(v)}
            onClick={() => toggle(v)}
          >
            <span>V{v + 1}</span>
            <small>{isolated.has(v) ? "isolated" : "reachable"}</small>
          </button>
        ))}
      </div>

      <div className={`vote-verdict ${hasMajority ? "ok" : "bad"}`} aria-live="polite">
        <strong>{reachable} of 5 can talk to each other</strong>
        <p>
          {hasMajority
            ? `A majority (3) is reachable, so they can elect a leader and commit writes. The ${isolated.size} isolated node${isolated.size === 1 ? "" : "s"} can still accept client writes — they will never commit, and will be overwritten when the network heals.`
            : `Only ${reachable} reachable: no majority. Nobody can commit, and the cluster stops accepting writes. This is the safe failure — refusing to write beats two nodes each claiming to be the leader.`}
        </p>
      </div>

      <p className="scene-note dim">
        Five voters, majority 3. Losing two nodes leaves exactly 3 — still a majority. Losing three leaves 2 — no leader, no
        commits. This is why consensus clusters are odd-sized.
      </p>
    </SceneShell>
  );
}
