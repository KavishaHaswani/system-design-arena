import { z } from "zod";

/**
 * The persisted progress document. Validated on read: a corrupted or
 * hand-edited localStorage entry must not crash the app, so we parse defensively
 * and fall back to an empty state with a warning.
 */
export const questStepSchema = z.object({
  /** Step ids the learner has completed in this topic's quest. */
  completed: z.array(z.string()).default([]),
  /** Ids of chapters finished (all gating steps done and checks passed). */
  chapters: z.array(z.string()).default([]),
  /** Whether the closing recap has been revealed. */
  recapSeen: z.boolean().default(false),
  updatedAt: z.number().int().nullable().default(null),
});

export const reviewSchema = z.object({
  intervalDays: z.number().int().min(0).max(365),
  ease: z.number().min(1.3).max(3),
  dueAt: z.number().int().nullable(),
  reviewPasses: z.number().int().min(0),
});

export const topicProgressSchema = z.object({
  checksPassed: z.boolean(),
  bestAccuracy: z.number().min(0).max(1),
  simulationPassed: z.boolean(),
  attempts: z.number().int().min(0),
  masteredAt: z.number().int().nullable(),
  lastStudiedAt: z.number().int().nullable(),
  defense: z.string().max(4000),
  review: reviewSchema,
});

export const assessmentResultSchema = z.object({
  assessmentId: z.string(),
  passed: z.boolean(),
  score: z.number().min(0).max(1),
  attempts: z.number().int().min(1),
  passedAt: z.number().int().nullable(),
  analysis: z.string().max(8000),
  evidence: z.record(z.string(), z.unknown()).optional(),
});

export const progressSchema = z.object({
  version: z.literal(1),
  xp: z.number().int().min(0),
  topics: z.record(z.string(), topicProgressSchema),
  assessments: z.record(z.string(), assessmentResultSchema),
  simRuns: z.number().int().min(0),
  activeDays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  activeSeconds: z.number().int().min(0),
  createdAt: z.number().int(),
  quests: z.record(z.string(), questStepSchema).default({}),
});

export type PersistedProgress = z.infer<typeof progressSchema>;
export type PersistedQuest = z.infer<typeof questStepSchema>;
export type PersistedAssessment = z.infer<typeof assessmentResultSchema>;

export const emptyProgress = (): PersistedProgress => ({
  version: 1,
  xp: 0,
  topics: {},
  assessments: {},
  simRuns: 0,
  activeDays: [],
  activeSeconds: 0,
  createdAt: Date.now(),
  quests: {},
});

export type LoadOutcome =
  | { kind: "fresh" }
  | { kind: "loaded"; data: PersistedProgress }
  | { kind: "corrupt"; raw: string };

export function loadProgress(raw: string | null): LoadOutcome {
  if (raw === null) return { kind: "fresh" };
  try {
    const parsed = progressSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return { kind: "corrupt", raw };
    return { kind: "loaded", data: parsed.data };
  } catch {
    return { kind: "corrupt", raw };
  }
}
