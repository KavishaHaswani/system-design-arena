/**
 * Caching — one cache in front of one durable store, replayed over an append-only
 * operation trace. This is the most auditable simulator in the set: every metric
 * can be traced to a single line in the operation log.
 *
 * ASSUMPTIONS:
 * 1. Single-threaded, sequential execution. There is no concurrency, so the
 *    classic cache-aside invalidation race cannot occur *inside* this model. The
 *    lesson covers that race explicitly and the lab warns about it.
 * 2. One cache node. There is no consistent-hashing tier here (that is a separate
 *    simulator), so no cross-node fan-out on a miss is modelled.
 * 3. Stores are versioned per key. A read is STALE when the cached version is
 *    older than the newest version ever written for that key.
 * 4. "Crash" discards every dirty entry. Dirty eviction, by contrast, flushes
 *    synchronously before evicting — a choice that makes write-behind hazards
 *    visible instead of hiding them behind luck.
 * 5. No TTL expiry is modelled; invalidation is explicit. TTL is discussed in the
 *    lesson as a bound, not a correctness proof.
 */

export type Eviction = "lru" | "lfu" | "fifo";
export type WriteStrategy = "aside" | "through" | "behind";

export interface CacheConfig {
  capacity: number;
  eviction: Eviction;
  strategy: WriteStrategy;
  invalidateOnWrite: boolean;
}

export const initialCache: CacheConfig = {
  capacity: 3,
  eviction: "lru",
  strategy: "aside",
  invalidateOnWrite: true,
};

export type CacheOp =
  | { kind: "read"; key: string }
  | { kind: "write"; key: string }
  | { kind: "flush" }
  | { kind: "invalidate" }
  | { kind: "crash" };

export interface CacheEvent {
  tick: number;
  op: CacheOp["kind"];
  key?: string;
  note: string;
  severity: "info" | "warn" | "error";
}

interface Slot {
  version: number;
  insertedAt: number;
  usedAt: number;
  accesses: number;
  dirty: boolean;
}

export interface CacheReport {
  hits: number;
  misses: number;
  hitRate: number;
  dbReads: number;
  dbWrites: number;
  staleReads: number;
  lostWrites: number;
  events: CacheEvent[];
  resident: string[];
  /** Durable store contents after the trace, as key → version. */
  durable: Record<string, number>;
}

export function validateCache(config: CacheConfig): string | null {
  if (!Number.isInteger(config.capacity) || config.capacity < 0 || config.capacity > 10) {
    return "Capacity must be a whole number between 0 (bypass) and 10.";
  }
  return null;
}

export function simulateCache(config: CacheConfig, trace: readonly CacheOp[]): CacheReport {
  const invalid = validateCache(config);
  if (invalid) throw new RangeError(invalid);

  const durable = new Map<string, number>();
  const latest = new Map<string, number>();
  const cache = new Map<string, Slot>();
  const events: CacheEvent[] = [];
  let hits = 0;
  let misses = 0;
  let dbReads = 0;
  let dbWrites = 0;
  let staleReads = 0;
  let lostWrites = 0;

  const persist = (key: string, version: number) => {
    durable.set(key, version);
    dbWrites++;
  };

  const flushDirty = (tick: number) => {
    let flushed = 0;
    for (const [key, slot] of cache) {
      if (slot.dirty) {
        persist(key, slot.version);
        slot.dirty = false;
        flushed++;
      }
    }
    if (flushed > 0) {
      events.push({ tick, op: "flush", note: `persisted ${flushed} dirty ${flushed === 1 ? "entry" : "entries"}`, severity: "info" });
    }
  };

  const evictIfNeeded = (tick: number) => {
    if (cache.size < config.capacity) return;
    const score = (slot: Slot) =>
      config.eviction === "lfu" ? slot.accesses : config.eviction === "fifo" ? slot.insertedAt : slot.usedAt;
    const victim = [...cache.entries()].sort((a, b) => score(a[1]) - score(b[1]) || a[1].insertedAt - b[1].insertedAt)[0];
    if (!victim) return;
    const [key, slot] = victim;
    cache.delete(key);
    if (slot.dirty) {
      persist(key, slot.version);
      events.push({ tick, op: "write", key, note: `evicted dirty entry → flushed v${slot.version} to store`, severity: "warn" });
    } else {
      events.push({ tick, op: "read", key, note: `${config.eviction.toUpperCase()} evicted key ${key}`, severity: "info" });
    }
  };

  const put = (key: string, version: number, tick: number, dirty: boolean) => {
    if (config.capacity === 0) return;
    const existing = cache.get(key);
    if (!existing) evictIfNeeded(tick);
    cache.set(key, {
      version,
      dirty,
      insertedAt: existing?.insertedAt ?? tick,
      usedAt: tick,
      accesses: (existing?.accesses ?? 0) + 1,
    });
  };

  trace.forEach((op, tick) => {
    if (op.kind === "flush") {
      flushDirty(tick);
      return;
    }
    if (op.kind === "invalidate") {
      flushDirty(tick);
      const count = cache.size;
      cache.clear();
      events.push({ tick, op: "invalidate", note: `flushed then dropped ${count} cached ${count === 1 ? "entry" : "entries"}`, severity: "info" });
      return;
    }
    if (op.kind === "crash") {
      const dirtyKeys = [...cache.entries()].filter(([, slot]) => slot.dirty);
      lostWrites += dirtyKeys.length;
      cache.clear();
      events.push({
        tick,
        op: "crash",
        note: dirtyKeys.length
          ? `cache lost — ${dirtyKeys.length} dirty ${dirtyKeys.length === 1 ? "write" : "writes"} never reached the store (${dirtyKeys.map(([k]) => k).join(", ")})`
          : "cache lost — no dirty writes were in flight",
        severity: dirtyKeys.length ? "error" : "warn",
      });
      return;
    }

    const { key } = op;
    if (op.kind === "write") {
      const version = (latest.get(key) ?? 0) + 1;
      latest.set(key, version);
      if (config.strategy !== "behind") persist(key, version);
      if (config.strategy === "aside") {
        if (config.invalidateOnWrite) {
          const existed = cache.delete(key);
          events.push({ tick, op: "write", key, note: `wrote v${version} to store${existed ? " and invalidated cache" : ""}`, severity: "info" });
        } else {
          events.push({ tick, op: "write", key, note: `wrote v${version} to store, cache left untouched`, severity: "warn" });
        }
        return;
      }
      put(key, version, tick, config.strategy === "behind");
      events.push({
        tick,
        op: "write",
        key,
        note: config.strategy === "through"
          ? `wrote v${version} through to store before acknowledging`
          : `acknowledged v${version} from cache — store still has v${durable.get(key) ?? 0}`,
        severity: config.strategy === "behind" ? "warn" : "info",
      });
      return;
    }

    const slot = cache.get(key);
    let version: number;
    if (slot) {
      hits++;
      slot.usedAt = tick;
      slot.accesses++;
      version = slot.version;
      events.push({ tick, op: "read", key, note: `hit · v${version}`, severity: "info" });
    } else {
      misses++;
      dbReads++;
      version = durable.get(key) ?? 0;
      put(key, version, tick, false);
      events.push({ tick, op: "read", key, note: `miss · read v${version} from store and populated cache`, severity: "info" });
    }

    const newest = latest.get(key) ?? 0;
    if (version < newest) {
      staleReads++;
      events.push({ tick, op: "read", key, note: `served v${version} while v${newest} was already acknowledged — STALE`, severity: "error" });
    }
  });

  return {
    hits,
    misses,
    hitRate: hits + misses === 0 ? 0 : hits / (hits + misses),
    dbReads,
    dbWrites,
    staleReads,
    lostWrites,
    events,
    resident: [...cache.keys()],
    durable: Object.fromEntries(durable),
  };
}

/** Deterministic Zipf-ish workload used by the "generate operations" button. */
export function generateOps(count: number, seed: number, readPercent: number, hotKeyBias: boolean): CacheOp[] {
  const keys = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const ops: CacheOp[] = [];
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    state ^= state >>> 12;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const roll = next();
    const pick = next();
    const index = hotKeyBias && pick < 0.7
      ? 0
      : Math.min(keys.length - 1, Math.floor(pick * keys.length));
    const key = keys[index] ?? "A";
    ops.push({ kind: roll * 100 < readPercent ? "read" : "write", key });
  }
  return ops;
}

export interface CacheVerdict {
  ok: boolean;
  message: string;
}

/**
 * Graded scenario. The grader replays a fixed trace that includes a crash:
 * read A → write A → read A → crash → read A.
 * Requirements: no stale read, at most two store reads, no lost acknowledged writes.
 */
export function gradeCache(config: CacheConfig): CacheVerdict {
  const trace: CacheOp[] = [
    { kind: "read", key: "A" },
    { kind: "write", key: "A" },
    { kind: "read", key: "A" },
    { kind: "crash" },
    { kind: "read", key: "A" },
  ];
  const report = simulateCache(config, trace);
  const problems: string[] = [];
  if (config.capacity === 0) problems.push("cache bypassed — every read reaches the store");
  if (report.dbReads > 2) problems.push(`${report.dbReads} store reads (limit 2)`);
  if (report.staleReads > 0) problems.push(`${report.staleReads} stale reads`);
  if (report.lostWrites > 0) problems.push(`${report.lostWrites} acknowledged writes lost on crash`);
  return {
    ok: problems.length === 0,
    message: problems.length
      ? `Crash replay fails: ${problems.join(", ")}.`
      : `Crash replay passes: ${report.dbReads}/2 store reads, no stale reads, no lost writes.`,
  };
}
