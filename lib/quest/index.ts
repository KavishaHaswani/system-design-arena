import { contentFor } from "@/lib/content";
import { topicById } from "@/lib/curriculum/topics";
import { THREE_PILLARS_QUEST } from "./three-pillars";
import { deriveQuest } from "./auto";
import type { Quest } from "./types";

/**
 * The quest registry.
 *
 * Authored quests are hand-written learning sequences; everything else is
 * derived from the canonical block lesson by `deriveQuest`. A topic never has
 * *no* quest — it has either the authored one or a derived one, and the loader
 * says which so the interface can be honest about it.
 */
const AUTHORED: Record<string, Quest> = {
  "three-pillars": THREE_PILLARS_QUEST,
};

const cache = new Map<string, Quest>();

/**
 * Guarantee that the mastery chapter carries every knowledge check the topic
 * has. Authored quests describe the *journey* by hand, but the checks
 * themselves stay canonical in `content.checks` — so a quest pass and the
 * legacy `submitChecks` credential are always the same thing.
 */
function withCanonicalChecks(quest: Quest): Quest {
  const checks = contentFor(quest.topicId).checks;
  const present = new Set(
    quest.chapters.flatMap((c) =>
      c.steps.flatMap((s) => (s.kind === "question" ? [s.question.id] : [])),
    ),
  );
  const missing = checks.filter((q) => !present.has(q.id));
  if (missing.length === 0) return quest;
  const extra = missing.map((question) => ({
    id: `${quest.topicId}-check-${question.id}`,
    kind: "question" as const,
    role: "check" as const,
    question,
  }));
  const chapters = quest.chapters.map((c) =>
    c.mastery ? { ...c, steps: [...c.steps, ...extra] } : c,
  );
  return { ...quest, chapters };
}

function build(topicId: string): Quest {
  const authored = AUTHORED[topicId];
  const quest = authored ? withCanonicalChecks(authored) : deriveQuest(contentFor(topicId));
  return quest;
}

export function questFor(topicId: string): Quest {
  const cached = cache.get(topicId);
  if (cached) return cached;

  // Ensure the topic exists (throws a useful error if the id is wrong).
  topicById(topicId);

  const quest = build(topicId);
  cache.set(topicId, quest);
  return quest;
}

export function authoredQuestIds(): string[] {
  return Object.keys(AUTHORED);
}

/** Total steps a quest gates on, used for the quest progress bar. */
export function questStepCount(quest: Quest): number {
  return quest.chapters.reduce((n, chapter) => n + chapter.steps.length, 0);
}
