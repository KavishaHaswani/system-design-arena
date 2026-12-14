import type { AchievementDef } from "./types";

/**
 * Achievements are evaluated from real evidence — mastery records, assessment
 * results, streaks — never from page views or button presses.
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first-mission",
    title: "First Mission Completed",
    description: "Pass the knowledge checks for your first topic.",
    icon: "Flag",
    rule: { type: "topics_mastered", count: 1 },
  },
  {
    id: "quant",
    title: "Quantitatively Literate",
    description: "Master latency percentiles and back-of-the-envelope estimation.",
    icon: "Calculator",
    rule: { type: "topic_mastered", topicId: "back-of-envelope" },
  },
  {
    id: "cache-explorer",
    title: "Cache Explorer",
    description: "Master caching strategies, including the invalidation race.",
    icon: "Database",
    rule: { type: "topic_mastered", topicId: "caching-strategies" },
  },
  {
    id: "storage-engineer",
    title: "Storage Engineer",
    description: "Master B-tree versus LSM mechanics and the amplification costs.",
    icon: "HardDrive",
    rule: { type: "topic_mastered", topicId: "storage-engines" },
  },
  {
    id: "hash-slinger",
    title: "Hash Slinger",
    description: "Pass Milestone 1: consistent hashing implementation mechanics.",
    icon: "CircleDot",
    rule: { type: "assessment_passed", assessmentId: "milestone-1-consistent-hashing" },
  },
  {
    id: "distributed-apprentice",
    title: "Distributed Systems Apprentice",
    description: "Clear the Storage Vault — every Phase 2 topic mastered.",
    icon: "Boxes",
    rule: { type: "phase_completed", phase: "phase-2" },
  },
  {
    id: "consensus-master",
    title: "Consensus Master",
    description: "Pass Milestone 2: replicated consensus and leader failover.",
    icon: "Crown",
    rule: { type: "assessment_passed", assessmentId: "milestone-2-raft-failover" },
  },
  {
    id: "pipeline-builder",
    title: "Pipeline Builder",
    description: "Pass Milestone 3: the end-to-end real-time aggregation pipeline.",
    icon: "Workflow",
    rule: { type: "assessment_passed", assessmentId: "milestone-3-realtime-pipeline" },
  },
  {
    id: "world-one",
    title: "Launch Architect",
    description: "Clear World 01 and its boss.",
    icon: "Rocket",
    rule: { type: "assessment_passed", assessmentId: "boss-1-zero-to-millions" },
  },
  {
    id: "architect",
    title: "Architect",
    description: "Defeat the Final Boss.",
    icon: "Landmark",
    rule: { type: "assessment_passed", assessmentId: "boss-5-final-architecture" },
  },
  {
    id: "streak-7",
    title: "Week of Discipline",
    description: "Maintain a seven-day learning streak.",
    icon: "Flame",
    rule: { type: "streak_days", count: 7 },
  },
  {
    id: "sim-tinkerer",
    title: "Simulation Tinkerer",
    description: "Run 25 graded simulator trials.",
    icon: "FlaskConical",
    rule: { type: "simulations_run", count: 25 },
  },
];
