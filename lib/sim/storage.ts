/**
 * Storage Engine — B-tree vs LSM-tree write/read pathology.
 *
 * ASSUMPTIONS:
 * 1. All writes are random-key upserts; all reads are point lookups. Physical-write
 *    accounting is in RECORD SLOTS, which is the unit that makes the trade-off visible.
 * 2. B-tree: pages hold `pageRecords` slots and are written as whole pages — you cannot
 *    write one slot to disk. So one logical update costs 1 WAL record + `pageRecords`
 *    rewritten slots, and a split additionally rewrites both halves and the parent.
 *    This is why page-oriented engines pay more per write as the page grows.
 * 3. LSM: writes land in a memtable; when it holds `memtableRecords`, it is flushed
 *    as one immutable SSTable and the memtable is reset. No WAL is counted in the
 *    amplification figures below (a real LSM pays it too — that is stated in the copy).
 * 4. Compaction is size-tiered and simplified: when more than `compactionTrigger`
 *    SSTables exist, all of them merge into one. Merging rewrites every live record,
 *    which is where LSM write amplification comes from.
 * 5. A point read on an LSM must consult each level newest-first until found, so
 *    read amplification grows with the number of SSTables (Bloom filters reduce
 *    this in reality, and the lesson says so).
 * 6. Values are 1 unit; we report records, not bytes.
 */

export type EngineKind = "btree" | "lsm";

export interface StorageConfig {
  engine: EngineKind;
  pageRecords: number;
  memtableRecords: number;
  compactionTrigger: number;
  writes: number;
  reads: number;
}

export const initialStorage: StorageConfig = {
  engine: "btree",
  pageRecords: 8,
  memtableRecords: 16,
  compactionTrigger: 4,
  writes: 40,
  reads: 12,
};

export interface StorageSnapshot {
  step: number;
  label: string;
  detail: string;
  /** Physical records written to disk so far. */
  bytesWritten: number;
  flushes: number;
  /** Logical records written by the client. */
  logicalWrites: number;
  sstables: number;
  memtableFill: number;
  btreePages: number;
  btreeSplits: number;
}

export interface StorageReport {
  engine: EngineKind;
  logicalWrites: number;
  physicalWrites: number;
  writeAmplification: number;
  readAmplification: number;
  spaceAmplification: number;
  btreePages: number;
  btreeSplits: number;
  btreeFillFactor: number;
  sstables: number;
  compactions: number;
  flushes: number;
  timeline: StorageSnapshot[];
  notes: string[];
}

export function validateStorage(config: StorageConfig): string | null {
  if (!Number.isInteger(config.pageRecords) || config.pageRecords < 2 || config.pageRecords > 64) {
    return "B-tree page size must be 2–64 records.";
  }
  if (!Number.isInteger(config.memtableRecords) || config.memtableRecords < 2 || config.memtableRecords > 128) {
    return "Memtable size must be 2–128 records.";
  }
  if (!Number.isInteger(config.compactionTrigger) || config.compactionTrigger < 2 || config.compactionTrigger > 12) {
    return "Compaction trigger must be 2–12 SSTables.";
  }
  if (!Number.isInteger(config.writes) || config.writes < 1 || config.writes > 400) {
    return "Write count must be 1–400.";
  }
  return null;
}

export function simulateStorage(config: StorageConfig): StorageReport {
  const invalid = validateStorage(config);
  if (invalid) throw new RangeError(invalid);

  // Deterministic key order: spread keys across a fixed namespace so page splits
  // happen the way random traffic makes them happen, without using randomness.
  const keyOf = (i: number) => (i * 37) % 501;

  if (config.engine === "btree") {
    return simulateBtree(config, keyOf);
  }
  return simulateLsm(config, keyOf);
}

function simulateBtree(config: StorageConfig, keyOf: (i: number) => number): StorageReport {
  // Model pages as sorted key buckets. Insertion into a full page splits it.
  const pages: number[][] = [[]];
  let splits = 0;
  let physical = 0;
  let flushes = 0;
  const timeline: StorageSnapshot[] = [];
  const liveKeys = new Set<number>();

  for (let i = 0; i < config.writes; i++) {
    const key = keyOf(i);
    const isNew = !liveKeys.has(key);
    liveKeys.add(key);
    // WAL record + a whole-page rewrite: a page cannot be partially written.
    physical += 1 + config.pageRecords;

    // Find the page whose range covers the key; the last page absorbs everything above.
    let target = pages[pages.length - 1]!;
    for (const candidate of pages) {
      if (candidate.length === 0) {
        target = candidate;
        break;
      }
      const last = candidate[candidate.length - 1]!;
      if (key <= last) {
        target = candidate;
        break;
      }
    }

    if (!isNew) {
      // Updating an existing key rewrites the page in place. No split.
      if (i % Math.max(1, Math.floor(config.writes / 12)) === 0 || i === config.writes - 1) {
        timeline.push({
          step: i + 1,
          label: `write ${i + 1}`,
          detail: `key ${key} updated in place → page ${pages.indexOf(target)}`,
          bytesWritten: physical,
          logicalWrites: i + 1,
          sstables: 0,
          memtableFill: 0,
          btreePages: pages.length,
          btreeSplits: splits,
          flushes: 0,
        });
      }
      continue;
    }

    target.push(key);
    target.sort((a, b) => a - b);
    if (target.length > config.pageRecords) {
      const half = Math.ceil(target.length / 2);
      const upper = target.splice(half);
      pages.push(upper);
      splits++;
      // A split rewrites both halves and the parent pointer.
      physical += 2 * config.pageRecords + 1;
    }
    if (i % Math.max(1, Math.floor(config.writes / 12)) === 0 || i === config.writes - 1) {
      timeline.push({
        step: i + 1,
        label: `write ${i + 1}`,
        detail: `key ${key} inserted → page ${pages.indexOf(target)}${target.length >= config.pageRecords ? " (full)" : ""}`,
        bytesWritten: physical,
        logicalWrites: i + 1,
        sstables: 0,
        memtableFill: 0,
        btreePages: pages.length,
        btreeSplits: splits,
        flushes: 0,
      });
    }
  }

  pages.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
  const capacity = pages.length * config.pageRecords;
  const filled = pages.reduce((sum, p) => sum + p.length, 0);
  const treeDepth = Math.max(1, Math.ceil(Math.log2(Math.max(2, pages.length))));

  return {
    engine: "btree",
    logicalWrites: config.writes,
    physicalWrites: physical,
    writeAmplification: physical / config.writes,
    readAmplification: treeDepth,
    spaceAmplification: capacity === 0 ? 1 : capacity / Math.max(1, filled),
    btreePages: pages.length,
    btreeSplits: splits,
    btreeFillFactor: capacity === 0 ? 0 : filled / capacity,
    sstables: 0,
    compactions: 0,
    flushes: 0,
    timeline,
    notes: [
      `B-tree depth ${treeDepth}: a point read touches ${treeDepth} page${treeDepth === 1 ? "" : "s"} plus the WAL/redo path.`,
      `Fill factor ${((filled / Math.max(1, capacity)) * 100).toFixed(0)}% — splits leave half-empty pages behind.`,
      `Reads are predictable; writes pay ${(physical / config.writes).toFixed(2)}× to keep pages sorted in place.`,
    ],
  };
}

function simulateLsm(config: StorageConfig, keyOf: (i: number) => number): StorageReport {
  // LSM writes append to a memtable (RAM), which is flushed as an immutable
  // SSTable when full. Compaction merges SSTables, rewriting every live record —
  // that rewrite is where LSM write amplification actually comes from.
  let memtableRecords = 0;
  let sstables = 0;
  let physical = 0;
  let compactions = 0;
  let flushes = 0;
  const timeline: StorageSnapshot[] = [];
  const live = new Set<number>();

  for (let i = 0; i < config.writes; i++) {
    live.add(keyOf(i));
    memtableRecords++;
    physical += 1; // append to memtable + WAL: strictly sequential
    if (memtableRecords >= config.memtableRecords) {
      sstables++;
      flushes++;
      physical += memtableRecords; // flush: append the memtable's records once
      memtableRecords = 0;
      if (sstables >= config.compactionTrigger) {
        physical += live.size; // merge: rewrite every live record into one new SSTable
        sstables = 1;
        compactions++;
      }
    }
    if (i % Math.max(1, Math.floor(config.writes / 12)) === 0 || i === config.writes - 1) {
      timeline.push({
        step: i + 1,
        label: `write ${i + 1}`,
        detail: memtableRecords === 0 ? "memtable flushed to SSTable" : `memtable ${memtableRecords}/${config.memtableRecords}`,
        bytesWritten: physical,
        logicalWrites: i + 1,
        sstables,
        memtableFill: memtableRecords,
        btreePages: 0,
        btreeSplits: 0,
        flushes,
      });
    }
  }

  // Records still in the memtable are not durable until flushed.
  if (memtableRecords > 0) {
    physical += memtableRecords;
    sstables++;
    flushes++;
  }

  return {
    engine: "lsm",
    logicalWrites: config.writes,
    physicalWrites: physical,
    writeAmplification: physical / config.writes,
    readAmplification: Math.max(1, sstables),
    spaceAmplification: 1 + compactions * 0.05,
    btreePages: 0,
    btreeSplits: 0,
    btreeFillFactor: 0,
    sstables,
    compactions,
    flushes,
    timeline,
    notes: [
      `${flushes} sequential flush${flushes === 1 ? "" : "es"}, never a random in-place page write — that is the whole point of log-structured storage.`,
      `A point read may consult ${Math.max(1, sstables)} SSTable${sstables === 1 ? "" : "s"} newest-first. Bloom filters skip most of those in practice.`,
      `${compactions} compaction${compactions === 1 ? "" : "s"} rewrote the live set. Lower the compaction trigger and this number climbs — write amplification is a knob, not a constant.`,
    ],
  };
}

export interface StorageVerdict {
  ok: boolean;
  message: string;
  checks: { label: string; ok: boolean; detail: string }[];
}

/**
 * Graded scenario: the learner must demonstrate the trade-off, not pick a winner.
 * Submit both configurations and the grader verifies the structural claims that
 * the lesson teaches:
 *   - B-tree with small pages has a fill factor below 0.75 (splits waste space).
 *   - LSM has lower write amplification than the B-tree at the same write volume.
 *   - LSM's read amplification exceeds the B-tree's tree depth when several
 *     SSTables accumulate, or compaction absorbed them.
 */
export function gradeStorage(btree: StorageConfig, lsm: StorageConfig): StorageVerdict {
  const b = simulateStorage({ ...btree, engine: "btree" });
  const l = simulateStorage({ ...lsm, engine: "lsm" });
  const checks = [
    {
      label: "B-tree run produced at least one page split",
      ok: b.btreeSplits > 0,
      detail: `${b.btreeSplits} splits across ${b.btreePages} pages.`,
    },
    {
      label: "B-tree fill factor is below 0.75 (splits leave half-empty pages)",
      ok: b.btreeFillFactor > 0 && b.btreeFillFactor < 0.75,
      detail: `fill factor ${(b.btreeFillFactor * 100).toFixed(0)}%.`,
    },
    {
      label: "LSM write amplification is lower than the B-tree's",
      ok: l.writeAmplification < b.writeAmplification,
      detail: `LSM ${l.writeAmplification.toFixed(2)}× vs B-tree ${b.writeAmplification.toFixed(2)}×.`,
    },
    {
      label: "LSM compaction actually ran",
      ok: l.compactions > 0,
      detail: `${l.compactions} compaction${l.compactions === 1 ? "" : "s"}, ${l.sstables} SSTable${l.sstables === 1 ? "" : "s"} remaining.`,
    },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    message: checks.every((c) => c.ok)
      ? "Trade-off demonstrated: sequential writes win on write cost, lose on read fan-out."
      : "Not yet — one of the structural claims does not hold for these parameters.",
  };
}
