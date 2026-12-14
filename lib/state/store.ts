"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ACHIEVEMENTS } from "@/lib/curriculum/achievements";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";
import { TOPICS, topicById } from "@/lib/curriculum/topics";
import type { PhaseId, Question } from "@/lib/curriculum/types";
import { contentFor } from "@/lib/content";
import { gradeSet, reviewGrade, type GradeSet } from "@/lib/gamification/grading";
import {
  EMPTY_REVIEW,
  EMPTY_TOPIC_PROGRESS,
  isAvailable,
  isMastered,
  scheduleReview,
  type TopicProgress,
} from "@/lib/gamification/mastery";
import { XP, levelForXp } from "@/lib/gamification/xp";
import { emptyProgress, progressSchema, type PersistedProgress } from "./schema";

export type Stage = "learn" | "explore" | "solve" | "build" | "defend";

export interface StageState {
  /** Feedback from the most recent check submission, cleared on navigation. */
  lastRun: (GradeSet & { at: number }) | null;
  defenseSavedAt: number | null;
}

export interface StoreState extends PersistedProgress {
  hydrated: boolean;
  storageWarning: string | null;
  stages: Record<string, StageState>;
  /** Transient: set after an award so the UI can show a toast. */
  lastAward: { xp: number; label: string; at: number } | null;

  setHydrated: () => void;
  setStorageWarning: (message: string | null) => void;
  markActive: (now?: number) => void;

  submitChecks: (topicId: string, answers: Record<string, unknown>, now?: number) => GradeSet;
  submitDefense: (topicId: string, text: string, now?: number) => void;
  recordSimRun: (topicId: string | null, passed: boolean, now?: number) => void;
  submitAssessment: (
    assessmentId: string,
    input: { score: number; analysis: string; evidence?: Record<string, unknown> },
    now?: number,
  ) => { passed: boolean; xp: number };
  reviewTopic: (topicId: string, answers: Record<string, unknown>, simulationPassed: boolean, now?: number) => GradeSet;

  /**
   * Quest progress. `completeStep` records a step the learner actually
   * engaged with (answered a seeded check correctly, finished an experiment,
   * passed a lab objective). It grants a small amount of XP the first time a
   * quest step is completed, and nothing on repeats — so XP tracks learning,
   * never page views.
   */
  completeStep: (topicId: string, stepId: string, xp?: number, now?: number) => number;
  completeChapter: (topicId: string, chapterId: string, now?: number) => void;
  markRecapSeen: (topicId: string, now?: number) => void;

  resetAll: () => void;
}

export const STORAGE_KEY = "sda-progress-v2";

const dayKey = (timestamp: number): string => new Date(timestamp).toISOString().slice(0, 10);

function withTopic(state: StoreState, topicId: string, patch: Partial<TopicProgress>): Record<string, TopicProgress> {
  const current = state.topics[topicId] ?? EMPTY_TOPIC_PROGRESS;
  return { ...state.topics, [topicId]: { ...current, ...patch } };
}

/** Is the topic's mastery condition satisfied by this progress record? */
function meetsMastery(topicId: string, progress: TopicProgress): boolean {
  if (!progress.checksPassed) return false;
  const topic = topicById(topicId);
  return topic.simulation === null || progress.simulationPassed;
}

function unlockedAchievements(
  state: Pick<PersistedProgress, "xp" | "topics" | "assessments" | "simRuns" | "activeDays">,
): string[] {
  const mastered = TOPICS.filter((t) => isMastered(state.topics, t.id)).length;
  const phaseCleared = (phase: PhaseId) =>
    TOPICS.filter((t) => t.phase === phase).every((t) => isMastered(state.topics, t.id));
  const streak = state.activeDays.length;

  return ACHIEVEMENTS.filter((achievement) => {
    switch (achievement.rule.type) {
      case "topics_mastered":
        return mastered >= achievement.rule.count;
      case "topic_mastered":
        return isMastered(state.topics, achievement.rule.topicId);
      case "assessment_passed":
        return state.assessments[achievement.rule.assessmentId]?.passed === true;
      case "phase_completed":
        return phaseCleared(achievement.rule.phase);
      case "streak_days":
        return streak >= achievement.rule.count;
      case "simulations_run":
        return state.simRuns >= achievement.rule.count;
      case "xp_at_least":
        return state.xp >= achievement.rule.value;
      default:
        return false;
    }
  }).map((a) => a.id);
}

export const useProgressStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...emptyProgress(),
      hydrated: false,
      storageWarning: null,
      stages: {},
      lastAward: null,

      setHydrated: () => set({ hydrated: true }),
      setStorageWarning: (storageWarning) => set({ storageWarning }),

      markActive: (now = Date.now()) => {
        const day = dayKey(now);
        if (get().activeDays.includes(day)) {
          set({ activeDays: get().activeDays, });
          return;
        }
        set({ activeDays: [...get().activeDays, day].slice(-400) });
      },

      submitChecks: (topicId, answers, now = Date.now()) => {
        const content = contentFor(topicId);
        const graded = gradeSet(content.checks, answers);
        const state = get();
        const previous = state.topics[topicId] ?? EMPTY_TOPIC_PROGRESS;
        const checksPassed = previous.checksPassed || graded.allCorrect;
        const updated: TopicProgress = {
          ...previous,
          attempts: previous.attempts + 1,
          bestAccuracy: Math.max(previous.bestAccuracy, graded.accuracy),
          checksPassed,
          lastStudiedAt: now,
        };
        const masteredNow = updated.masteredAt === null && meetsMastery(topicId, updated);
        const masteryRecord: TopicProgress = masteredNow
          ? { ...updated, masteredAt: now, review: { ...EMPTY_REVIEW } }
          : updated;

        const topic = topicById(topicId);
        const xpGain = masteredNow ? topic.baseXp + (graded.accuracy === 1 ? 20 : 0) : 0;

        set({
          topics: { ...state.topics, [topicId]: masteryRecord },
          xp: state.xp + xpGain,
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
          stages: {
            ...state.stages,
            [topicId]: { lastRun: { ...graded, at: now }, defenseSavedAt: state.stages[topicId]?.defenseSavedAt ?? null },
          },
          lastAward: xpGain > 0 ? { xp: xpGain, label: `${topic.title} mastered`, at: now } : state.lastAward,
        });
        return graded;
      },

      submitDefense: (topicId, text, now = Date.now()) => {
        const state = get();
        const previous = state.topics[topicId] ?? EMPTY_TOPIC_PROGRESS;
        set({
          topics: withTopic(state, topicId, { defense: text.slice(0, 4000), lastStudiedAt: now }),
          stages: {
            ...state.stages,
            [topicId]: {
              lastRun: state.stages[topicId]?.lastRun ?? null,
              defenseSavedAt: now,
            },
          },
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
        });
        void previous;
      },

      recordSimRun: (topicId, passed, now = Date.now()) => {
        const state = get();
        if (!topicId) {
          set({ simRuns: state.simRuns + 1 });
          return;
        }
        const previous = state.topics[topicId] ?? EMPTY_TOPIC_PROGRESS;
        const simulationPassed = previous.simulationPassed || passed;
        const updated: TopicProgress = {
          ...previous,
          simulationPassed,
          lastStudiedAt: now,
        };
        const masteredNow = updated.masteredAt === null && meetsMastery(topicId, updated);
        const masteryRecord: TopicProgress = masteredNow
          ? { ...updated, masteredAt: now, review: { ...EMPTY_REVIEW } }
          : updated;
        const topic = topicById(topicId);
        set({
          topics: { ...state.topics, [topicId]: masteryRecord },
          simRuns: state.simRuns + 1,
          xp: state.xp + (masteredNow ? topic.baseXp : 0),
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
          lastAward: masteredNow ? { xp: topic.baseXp, label: `${topic.title} mastered`, at: now } : state.lastAward,
        });
      },

      submitAssessment: (assessmentId, input, now = Date.now()) => {
        const state = get();
        const assessment = ASSESSMENTS.find((a) => a.id === assessmentId);
        if (!assessment) return { passed: false, xp: 0 };
        const previouslyPassed = state.assessments[assessmentId]?.passed === true;
        const passed = input.score >= assessment.minPassScore;
        const attempts = (state.assessments[assessmentId]?.attempts ?? 0) + 1;
        const xpGain = passed && !previouslyPassed
          ? (assessment.kind === "boss" ? XP.BOSS_PASS : XP.MILESTONE_PASS)
          : 0;

        set({
          assessments: {
            ...state.assessments,
            [assessmentId]: {
              assessmentId,
              passed: passed || previouslyPassed,
              score: Math.max(input.score, state.assessments[assessmentId]?.score ?? 0),
              attempts,
              passedAt: passed ? (state.assessments[assessmentId]?.passedAt ?? now) : null,
              analysis: input.analysis.slice(0, 8000),
              evidence: input.evidence,
            },
          },
          xp: state.xp + xpGain,
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
          lastAward: xpGain > 0 ? { xp: xpGain, label: assessment.title, at: now } : state.lastAward,
        });
        return { passed, xp: xpGain };
      },

      reviewTopic: (topicId, answers, simulationPassed, now = Date.now()) => {
        const content = contentFor(topicId);
        const graded = gradeSet(content.review, answers);
        const state = get();
        const previous = state.topics[topicId] ?? EMPTY_TOPIC_PROGRESS;
        const grade = reviewGrade(graded.accuracy, simulationPassed);
        const review = scheduleReview(previous.review, grade, now);
        const xpGain = grade >= 3 ? XP.REVIEW_PASS : 0;
        set({
          topics: withTopic(state, topicId, { review, lastStudiedAt: now }),
          xp: state.xp + xpGain,
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
          stages: {
            ...state.stages,
            [topicId]: { lastRun: { ...graded, at: now }, defenseSavedAt: state.stages[topicId]?.defenseSavedAt ?? null },
          },
        });
        return graded;
      },

      completeStep: (topicId, stepId, xp = 0, now = Date.now()) => {
        const state = get();
        const current = state.quests[topicId] ?? { completed: [], chapters: [], recapSeen: false, updatedAt: null };
        if (current.completed.includes(stepId)) return 0;
        const award = Math.max(0, xp);
        set({
          quests: {
            ...state.quests,
            [topicId]: {
              ...current,
              completed: [...current.completed, stepId],
              updatedAt: now,
            },
          },
          xp: state.xp + award,
          activeDays: state.activeDays.includes(dayKey(now)) ? state.activeDays : [...state.activeDays, dayKey(now)],
          lastAward: award > 0 ? { xp: award, label: "Quest progress", at: now } : state.lastAward,
        });
        return award;
      },

      completeChapter: (topicId, chapterId, now = Date.now()) => {
        const state = get();
        const current = state.quests[topicId] ?? { completed: [], chapters: [], recapSeen: false, updatedAt: null };
        if (current.chapters.includes(chapterId)) return;
        set({
          quests: {
            ...state.quests,
            [topicId]: { ...current, chapters: [...current.chapters, chapterId], updatedAt: now },
          },
        });
      },

      markRecapSeen: (topicId, now = Date.now()) => {
        const state = get();
        const current = state.quests[topicId] ?? { completed: [], chapters: [], recapSeen: false, updatedAt: null };
        if (current.recapSeen) return;
        set({
          quests: {
            ...state.quests,
            [topicId]: { ...current, recapSeen: true, updatedAt: now },
          },
        });
      },

      resetAll: () => {
        set({ ...emptyProgress(), stages: {}, quests: {}, lastAward: null, hydrated: true, storageWarning: null });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 2,
      partialize: (state) => ({
        version: state.version,
        xp: state.xp,
        topics: state.topics,
        assessments: state.assessments,
        simRuns: state.simRuns,
        activeDays: state.activeDays,
        activeSeconds: state.activeSeconds,
        createdAt: state.createdAt,
        stages: state.stages,
        quests: state.quests,
      }),
      merge: (persisted, current) => {
        const candidate = persisted as Partial<StoreState> | undefined;
        if (!candidate) return current;
        const validated = progressSchema.safeParse({
          version: 1,
          xp: candidate.xp ?? 0,
          topics: candidate.topics ?? {},
          assessments: candidate.assessments ?? {},
          simRuns: candidate.simRuns ?? 0,
          activeDays: candidate.activeDays ?? [],
          activeSeconds: candidate.activeSeconds ?? 0,
          createdAt: candidate.createdAt ?? Date.now(),
          quests: candidate.quests ?? {},
        });
        if (!validated.success) {
          return { ...current, storageWarning: "Your saved progress could not be read and was reset. A new log has been started." };
        }
        return { ...current, ...validated.data, stages: candidate.stages ?? {}, quests: { ...current.quests, ...validated.data.quests }, hydrated: true };
      },
      onRehydrateStorage: () => (state) => {
        if (state) state.setHydrated();
      },
    },
  ),
);

// ───────────────────────── selectors (framework-free) ─────────────────────────

export function selectMasteredTopics(state: PersistedProgress): string[] {
  return TOPICS.filter((t) => isMastered(state.topics, t.id)).map((t) => t.id);
}

export function selectNextTopic(state: PersistedProgress): string | null {
  for (const topic of TOPICS) {
    if (isMastered(state.topics, topic.id)) continue;
    if (isAvailable(topic.id, state.topics)) return topic.id;
  }
  return null;
}

export function selectPhaseProgress(state: PersistedProgress, phase: PhaseId) {
  const topics = TOPICS.filter((t) => t.phase === phase);
  const mastered = topics.filter((t) => isMastered(state.topics, t.id)).length;
  return { mastered, total: topics.length };
}

export function selectAchievements(state: PersistedProgress): string[] {
  return unlockedAchievements(state);
}

export function selectLevel(state: PersistedProgress) {
  return levelForXp(state.xp);
}

export function selectStreak(state: PersistedProgress, now = Date.now()): number {
  const days = new Set(state.activeDays);
  const cursor = new Date(now);
  const key = (d: Date) => d.toISOString().slice(0, 10);
  if (!days.has(key(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let streak = 0;
  while (days.has(key(cursor))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

/** Questions for a topic in a given mode — used by the learning room. */
export function questionsFor(topicId: string, mode: "checks" | "review"): Question[] {
  const content = contentFor(topicId);
  return mode === "checks" ? content.checks : content.review;
}

export { EMPTY_REVIEW, EMPTY_TOPIC_PROGRESS };
