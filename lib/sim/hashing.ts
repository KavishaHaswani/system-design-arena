/**
 * Consistent Hashing — ring construction, key placement, and movement accounting.
 * Backs both the Simulator Lab and the Phase 2 Milestone 1 checkpoint.
 *
 * ASSUMPTIONS:
 * 1. Keys and nodes are hashed with FNV-1a into a 32-bit space, mapped to [0, 1).
 *    Real systems use MD5/SHA-1/xxHash with 64-bit or 128-bit rings; the movement
 *    *statistics* are what transfer, not the exact numbers.
 * 2. Ownership is clockwise: a key belongs to the first vnode at or after its
 *    position, wrapping around the ring.
 * 3. Virtual nodes are named `node#i` and hashed independently, which spreads a
 *    node's ownership across the ring — this is exactly how real systems do it.
 * 4. Modulo hashing uses the same key hash, so both schemes see identical keys.
 *
 * The classic results this engine lets a learner verify:
 *   - mod N → mod N+1 remaps ~N/(N+1) of keys (approaching 100% as N grows).
 *   - consistent hashing moves ~1/(N+1) of keys when adding one node, and those
 *     keys move *only* to the new node.
 *   - virtual nodes shrink the standard deviation of per-node key share.
 */

import { fnv1a } from "./random";

export function hashKey(key: string): number {
  return fnv1a(key) / 4294967296;
}

export interface RingNode {
  id: string;
  vnodes: number;
}

export interface RingPoint {
  /** Position on the unit ring, in [0, 1). */
  position: number;
  nodeId: string;
  vnode: number;
}

export interface Ring {
  points: RingPoint[];
  nodes: string[];
}

export function buildRing(nodes: readonly RingNode[]): Ring {
  const points: RingPoint[] = [];
  for (const node of nodes) {
    for (let v = 0; v < node.vnodes; v++) {
      points.push({ position: hashKey(`${node.id}#${v}`), nodeId: node.id, vnode: v });
    }
  }
  points.sort((a, b) => a.position - b.position || a.nodeId.localeCompare(b.nodeId));
  return { points, nodes: nodes.map((n) => n.id) };
}

export function ringOwner(ring: Ring, key: string): string | null {
  if (ring.points.length === 0) return null;
  const position = hashKey(key);
  let low = 0;
  let high = ring.points.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const point = ring.points[mid];
    if (point && point.position >= position) {
      found = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  const point = ring.points[found === -1 ? 0 : found];
  return point ? point.nodeId : null;
}



/**
 * Classic `hash(key) % N` partitioning — the baseline consistent hashing replaces.
 * Uses the integer hash directly (not a unit-position floor), because that is the
 * scheme whose movement cost the syllabus asks the learner to compute.
 */
export function moduloOwner(key: string, nodeCount: number): string {
  return `n${fnv1a(key) % nodeCount}`;
}

/** Build a reproducible corpus of keys. */
export function keyCorpus(count: number, prefix = "img"): string[] {
  return Array.from({ length: count }, (_, i) => `${prefix}/${i}`);
}

export interface Placement {
  key: string;
  owner: string;
}

export interface Distribution {
  counts: Record<string, number>;
  /** Share of keys owned by each node. */
  shares: Record<string, number>;
  mean: number;
  stdDev: number;
  /** max_share / mean_share. 1.0 is perfect balance. */
  imbalance: number;
  minShare: number;
  maxShare: number;
}

export function summarize(nodes: readonly string[], placement: readonly Placement[]): Distribution {
  const counts: Record<string, number> = {};
  for (const node of nodes) counts[node] = 0;
  for (const entry of placement) counts[entry.owner] = (counts[entry.owner] ?? 0) + 1;
  const total = Math.max(1, placement.length);
  const shares: Record<string, number> = {};
  for (const node of nodes) shares[node] = (counts[node] ?? 0) / total;
  const mean = 1 / Math.max(1, nodes.length);
  const variance = nodes.reduce((sum, node) => sum + ((shares[node] ?? 0) - mean) ** 2, 0) / Math.max(1, nodes.length);
  const stdDev = Math.sqrt(variance);
  const values = nodes.map((node) => shares[node] ?? 0);
  return {
    counts,
    shares,
    mean,
    stdDev,
    imbalance: mean === 0 ? 0 : Math.max(...values) / mean,
    minShare: Math.min(...values),
    maxShare: Math.max(...values),
  };
}

export function placeConsistent(nodes: readonly RingNode[], keys: readonly string[]): { ring: Ring; placement: Placement[] } {
  const ring = buildRing(nodes);
  return {
    ring,
    placement: keys.map((key) => ({ key, owner: ringOwner(ring, key) ?? "—" })),
  };
}

export function placeModulo(nodes: readonly string[], keys: readonly string[]): Placement[] {
  return keys.map((key) => ({ key, owner: moduloOwner(key, nodes.length) }));
}

export function movedKeys(before: readonly Placement[], after: readonly Placement[]): number {
  const map = new Map(after.map((entry) => [entry.key, entry.owner]));
  return before.filter((entry) => map.get(entry.key) !== entry.owner).length;
}

export interface MovementReport {
  total: number;
  moved: number;
  movedShare: number;
  /** Of the keys that moved, how many landed on the node that was added. */
  movedToNewNode: number;
}

export function movement(before: readonly Placement[], after: readonly Placement[], addedNode?: string): MovementReport {
  const map = new Map(after.map((entry) => [entry.key, entry.owner]));
  const moved = before.filter((entry) => map.get(entry.key) !== entry.owner);
  return {
    total: before.length,
    moved: moved.length,
    movedShare: before.length === 0 ? 0 : moved.length / before.length,
    movedToNewNode: addedNode ? moved.filter((entry) => map.get(entry.key) === addedNode).length : 0,
  };
}

export interface HashingVerdict {
  ok: boolean;
  checks: { label: string; ok: boolean; detail: string }[];
  message: string;
}

/**
 * Graded scenario, Milestone 1:
 *   8 nodes, 1000 keys. Add a ninth node.
 * Requirements:
 *   a. consistent hashing moves fewer than 20% of keys (baseline is ~11%);
 *   b. every moved key lands on the new node;
 *   c. imbalance < 1.6 at >= 100 vnodes per node (modulo is ~8x worse at 8 nodes
 *      only when the hash is adversarial — the real lesson is the movement cost);
 *   d. the same config under modulo hashing moves far more keys.
 * The learner must submit node count, vnode count, and key count, and the grader
 * recomputes from scratch.
 */
export function gradeHashing(input: { nodes: number; vnodes: number; keys: number }): HashingVerdict {
  const checks: HashingVerdict["checks"] = [];
  const nodes = Math.round(input.nodes);
  const vnodes = Math.round(input.vnodes);
  const keys = Math.round(input.keys);

  if (!(nodes >= 3 && nodes <= 24)) {
    return { ok: false, checks, message: "Choose between 3 and 24 nodes." };
  }
  if (!(vnodes >= 1 && vnodes <= 500)) {
    return { ok: false, checks, message: "Choose between 1 and 500 virtual nodes per node." };
  }
  if (!(keys >= 200 && keys <= 5000)) {
    return { ok: false, checks, message: "Use between 200 and 5000 keys so the statistics are meaningful." };
  }

  const corpus = keyCorpus(keys);
  const base = Array.from({ length: nodes }, (_, i) => ({ id: `n${i}`, vnodes }));
  const grown = [...base, { id: `n${nodes}`, vnodes }];
  const before = placeConsistent(base, corpus).placement;
  const after = placeConsistent(grown, corpus).placement;
  const consistentMove = movement(before, after, `n${nodes}`);

  const moduloBefore = placeModulo(base.map((n) => n.id), corpus);
  const moduloAfter = placeModulo(grown.map((n) => n.id), corpus);
  const moduloMove = movement(moduloBefore, moduloAfter);

  const dist = summarize(grown.map((n) => n.id), after);

  checks.push({
    label: "Consistent hashing moves less than 20% of keys when adding one node",
    ok: consistentMove.movedShare < 0.2,
    detail: `${(consistentMove.movedShare * 100).toFixed(1)}% moved (${consistentMove.moved} of ${keys}); theory ≈ ${(100 / (nodes + 1)).toFixed(1)}%.`,
  });
  checks.push({
    label: "Every moved key lands on the new node",
    ok: consistentMove.moved === consistentMove.movedToNewNode,
    detail: `${consistentMove.movedToNewNode} of ${consistentMove.moved} moved keys went to n${nodes}.`,
  });
  checks.push({
    label: "Consistent hashing moves far fewer keys than mod N",
    ok: consistentMove.movedShare < moduloMove.movedShare / 2,
    detail: `consistent ${(consistentMove.movedShare * 100).toFixed(1)}% vs modulo ${(moduloMove.movedShare * 100).toFixed(1)}%.`,
  });
  checks.push({
    label: "Virtual nodes keep max/mean ownership below 1.6",
    ok: dist.imbalance < 1.6,
    detail: `${vnodes} vnodes/node → imbalance ${dist.imbalance.toFixed(2)}, σ ${(dist.stdDev * 100).toFixed(1)}pp.`,
  });

  return {
    ok: checks.every((check) => check.ok),
    checks,
    message: checks.every((check) => check.ok)
      ? `Milestone 1 verified: ${(consistentMove.movedShare * 100).toFixed(1)}% movement, imbalance ${dist.imbalance.toFixed(2)}.`
      : "Not yet — inspect each requirement below.",
  };
}
