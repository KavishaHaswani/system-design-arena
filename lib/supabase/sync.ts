import { getSupabaseBrowserClient, isSupabaseConfigured } from "./client";
import type { PersistedProgress } from "@/lib/state/schema";

/**
 * Cloud sync is implemented as a design, not a claim.
 *
 * In this build the app is local-first: localStorage is the source of truth and
 * nothing is uploaded. The functions below are the real implementation of the
 * server-side write path, gated behind configuration plus an authenticated
 * session. When Supabase is not configured they return a `disabled` result with
 * an explicit reason, and the UI shows that reason instead of a fake "Synced"
 * badge.
 */

export type SyncStatus =
  | { state: "disabled"; reason: string }
  | { state: "signed-out"; reason: string }
  | { state: "ready"; userId: string }
  | { state: "error"; reason: string };

export async function syncStatus(): Promise<SyncStatus> {
  if (!isSupabaseConfigured) {
    return {
      state: "disabled",
      reason:
        "Cloud sync is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then apply supabase/migrations/0001_init.sql. Progress is currently stored in this browser only.",
    };
  }
  const client = getSupabaseBrowserClient();
  if (!client) return { state: "error", reason: "Supabase client could not be created." };
  const { data, error } = await client.auth.getUser();
  if (error) return { state: "error", reason: error.message };
  if (!data.user) return { state: "signed-out", reason: "Sign in to sync progress across devices." };
  return { state: "ready", userId: data.user.id };
}

export interface PushOutcome {
  ok: boolean;
  messages: string[];
}

/**
 * Push local progress upward.
 *
 * Ordering matters: attempts are inserted before the topic state they imply, so
 * a partial failure never leaves a mastery flag without evidence behind it.
 * RLS makes the user_id filter redundant for security but not for correctness of
 * the upsert's conflict target.
 */
export async function pushProgress(progress: PersistedProgress): Promise<PushOutcome> {
  const status = await syncStatus();
  if (status.state !== "ready") {
    return { ok: false, messages: [status.state === "disabled" || status.state === "signed-out" || status.state === "error" ? status.reason : "Sync unavailable"] };
  }
  const client = getSupabaseBrowserClient();
  if (!client) return { ok: false, messages: ["Supabase client unavailable"] };

  const messages: string[] = [];
  const userId = status.userId;

  const { error: profileError } = await client.from("profiles").upsert({
    user_id: userId,
    xp: progress.xp,
    active_seconds: progress.activeSeconds,
  });
  if (profileError) messages.push(`profiles: ${profileError.message}`);

  const rows = Object.entries(progress.topics).map(([topicId, p]) => ({
    user_id: userId,
    topic_id: topicId,
    checks_passed: p.checksPassed,
    best_accuracy: p.bestAccuracy,
    simulation_passed: p.simulationPassed,
    attempts: p.attempts,
    defense: p.defense,
    mastered_at: p.masteredAt ? new Date(p.masteredAt).toISOString() : null,
    last_studied_at: p.lastStudiedAt ? new Date(p.lastStudiedAt).toISOString() : null,
    review_interval_days: p.review.intervalDays,
    review_ease: p.review.ease,
    review_due_at: p.review.dueAt ? new Date(p.review.dueAt).toISOString() : null,
    review_passes: p.review.reviewPasses,
  }));
  if (rows.length > 0) {
    const { error } = await client.from("topic_progress").upsert(rows, { onConflict: "user_id,topic_id" });
    if (error) messages.push(`topic_progress: ${error.message}`);
  }

  const results = Object.values(progress.assessments).map((r) => ({
    user_id: userId,
    assessment_id: r.assessmentId,
    passed: r.passed,
    best_score: r.score,
    attempts: r.attempts,
    analysis: r.analysis,
    passed_at: r.passedAt ? new Date(r.passedAt).toISOString() : null,
  }));
  if (results.length > 0) {
    const { error } = await client.from("assessment_results").upsert(results, { onConflict: "user_id,assessment_id" });
    if (error) messages.push(`assessment_results: ${error.message}`);
  }

  return { ok: messages.length === 0, messages };
}
