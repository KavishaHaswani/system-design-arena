import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "@/lib/curriculum/achievements";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";
import { PHASES } from "@/lib/curriculum/phases";
import { READINGS } from "@/lib/curriculum/readings";
import { TOPICS, descendantsOf, topicById, topologicalOrder, topicsByPhase } from "@/lib/curriculum/topics";
import { TOPIC_CONTENT, contentFor, questionById, topicsMissingContent } from "@/lib/content";
import type { SimSlug } from "@/lib/curriculum/types";
import { SIM_TITLES } from "@/components/sim/sim-frame";

const SIM_SLUGS: SimSlug[] = ["traffic", "cache", "hashing", "storage", "replication", "raft", "streams", "latency"];

describe("curriculum structure", () => {
  it("has exactly five phases in order", () => {
    expect(PHASES).toHaveLength(5);
    expect(PHASES.map((p) => p.order)).toEqual([1, 2, 3, 4, 5]);
    expect(PHASES.map((p) => p.id)).toEqual(["phase-1", "phase-2", "phase-3", "phase-4", "phase-5"]);
  });

  it("gives every phase topics and a boss that exists", () => {
    for (const phase of PHASES) {
      expect(topicsByPhase(phase.id).length).toBeGreaterThan(0);
      expect(ASSESSMENTS.some((a) => a.id === phase.bossId)).toBe(true);
      expect(ASSESSMENTS.find((a) => a.id === phase.bossId)?.phase).toBe(phase.id);
    }
  });

  it("has unique topic ids", () => {
    const ids = TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a resolvable prerequisite graph that is acyclic", () => {
    for (const topic of TOPICS) {
      for (const prereq of topic.prereqs) {
        expect(topicById(prereq)).toBeDefined();
        expect(prereq).not.toBe(topic.id);
      }
    }
    const order = topologicalOrder();
    expect(order).toHaveLength(TOPICS.length);
    // Every prerequisite appears before its dependent.
    const position = new Map(order.map((id, i) => [id, i]));
    for (const topic of TOPICS) {
      for (const prereq of topic.prereqs) {
        expect(position.get(prereq)!).toBeLessThan(position.get(topic.id)!);
      }
    }
  });

  it("never lets a prerequisite cross phases backwards", () => {
    const phaseIndex = new Map(PHASES.map((p) => [p.id, p.order]));
    for (const topic of TOPICS) {
      for (const prereq of topic.prereqs) {
        expect(phaseIndex.get(topicById(prereq).phase)!).toBeLessThanOrEqual(phaseIndex.get(topic.phase)!);
      }
    }
  });

  it("reports descendants transitively", () => {
    const descendants = descendantsOf("three-pillars");
    expect(descendants).toContain("cap-theorem");
    expect(descendants).not.toContain("three-pillars");
  });

  it("keeps the three mandatory syllabus checkpoints", () => {
    const checkpoints = TOPICS.filter((t) => t.checkpoint !== undefined);
    expect(checkpoints.map((t) => t.checkpoint).sort()).toEqual(["m1", "m2", "m3"]);
    const byMarker = Object.fromEntries(checkpoints.map((t) => [t.checkpoint, t.id]));
    expect(byMarker.m1).toBe("dynamo");
    expect(byMarker.m2).toBe("raft");
    expect(byMarker.m3).toBe("stream-processing");
    for (const marker of ["m1", "m2", "m3"] as const) {
      const milestone = ASSESSMENTS.find((a) => a.kind === "milestone" && a.simulation !== undefined && a.phase === topicById(byMarker[marker]!).phase);
      expect(milestone).toBeDefined();
    }
  });

  it("places every topic on the map inside the 0–100 space", () => {
    for (const topic of TOPICS) {
      expect(topic.map.x).toBeGreaterThanOrEqual(0);
      expect(topic.map.x).toBeLessThanOrEqual(100);
      expect(topic.map.y).toBeGreaterThanOrEqual(0);
      expect(topic.map.y).toBeLessThanOrEqual(100);
    }
  });
});

describe("readings", () => {
  it("has unique ids and a real objective for each", () => {
    const ids = READINGS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const reading of READINGS) {
      expect(reading.objective.length).toBeGreaterThan(20);
      expect(reading.title.length).toBeGreaterThan(3);
      expect(reading.author.length).toBeGreaterThan(2);
    }
  });

  it("resolves every reading cited by a topic or a lesson", () => {
    const known = new Set(READINGS.map((r) => r.id));
    for (const topic of TOPICS) {
      for (const id of topic.readings) expect(known.has(id), `${topic.id} cites unknown reading ${id}`).toBe(true);
    }
    for (const content of TOPIC_CONTENT) {
      for (const id of content.lesson.sources) {
        expect(known.has(id), `${content.topicId} lesson cites unknown reading ${id}`).toBe(true);
      }
    }
  });

  it("attaches the syllabus' core papers to at least one topic", () => {
    const required = [
      "ddia-1", "ddia-2", "ddia-3", "ddia-4", "ddia-5", "ddia-6", "ddia-7", "ddia-8", "ddia-9",
      "ddia-10", "ddia-11", "ddia-12",
      "sdp", "sdi-1", "sdi-2", "sdi-3", "sdi-4", "sdi-5", "sdi-6", "sdi-14",
      "gfs", "bigtable", "dynamo", "spanner", "lamport78", "raft", "chubby",
      "mapreduce", "kafka", "the-log", "facebook-realtime", "tail-at-scale",
      "youtube-views", "microservices-io", "uber", "netflix", "aws",
    ];
    for (const id of required) {
      const used = TOPICS.some((t) => t.readings.includes(id));
      expect(used, `${id} is in the syllabus but attached to no topic`).toBe(true);
    }
  });
});

describe("topic content", () => {
  it("covers every topic", () => {
    expect(topicsMissingContent()).toEqual([]);
    expect(TOPIC_CONTENT).toHaveLength(TOPICS.length);
  });

  it("has no duplicate content entries", () => {
    const ids = TOPIC_CONTENT.map((c) => c.topicId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every topic a substantive lesson, checks, review and a defense", () => {
    for (const content of TOPIC_CONTENT) {
      const topic = topicById(content.topicId);
      expect(content.lesson.objectives.length, topic.id).toBeGreaterThanOrEqual(3);
      expect(content.lesson.blocks.length, topic.id).toBeGreaterThanOrEqual(5);
      expect(content.lesson.estimatedMinutes, topic.id).toBeGreaterThanOrEqual(8);
      expect(content.checks.length, topic.id).toBeGreaterThanOrEqual(3);
      expect(content.review.length, topic.id).toBeGreaterThanOrEqual(1);
      expect(content.defense.prompt.length, topic.id).toBeGreaterThan(40);
      expect(content.defense.rubric.length, topic.id).toBeGreaterThanOrEqual(2);
      expect(content.lesson.sources.length, topic.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("only cites readings that exist, and cites at least one per topic", () => {
    const known = new Set(READINGS.map((r) => r.id));
    for (const content of TOPIC_CONTENT) {
      expect(content.lesson.sources.length).toBeGreaterThan(0);
      for (const id of content.lesson.sources) expect(known.has(id), `${content.topicId} → ${id}`).toBe(true);
    }
  });

  it("uses only real simulator slugs in tryIt blocks", () => {
    for (const content of TOPIC_CONTENT) {
      for (const block of content.lesson.blocks) {
        if (block.kind === "tryIt") {
          expect(SIM_SLUGS, content.topicId).toContain(block.simulation);
          expect(SIM_TITLES[block.simulation]).toBeTruthy();
        }
      }
      if (topicById(content.topicId).simulation) {
        expect(SIM_SLUGS).toContain(topicById(content.topicId).simulation);
      }
    }
  });

  it("has globally unique question ids", () => {
    const ids = TOPIC_CONTENT.flatMap((c) => [...c.checks, ...c.review]).map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(questionById(ids[0]!)).toBeDefined();
  });

  it("keeps every multiple-choice answer among its options", () => {
    for (const content of TOPIC_CONTENT) {
      for (const question of [...content.checks, ...content.review]) {
        if (question.kind === "mcq") {
          expect(question.options, question.id).toContain(question.answer);
          expect(new Set(question.options).size, question.id).toBe(question.options.length);
        }
        if (question.kind === "multi") {
          for (const answer of question.answer) expect(question.options).toContain(answer);
        }
        if (question.kind === "numeric") {
          expect(Number.isFinite(question.answer), question.id).toBe(true);
        }
      }
    }
  });

  it("gives every question a hint and an explanation", () => {
    for (const content of TOPIC_CONTENT) {
      for (const question of [...content.checks, ...content.review]) {
        expect(question.hint.length, question.id).toBeGreaterThan(8);
        expect(question.explanation.length, question.id).toBeGreaterThan(20);
      }
    }
  });

  it("represents both syllabus comparison tables", () => {
    const rows = TOPIC_CONTENT.flatMap((c) =>
      c.lesson.blocks.flatMap((b) =>
        b.kind === "table" ? [b.columns.join(" | "), ...b.rows.map((r) => r.join(" | "))] : [],
      ),
    );
    const flat = rows.join("\n").toLowerCase();
    // Phase 1: Operational Challenge | Root Cause | Mitigation | Trade-off
    expect(flat).toContain("root cause");
    expect(flat).toContain("mitigation");
    // Phase 2: System | Data Model | Storage Basis | Consistency | Key Innovation
    expect(flat).toContain("data model");
    expect(flat).toContain("key innovation");
    // Phase 4: Boundary | Latency Target | Fault Handling | Dominant Workload
    expect(flat).toContain("latency target");
    expect(flat).toContain("fault handling");
  });
});

describe("assessments", () => {
  it("has three milestones and one boss per phase", () => {
    const milestones = ASSESSMENTS.filter((a) => a.kind === "milestone");
    const bosses = ASSESSMENTS.filter((a) => a.kind === "boss");
    expect(milestones).toHaveLength(3);
    expect(bosses).toHaveLength(PHASES.length);
    expect(bosses.map((b) => b.phase).sort()).toEqual(PHASES.map((p) => p.id).sort());
  });

  it("only requires topics that exist and are masterable", () => {
    for (const assessment of ASSESSMENTS) {
      expect(assessment.requires.length, assessment.id).toBeGreaterThan(0);
      for (const id of assessment.requires) {
        expect(TOPICS.some((t) => t.id === id), `${assessment.id} → ${id}`).toBe(true);
      }
      expect(assessment.requiredAnalysis.length, assessment.id).toBeGreaterThanOrEqual(3);
      expect(assessment.minPassScore).toBeGreaterThan(0.5);
      expect(assessment.minPassScore).toBeLessThanOrEqual(1);
      if (assessment.simulation) expect(SIM_SLUGS).toContain(assessment.simulation);
    }
  });

  it("backs every milestone and boss with the simulator that exercises it", () => {
    const expected: Record<string, SimSlug> = {
      "milestone-1-consistent-hashing": "hashing",
      "milestone-2-raft-failover": "raft",
      "milestone-3-realtime-pipeline": "streams",
    };
    for (const [id, slug] of Object.entries(expected)) {
      expect(ASSESSMENTS.find((a) => a.id === id)?.simulation).toBe(slug);
    }
    for (const boss of ASSESSMENTS.filter((a) => a.kind === "boss")) {
      expect(boss.simulation, boss.id).toBeDefined();
    }
  });
});

describe("achievements", () => {
  it("are unique and driven by real evidence", () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const achievement of ACHIEVEMENTS) {
      expect(achievement.description.length).toBeGreaterThan(10);
      const rule = achievement.rule;
      if (rule.type === "topic_mastered") expect(TOPICS.some((t) => t.id === rule.topicId)).toBe(true);
      if (rule.type === "assessment_passed") expect(ASSESSMENTS.some((a) => a.id === rule.assessmentId)).toBe(true);
      if (rule.type === "phase_completed") expect(PHASES.some((p) => p.id === rule.phase)).toBe(true);
      if (rule.type === "topics_mastered") expect(rule.count).toBeGreaterThan(0);
    }
  });

  it("has achievements that no amount of clicking can earn", () => {
    // Phase completion and assessment passes depend on graded work, not on page views.
    const graded = ACHIEVEMENTS.filter(
      (a) => a.rule.type === "phase_completed" || a.rule.type === "assessment_passed",
    );
    expect(graded.length).toBeGreaterThanOrEqual(6);
    // And there is no rule type that rewards merely opening a topic.
    const kinds = new Set(ACHIEVEMENTS.map((a) => a.rule.type));
    expect([...kinds]).not.toContain("topic_opened");
  });
});
