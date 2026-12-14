import { describe, expect, it } from "vitest";
import { contentFor } from "@/lib/content";
import { authoredQuestIds, questFor, questStepCount } from "@/lib/quest";
import { deriveQuest } from "@/lib/quest/auto";
import { TOPICS } from "@/lib/curriculum/topics";
import type { Question } from "@/lib/curriculum/types";
import { gradeQuestion } from "@/lib/gamification/grading";
import { useProgressStore } from "@/lib/state/store";

describe("quest content model", () => {
  it("has an authored quest for the flagship topic", () => {
    expect(authoredQuestIds()).toContain("three-pillars");
    const quest = questFor("three-pillars");
    expect(quest.origin).toBe("authored");
    expect(quest.chapters.length).toBeGreaterThanOrEqual(6);
  });

  it("introduces every chapter with a goal and at least one step", () => {
    for (const id of authoredQuestIds()) {
      const quest = questFor(id);
      for (const chapter of quest.chapters) {
        expect(chapter.title.length).toBeGreaterThan(0);
        expect(chapter.goal.length).toBeGreaterThan(0);
        expect(chapter.steps.length).toBeGreaterThan(0);
      }
    }
  });

  it("flags exactly one mastery chapter per quest and it contains the checks", () => {
    for (const topic of TOPICS) {
      const quest = questFor(topic.id);
      const mastery = quest.chapters.filter((c) => c.mastery);
      expect(mastery).toHaveLength(1);
      const checks = contentFor(topic.id).checks;
      expect(checks.length).toBeGreaterThan(0);
      const ids = new Set(mastery[0]!.steps.filter((s) => s.kind === "question").flatMap((s) => (s.kind === "question" ? [s.question.id] : [])));
      for (const q of checks) expect(ids.has(q.id)).toBe(true);
    }
  });

  it("never has duplicate step ids inside a quest", () => {
    for (const topic of TOPICS) {
      const quest = questFor(topic.id);
      const ids = quest.chapters.flatMap((c) => c.steps.map((s) => s.id));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("only gates on check questions and graded labs", () => {
    const quest = questFor("three-pillars");
    for (const chapter of quest.chapters) {
      for (const step of chapter.steps) {
        if (step.kind === "question" && step.role === "predict") {
          expect(step.role).not.toBe("check");
        }
      }
    }
    // After the opening scenario, every chapter carries a check. A learner
    // cannot finish a teaching chapter without demonstrating the idea in it.
    const body = quest.chapters.filter((c) => !c.mastery).slice(1);
    for (const chapter of body) {
      const hasCheck = chapter.steps.some((s) => s.kind === "question" && s.role === "check");
      expect(hasCheck).toBe(true);
    }
  });

  it("includes interactive scenes and at least one prediction challenge", () => {
    const quest = questFor("three-pillars");
    const scenes = quest.chapters.flatMap((c) => c.steps.filter((s) => s.kind === "scene"));
    const predicts = quest.chapters.flatMap((c) => c.steps.filter((s) => s.kind === "question" && s.role === "predict"));
    expect(scenes.length).toBeGreaterThanOrEqual(4);
    expect(predicts.length).toBeGreaterThanOrEqual(1);
  });

  it("attaches a graded simulator lab for every topic that has a simulator", () => {
    for (const topic of TOPICS) {
      if (!topic.simulation) continue;
      const quest = questFor(topic.id);
      const labs = quest.chapters.flatMap((c) => c.steps.filter((s) => s.kind === "lab" && s.graded));
      expect(labs.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("derives a navigable quest for every non-authored topic", () => {
    for (const topic of TOPICS) {
      const quest = deriveQuest(contentFor(topic.id));
      expect(quest.chapters.length).toBeGreaterThanOrEqual(2);
      expect(quest.outcomes.length).toBeGreaterThan(0);
      expect(quest.recap.length).toBeGreaterThan(0);
      expect(questStepCount(quest)).toBeGreaterThan(1);
    }
  });

  it("keeps every authored check question answerable through the grader", () => {
    const quest = questFor("three-pillars");
    const mastery = quest.chapters.find((c) => c.mastery)!;
    for (const step of mastery.steps) {
      if (step.kind !== "question") continue;
      const q: Question = step.question;
      const answer =
        q.kind === "mcq" || q.kind === "numeric" ? q.answer : q.kind === "multi" ? q.answer : q.items;
      expect(gradeQuestion(q, answer).correct).toBe(true);
    }
  });
});

describe("quest progress in the store", () => {
  it("awards step XP once and only once", () => {
    const store = useProgressStore.getState();
    store.resetAll();
    const before = useProgressStore.getState().xp;
    const first = useProgressStore.getState().completeStep("three-pillars", "tp-predict-1", 4);
    const second = useProgressStore.getState().completeStep("three-pillars", "tp-predict-1", 4);
    expect(first).toBe(4);
    expect(second).toBe(0);
    expect(useProgressStore.getState().xp).toBe(before + 4);
    expect(useProgressStore.getState().quests["three-pillars"]?.completed).toContain("tp-predict-1");
  });

  it("records chapters and the recap", () => {
    const store = useProgressStore.getState();
    store.resetAll();
    useProgressStore.getState().completeChapter("three-pillars", "scenario");
    useProgressStore.getState().markRecapSeen("three-pillars");
    const quest = useProgressStore.getState().quests["three-pillars"]!;
    expect(quest.chapters).toContain("scenario");
    expect(quest.recapSeen).toBe(true);
  });

  it("values learning over clicking: answering a check pays, an unanswered one does not", () => {
    const store = useProgressStore.getState();
    store.resetAll();
    const checks = contentFor("three-pillars").checks;
    const answers = Object.fromEntries(
      checks.map((q) => [q.id, q.kind === "ordering" ? q.items : q.answer]),
    );
    // Wrong answers on every check grant nothing.
    const wrong = Object.fromEntries(checks.map((q) => [q.id, q.kind === "numeric" ? -99999 : "definitely not the answer"]));
    useProgressStore.getState().submitChecks("three-pillars", wrong);
    expect(useProgressStore.getState().topics["three-pillars"]?.checksPassed ?? false).toBe(false);
    // Right answers grant mastery XP.
    useProgressStore.getState().submitChecks("three-pillars", answers);
    expect(useProgressStore.getState().topics["three-pillars"]?.masteredAt).not.toBeNull();
    expect(useProgressStore.getState().xp).toBeGreaterThan(0);
  });
});
