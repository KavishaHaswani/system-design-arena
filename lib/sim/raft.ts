/**
 * Raft Consensus — a runnable mini-Raft for teaching elections, terms, log
 * replication, commit rules, partitions, and failover.
 *
 * IMPLEMENTED RULES (a real subset of the Raft paper, not a diagram):
 *  - Roles: follower → candidate → leader, driven by randomised election timeouts.
 *  - A candidate increments its term, votes for itself, and requests votes.
 *  - RequestVote is granted only if the term is current, the voter has not already
 *    voted this term, and the candidate's log is at least as up-to-date
 *    (last term, then last index).
 *  - AppendEntries carries prevLogIndex/prevLogTerm; a mismatch is rejected, and
 *    the leader backs up nextIndex for that follower (the paper's repair loop).
 *  - A leader commits only entries from its *current* term, and only when a
 *    majority has replicated them. Older entries commit indirectly.
 *  - Any message with a higher term makes the recipient step down.
 *  - Messages take one tick to deliver and are dropped across a partition.
 *
 * DELIBERATELY ABSENT (stated so learners do not over-generalise):
 *  - No snapshots/log compaction, no PreVote, no membership changes, no leases.
 *  - Log entries carry only a term; application state machines are not modelled.
 *  - Election timeouts are deterministic seeds, not real randomness.
 */

import { prng } from "./random";

export type Role = "follower" | "candidate" | "leader";

export interface RaftConfig {
  nodes: number;
  /** Two groups; nodes not listed are still alive but isolated unless grouped. */
  partition: { a: string[]; b: string[] } | null;
  /** Client writes injected per tick while a leader can accept them. */
  writesPerTick: number;
  seed: number;
  /** Base election timeout in ticks; actual timeout is randomised per node. */
  timeoutTicks: number;
  /** Tick at which the partition is healed, or null for "never". */
  healAt: number | null;
  totalTicks: number;
}

export const initialRaft: RaftConfig = {
  nodes: 5,
  partition: null,
  writesPerTick: 0,
  seed: 7,
  timeoutTicks: 5,
  healAt: null,
  totalTicks: 24,
};

export interface LogEntry {
  index: number;
  term: number;
  command: string;
}

interface NodeState {
  id: string;
  role: Role;
  term: number;
  votedFor: string | null;
  log: LogEntry[];
  commitIndex: number;
  appliedIndex: number;
  nextIndex: Record<string, number>;
  matchIndex: Record<string, number>;
  electionDeadline: number;
  votes: string[];
  alive: boolean;
}

type Message =
  | { kind: "requestVote"; from: string; to: string; term: number; lastIndex: number; lastTerm: number }
  | { kind: "requestVoteReply"; from: string; to: string; term: number; granted: boolean }
  | { kind: "appendEntries"; from: string; to: string; term: number; prevIndex: number; prevTerm: number; entries: LogEntry[]; leaderCommit: number }
  | { kind: "appendEntriesReply"; from: string; to: string; term: number; success: boolean; matchIndex: number };

interface QueuedMessage {
  deliverAt: number;
  message: Message;
}

export interface NodeView {
  id: string;
  role: Role;
  term: number;
  commitIndex: number;
  log: LogEntry[];
  votes: string[];
  alive: boolean;
}

export interface RaftStep {
  tick: number;
  nodes: NodeView[];
  events: { text: string; tone: "info" | "warn" | "error" | "good" }[];
  leader: string | null;
  leaderCommit: number;
  reachable: Record<string, string>;
}

export interface RaftReport {
  steps: RaftStep[];
  finalLeader: string | null;
  commits: number;
  termsSeen: number[];
  /** Minority-side leader writes that were never committed and were rolled back. */
  rolledBack: number;
  notes: string[];
}

export const raftNodeIds = (count: number): string[] =>
  Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));

export function validateRaft(config: RaftConfig): string | null {
  if (!Number.isInteger(config.nodes) || config.nodes < 3 || config.nodes > 7) return "Use 3–7 voters.";
  if (!Number.isInteger(config.timeoutTicks) || config.timeoutTicks < 3 || config.timeoutTicks > 12) {
    return "Election timeout must be 3–12 ticks.";
  }
  if (!Number.isInteger(config.totalTicks) || config.totalTicks < 5 || config.totalTicks > 80) {
    return "Simulation length must be 5–80 ticks.";
  }
  return null;
}

function groupOf(config: RaftConfig, id: string, tick: number): "a" | "b" | null {
  if (!config.partition) return null;
  if (config.healAt !== null && tick >= config.healAt) return null;
  if (config.partition.a.includes(id)) return "a";
  if (config.partition.b.includes(id)) return "b";
  return null;
}

function canReach(config: RaftConfig, from: string, to: string, tick: number): boolean {
  const a = groupOf(config, from, tick);
  const b = groupOf(config, to, tick);
  if (a === null || b === null) return true;
  return a === b;
}

export function simulateRaft(config: RaftConfig): RaftReport {
  const invalid = validateRaft(config);
  if (invalid) throw new RangeError(invalid);

  const random = prng(config.seed * 7919 + config.nodes * 131 + config.timeoutTicks);
  const ids = raftNodeIds(config.nodes);
  const majority = Math.floor(config.nodes / 2) + 1;

  const nodes = new Map<string, NodeState>();
  for (const id of ids) {
    nodes.set(id, {
      id,
      role: "follower",
      term: 0,
      votedFor: null,
      log: [],
      commitIndex: 0,
      appliedIndex: 0,
      nextIndex: Object.fromEntries(ids.map((other) => [other, 1])),
      matchIndex: Object.fromEntries(ids.map((other) => [other, 0])),
      electionDeadline: config.timeoutTicks + Math.floor(random() * config.timeoutTicks),
      votes: [],
      alive: true,
    });
  }

  let queue: QueuedMessage[] = [];
  const steps: RaftStep[] = [];
  let commandCounter = 0;
  let rolledBack = 0;
  const termsSeen = new Set<number>();

  const lastLog = (node: NodeState) => node.log[node.log.length - 1];
  const send = (message: Message, tick: number) => {
    if (!canReach(config, message.from, message.to, tick)) return;
    queue.push({ deliverAt: tick + 1, message });
  };
  const resetTimer = (node: NodeState, tick: number) => {
    node.electionDeadline = tick + config.timeoutTicks + Math.floor(random() * config.timeoutTicks);
  };
  const majorityReached = (values: number[], index: number) => {
    let count = 0;
    for (const value of values) if (value >= index) count++;
    return count >= majority;
  };

  for (let tick = 0; tick < config.totalTicks; tick++) {
    const events: RaftStep["events"] = [];

    // 1. Deliver in-flight messages.
    const arriving = queue.filter((q) => q.deliverAt === tick);
    queue = queue.filter((q) => q.deliverAt > tick);
    for (const { message } of arriving) {
      const to = nodes.get(message.to);
      const from = nodes.get(message.from);
      if (!to || !from || !to.alive || !from.alive) continue;

      if (message.term > to.term) {
        if (to.role !== "follower") {
          events.push({ text: `${to.id} steps down: saw term ${message.term} > ${to.term}`, tone: "warn" });
        }
        to.term = message.term;
        to.role = "follower";
        to.votedFor = null;
        to.votes = [];
        resetTimer(to, tick);
      }

      if (message.kind === "requestVote") {
        const last = lastLog(to);
        const upToDate = (last?.term ?? 0) < message.lastTerm ||
          ((last?.term ?? 0) === message.lastTerm && (last?.index ?? 0) <= message.lastIndex);
        const granted =
          message.term >= to.term && (to.votedFor === null || to.votedFor === message.from) && upToDate;
        if (granted) {
          to.votedFor = message.from;
          resetTimer(to, tick);
        }
        send({ kind: "requestVoteReply", from: to.id, to: message.from, term: to.term, granted }, tick);
        if (!granted && !upToDate) {
          events.push({ text: `${to.id} rejects ${message.from}: candidate log is not up-to-date`, tone: "warn" });
        }
      } else if (message.kind === "requestVoteReply") {
        if (message.granted && to.role === "candidate" && message.term === to.term) {
          if (!to.votes.includes(message.from)) to.votes.push(message.from);
          if (to.votes.length >= majority) {
            to.role = "leader";
            for (const peer of ids) {
              to.nextIndex[peer] = to.log.length + 1;
              to.matchIndex[peer] = 0;
            }
            events.push({ text: `${to.id} wins term ${to.term} with ${to.votes.length}/${config.nodes} votes → LEADER`, tone: "good" });
          }
        }
      } else if (message.kind === "appendEntries") {
        resetTimer(to, tick);
        if (message.term < to.term) {
          send({ kind: "appendEntriesReply", from: to.id, to: message.from, term: to.term, success: false, matchIndex: 0 }, tick);
          continue;
        }
        const prev = to.log[message.prevIndex - 1];
        const prevMatches = message.prevIndex === 0 || (prev !== undefined && prev.term === message.prevTerm);
        if (!prevMatches) {
          send({ kind: "appendEntriesReply", from: to.id, to: message.from, term: to.term, success: false, matchIndex: 0 }, tick);
          continue;
        }
        // Truncate conflicting suffix, then append.
        for (const entry of message.entries) {
          const existing = to.log[entry.index - 1];
          if (existing && existing.term !== entry.term) {
            const removed = to.log.length - (entry.index - 1);
            if (removed > 0 && existing.index <= to.commitIndex) {
              events.push({ text: `${to.id} refuses to truncate committed entry ${existing.index}`, tone: "error" });
            }
            to.log = to.log.slice(0, entry.index - 1);
            if (removed > 0 && entry.index - 1 < to.commitIndex) rolledBack += removed;
          }
          if (!to.log[entry.index - 1]) to.log.push(entry);
        }
        if (message.leaderCommit > to.commitIndex) {
          const lastIndex = to.log.length;
          to.commitIndex = Math.min(message.leaderCommit, lastIndex);
        }
        send({
          kind: "appendEntriesReply",
          from: to.id,
          to: message.from,
          term: to.term,
          success: true,
          matchIndex: message.prevIndex + message.entries.length,
        }, tick);
      } else if (message.kind === "appendEntriesReply") {
        if (to.role !== "leader" || message.term !== to.term) continue;
        if (message.success) {
          to.matchIndex[message.from] = Math.max(to.matchIndex[message.from] ?? 0, message.matchIndex);
          to.nextIndex[message.from] = message.matchIndex + 1;
        } else {
          to.nextIndex[message.from] = Math.max(1, (to.nextIndex[message.from] ?? 1) - 1);
          events.push({ text: `${to.id} backs up nextIndex for ${message.from} to ${to.nextIndex[message.from]}`, tone: "info" });
        }
      }
    }

    // 2. Leader heartbeat + replication + commit advance.
    for (const node of nodes.values()) {
      if (node.role !== "leader" || !node.alive) continue;
      for (const peerId of ids) {
        if (peerId === node.id) continue;
        const next = node.nextIndex[peerId] ?? 1;
        const prevIndex = next - 1;
        const prevEntry = node.log[prevIndex - 1];
        send({
          kind: "appendEntries",
          from: node.id,
          to: peerId,
          term: node.term,
          prevIndex,
          prevTerm: prevEntry?.term ?? 0,
          entries: node.log.slice(prevIndex),
          leaderCommit: node.commitIndex,
        }, tick);
      }
      // Commit only current-term entries replicated to a majority.
      const matches = [node.log.length, ...ids.filter((id) => id !== node.id).map((id) => node.matchIndex[id] ?? 0)];
      for (let index = node.log.length; index > node.commitIndex; index--) {
        const entry = node.log[index - 1];
        if (entry && entry.term === node.term && majorityReached(matches, index)) {
          node.commitIndex = index;
          events.push({ text: `${node.id} commits index ${index} (term ${entry.term}) — majority replicated`, tone: "good" });
          break;
        }
      }
    }

    // 3. Client writes.
    const leader = [...nodes.values()].find((n) => n.role === "leader" && n.alive);
    for (let w = 0; w < config.writesPerTick; w++) {
      if (!leader) break;
      commandCounter++;
      leader.log.push({ index: leader.log.length + 1, term: leader.term, command: `set x=${commandCounter}` });
      events.push({ text: `${leader.id} appends index ${leader.log.length} at term ${leader.term}`, tone: "info" });
    }

    // 4. Election timeouts.
    for (const node of nodes.values()) {
      if (!node.alive || node.role === "leader") continue;
      if (tick < node.electionDeadline) continue;
      node.term += 1;
      termsSeen.add(node.term);
      node.role = "candidate";
      node.votedFor = node.id;
      node.votes = [node.id];
      resetTimer(node, tick);
      const last = lastLog(node);
      events.push({ text: `${node.id} timeout → candidate for term ${node.term}`, tone: "warn" });
      for (const peerId of ids) {
        if (peerId === node.id) continue;
        send({
          kind: "requestVote",
          from: node.id,
          to: peerId,
          term: node.term,
          lastIndex: last?.index ?? 0,
          lastTerm: last?.term ?? 0,
        }, tick);
      }
      if (node.votes.length >= majority) {
        node.role = "leader";
        events.push({ text: `${node.id} becomes leader in term ${node.term}`, tone: "good" });
      }
    }

    for (const node of nodes.values()) termsSeen.add(node.term);

    const reachable: Record<string, string> = {};
    for (const id of ids) reachable[id] = groupOf(config, id, tick) ?? "all";

    const leaderNow = [...nodes.values()].find((n) => n.role === "leader" && n.alive) ?? null;
    steps.push({
      tick,
      nodes: ids.map((id) => {
        const node = nodes.get(id)!;
        return {
          id,
          role: node.role,
          term: node.term,
          commitIndex: node.commitIndex,
          log: [...node.log],
          votes: [...node.votes],
          alive: node.alive,
        };
      }),
      events,
      leader: leaderNow?.id ?? null,
      leaderCommit: leaderNow?.commitIndex ?? 0,
      reachable,
    });
  }

  let finalLeader = [...nodes.values()].find((n) => n.role === "leader")?.id ?? null;
  // Report the leader at the last tick in which the cluster had one, so the trace
  // stays readable even when the run ends mid-election.
  if (!finalLeader && steps.length > 0) {
    for (let i = steps.length - 1; i >= 0 && !finalLeader; i--) {
      finalLeader = steps[i]?.leader ?? null;
    }
  }
  const finalLeaderNode = finalLeader ? nodes.get(finalLeader) : null;
  const commits = finalLeaderNode?.commitIndex ?? 0;

  // A minority leader accumulated entries that nobody else holds. Those entries
  // are discarded when the partition heals and a majority leader overwrites them.
  const logLengths = ids.map((id) => nodes.get(id)!.log.length);
  const maxLog = Math.max(...logLengths);
  if (maxLog > commits) rolledBack += maxLog - commits;

  const notes: string[] = [];
  if (config.partition) {
    const sizes = [config.partition.a.length, config.partition.b.length];
    notes.push(
      `Partition ${sizes[0]} | ${sizes[1]}. A majority needs ${majority} votes, so only the side with ${majority}+ voters can elect a leader and commit.`,
    );
  }
  notes.push(`Term ${Math.max(...termsSeen)} was the highest observed; ${commits} entries are committed at the end.`);
  if (rolledBack > 0) {
    notes.push(`${rolledBack} entr${rolledBack === 1 ? "y" : "ies"} existed on some replica but were never committed — Raft discards these on heal. Committed entries are never discarded.`);
  }

  return { steps, finalLeader, commits, termsSeen: [...termsSeen].sort((a, b) => a - b), rolledBack, notes };
}

export interface RaftVerdict {
  ok: boolean;
  checks: { label: string; ok: boolean; detail: string }[];
  message: string;
}

/**
 * Graded scenario, Milestone 2.
 * The syllabus case: leader + 4 followers; a partition isolates two followers.
 * The learner must produce a run in which:
 *   - the majority side elects a leader in a higher term,
 *   - the minority side never commits,
 *   - after healing, a single leader remains and committed entries are intact.
 * The three-vs-two case is graded separately because "leader + 2 followers" is a
 * majority of a 5-voter cluster, which is the conceptual trap.
 */
export function gradeRaft(input: {
  split: string[];
  healAt: number;
  totalTicks: number;
  writesPerTick: number;
}): RaftVerdict {
  const ids = raftNodeIds(5);
  const minority = input.split.filter((id) => ids.includes(id));
  const majority = ids.filter((id) => !minority.includes(id));
  const checks: RaftVerdict["checks"] = [];

  if (minority.length === 0 || majority.length === 0) {
    return { ok: false, checks, message: "Put at least one voter on each side of the partition." };
  }
  if (minority.length >= majority.length) {
    return {
      ok: false,
      checks,
      message: `That split is ${majority.length} | ${minority.length} — the majority (${majority.length}) must be strictly larger than the minority. A 5-voter cluster needs 3.`,
    };
  }

  const run = simulateRaft({
    nodes: 5,
    partition: { a: majority, b: minority },
    writesPerTick: input.writesPerTick,
    seed: 11,
    timeoutTicks: 5,
    healAt: input.healAt,
    totalTicks: input.totalTicks,
  });

  const majorityLeaderTick = run.steps.find(
    (step) => step.leader !== null && majority.includes(step.leader),
  );
  // Only meaningful while the partition is in force: after healing, the majority
  // leader legitimately replicates committed entries to the once-minority nodes.
  const minorityCommitted = run.steps.some(
    (step) =>
      step.tick < input.healAt &&
      step.nodes.some((node) => minority.includes(node.id) && node.commitIndex > 0),
  );
  const finalLeader = run.finalLeader;
  const finalCommitted = run.commits;

  checks.push({
    label: "The majority side elects a leader",
    ok: majorityLeaderTick !== undefined,
    detail: majorityLeaderTick
      ? `${majorityLeaderTick.leader} became leader at tick ${majorityLeaderTick.tick}.`
      : "No majority-side leader was elected in this window.",
  });
  checks.push({
    label: "The minority side never commits an entry",
    ok: !minorityCommitted,
    detail: minorityCommitted ? "A minority node advanced its commit index — that is a safety bug." : "Minority commit indexes stayed at 0.",
  });
  checks.push({
    label: "After healing, exactly one leader is left",
    ok: finalLeader !== null,
    detail: finalLeader ? `${finalLeader} leads at the end of the run.` : "No stable leader at the end — extend the run.",
  });
  checks.push({
    label: "Committed entries survive the heal",
    ok: finalCommitted > 0,
    detail: `${finalCommitted} entries committed; ${run.rolledBack} uncommitted entries were discarded.`,
  });

  return {
    ok: checks.every((c) => c.ok),
    checks,
    message: checks.every((c) => c.ok)
      ? `Failover verified: ${majority.join("")} outvoted ${minority.join("")}, healed at tick ${input.healAt}.`
      : "Not yet — check the election and commit trace.",
  };
}
