/**
 * Curriculum types. The syllabus is data, not markup: every phase, topic,
 * reading, comparison and checkpoint is a typed record. The world map, skill
 * tree and coverage audit are all derived from these records, so a missing topic
 * is a type error or a failing test rather than a thing nobody noticed.
 */

export type PhaseId = "phase-1" | "phase-2" | "phase-3" | "phase-4" | "phase-5";
export type SimSlug =
  | "traffic"
  | "cache"
  | "storage"
  | "hashing"
  | "replication"
  | "raft"
  | "streams"
  | "latency";

export interface PhaseDef {
  id: PhaseId;
  order: number;
  title: string;
  subtitle: string;
  accent: string;
  /** What the learner can do at the end of the world, stated as a capability. */
  outcome: string;
  bossId: string;
}

export type ReadingKind = "book" | "paper" | "reference";

export interface ReadingRef {
  /** Stable id so a topic can cite a reading without duplicating its text. */
  id: string;
  title: string;
  author: string;
  kind: ReadingKind;
  /** What the learner must be able to do after reading, not just "read it". */
  objective: string;
  url?: string;
}

export interface TopicDef {
  id: string;
  phase: PhaseId;
  title: string;
  summary: string;
  baseXp: number;
  /** Every prerequisite must be MASTERED, not merely opened. */
  prereqs: string[];
  simulation: SimSlug | null;
  /** Position in the world map, in a 0–100 × 0–100 coordinate space. */
  map: { x: number; y: number };
  readings: string[];
  /** Explicitly marks the three syllabus checkpoints. */
  checkpoint?: "m1" | "m2" | "m3";
}

export interface AssessmentDef {
  id: string;
  kind: "milestone" | "boss";
  phase: PhaseId;
  title: string;
  scenario: string;
  requiredAnalysis: string[];
  minPassScore: number;
  requires: string[];
  /** Which simulator backs the computational part of the assessment, if any. */
  simulation?: SimSlug;
}

export type AchievementRule =
  | { type: "topics_mastered"; count: number }
  | { type: "topic_mastered"; topicId: string }
  | { type: "assessment_passed"; assessmentId: string }
  | { type: "phase_completed"; phase: PhaseId }
  | { type: "streak_days"; count: number }
  | { type: "simulations_run"; count: number }
  | { type: "xp_at_least"; value: number };

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  rule: AchievementRule;
}

/** Typed quiz questions. Numeric answers are real computations, not trivia. */
export type Question =
  | {
      id: string;
      kind: "numeric";
      prompt: string;
      /** Exact expected value. */
      answer: number;
      tolerance?: number;
      unit?: string;
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: "mcq";
      prompt: string;
      options: string[];
      answer: string;
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: "multi";
      prompt: string;
      options: string[];
      answer: string[];
      hint: string;
      explanation: string;
    }
  | {
      id: string;
      kind: "ordering";
      prompt: string;
      /** Correct order, top to bottom. */
      items: string[];
      hint: string;
      explanation: string;
    };

/** Content blocks rendered by the learning room. */
export type Block =
  | { kind: "prose"; text: string }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered?: boolean; items: string[] }
  | { kind: "formula"; label: string; expression: string; note?: string }
  | { kind: "callout"; tone: "insight" | "warning" | "gotcha"; title: string; text: string }
  | { kind: "table"; caption?: string; columns: string[]; rows: string[][] }
  | { kind: "flow"; title: string; steps: string[] }
  | { kind: "code"; language: string; caption?: string; code: string }
  | { kind: "compare"; leftTitle: string; rightTitle: string; rows: [string, string, string][] }
  | { kind: "tryIt"; simulation: SimSlug; instruction: string };

export interface LessonDef {
  objectives: string[];
  estimatedMinutes: number;
  blocks: Block[];
  /** Reading ids the lesson is built from. */
  sources: string[];
}

export interface TopicContent {
  topicId: string;
  lesson: LessonDef;
  /** Knowledge checks — must be passed to master the topic. */
  checks: Question[];
  /** Scenario questions used in spaced review. */
  review: Question[];
  /** The "defend" prompt: written architectural reasoning. */
  defense: { prompt: string; rubric: string[] };
}

export interface MissionDef {
  id: string;
  topicId: string;
  phase: PhaseId;
  kind: "mission" | "boss" | "milestone";
  title: string;
  brief: string;
  activities: ("lesson" | "quiz" | "simulation" | "defense" | "diagram")[];
}
