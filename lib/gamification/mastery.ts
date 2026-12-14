import { topicById } from "@/lib/curriculum/topics";
import type { TopicDef } from "@/lib/curriculum/types";

/**
 * Mastery model.
 *
 * A topic is MASTERED when:
 *   - its lesson's knowledge checks have all been answered correctly at least
 *     once, AND
 *   - if the topic has a simulator, that simulator's graded objective is met.
 *
 * Writing the lesson is not enough. Visiting is not enough. This is the rule
 * that makes prerequisite gating meaningful rather than decorative.
 *
 * Weights exist only to produce a 0–1 progress bar for topics that are not yet
 * mastered; they are not a scoring system.
 */
export type TopicStatus = "locked" | "available" | "in_progress" | "mastered";

export interface TopicProgress {
  /** Every knowledge check answered correctly at least once. */
  checksPassed: boolean;
  /** Highest fraction of checks answered correctly in one submission. */
  bestAccuracy: number;
  /** Graded simulation objective met (true when the topic has no simulation). */
  simulationPassed: boolean;
  attempts: number;
  masteredAt: number | null;
  lastStudiedAt: number | null;
  /** Written defense, kept as a learning artifact and shown in the profile. */
  defense: string;
  /** Spaced-repetition state. */
  review: ReviewState;
}

export interface ReviewState {
  /** Days until the next review. 0 means "not scheduled". */
  intervalDays: number;
  ease: number;
  dueAt: number | null;
  reviewPasses: number;
}

export const EMPTY_REVIEW: ReviewState = { intervalDays: 0, ease: 2.5, dueAt: null, reviewPasses: 0 };

export const EMPTY_TOPIC_PROGRESS: TopicProgress = {
  checksPassed: false,
  bestAccuracy: 0,
  simulationPassed: false,
  attempts: 0,
  masteredAt: null,
  lastStudiedAt: null,
  defense: "",
  review: EMPTY_REVIEW,
};

export function isMastered(progress: Record<string, TopicProgress>, topicId: string): boolean {
  return (progress[topicId]?.masteredAt ?? null) !== null;
}

/** 0–1 completion, used for the progress bar only. */
export function completion(topic: TopicDef, p: TopicProgress): number {
  const hasSim = topic.simulation !== null;
  const checks = p.checksPassed ? 1 : p.bestAccuracy * 0.75;
  const sim = !hasSim || p.simulationPassed ? 1 : 0;
  return Math.min(1, (checks + sim) / (hasSim ? 2 : 1) * (hasSim ? 1 : 1));
}

export function statusOf(
  topic: TopicDef,
  p: TopicProgress,
  available: boolean,
): TopicStatus {
  if (p.masteredAt !== null) return "mastered";
  if (!available) return "locked";
  return p.attempts > 0 ? "in_progress" : "available";
}

/** A topic is available only when every prerequisite is mastered. */
export function isAvailable(topicId: string, progress: Record<string, TopicProgress>): boolean {
  const topic = topicById(topicId);
  return topic.prereqs.every((id) => isMastered(progress, id));
}

/**
 * SM-2 style scheduling. grade is 0–5; < 3 is a lapse.
 * Intervals: 1 day → 3 days → previous × ease, with ease adjusted by the grade.
 */
export function scheduleReview(prev: ReviewState, grade: number, now: number): ReviewState {
  const day = 86_400_000;
  if (grade < 3) {
    return { intervalDays: 1, ease: Math.max(1.3, prev.ease - 0.2), dueAt: now + day, reviewPasses: 0 };
  }
  const intervalDays =
    prev.intervalDays <= 0 ? 1 : prev.intervalDays === 1 ? 3 : Math.round(prev.intervalDays * prev.ease);
  const delta = 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02);
  const ease = Math.max(1.3, Math.round((prev.ease + delta) * 100) / 100);
  return {
    intervalDays: Math.min(365, intervalDays),
    ease,
    dueAt: now + intervalDays * day,
    reviewPasses: prev.reviewPasses + 1,
  };
}

export function revisionQueue(progress: Record<string, TopicProgress>, now: number): { topicId: string; dueAt: number }[] {
  return Object.entries(progress)
    .filter(([, p]) => p.masteredAt !== null && p.review.dueAt !== null && p.review.dueAt <= now)
    .map(([topicId, p]) => ({ topicId, dueAt: p.review.dueAt ?? 0 }))
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function upcomingRevisions(progress: Record<string, TopicProgress>, now: number, limit = 4) {
  return Object.entries(progress)
    .filter(([, p]) => p.masteredAt !== null && p.review.dueAt !== null && p.review.dueAt > now)
    .map(([topicId, p]) => ({ topicId, dueAt: p.review.dueAt ?? 0 }))
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, limit);
}
