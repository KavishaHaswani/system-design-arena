import { topicById } from "@/lib/curriculum/topics";
import type { Block, Question, TopicContent } from "@/lib/curriculum/types";
import type { Chapter, Quest, Step } from "./types";

/**
 * Derive a quest from the legacy block-based lesson.
 *
 * The block content is the canonical written record; this turns it into the
 * same chapter/step shape the authored quests use, so every topic gets the new
 * experience immediately. The rules are deliberately simple:
 *
 *   - each `heading` opens a new chapter (its title is the goal for that
 *     chapter, and the heading's following blocks become its steps);
 *   - blocks before the first heading form the opening chapter;
 *   - a `tryIt` block becomes a lab step attached to the topic's simulator;
 *   - the topic's knowledge checks become a final mastery chapter.
 *
 * Authored quests always win over derived ones.
 */

const scenarioMap: Record<string, Quest["chapters"][number]["steps"][number]["kind"]> = {};

/** A heading with a concrete anchor gives some chapters a fitting first beat. */
function firstStepFor(topicId: string, title: string): Step {
  return {
    id: `${topicId}-auto-open-${slug(title)}`,
    kind: "story",
    kicker: "CHAPTER",
    text: `This chapter is about ${lowerFirst(title.replace(/^\d+\.\s*/, ""))}. Read the idea, look at the example, then answer the check before moving on.`,
  };
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "section";

const lowerFirst = (text: string) => (text ? text[0]!.toLowerCase() + text.slice(1) : text);

function blockToStep(topicId: string, block: Block, index: number, gradedSim: string | null): Step | null {
  const id = `${topicId}-auto-b${index}`;
  switch (block.kind) {
    case "prose":
      return { id, kind: "story", text: block.text };
    case "list":
      return { id, kind: "list", ordered: block.ordered, items: block.items };
    case "formula":
      return { id, kind: "formula", label: block.label, expression: block.expression, note: block.note };
    case "callout":
      return { id, kind: "insight", tone: block.tone, title: block.title, text: block.text };
    case "table":
      return { id, kind: "table", caption: block.caption, columns: block.columns, rows: block.rows };
    case "flow":
      return { id, kind: "flow", title: block.title, steps: block.steps };
    case "code":
      return { id, kind: "code", language: block.language, caption: block.caption, code: block.code };
    case "compare":
      return { id, kind: "compare", leftTitle: block.leftTitle, rightTitle: block.rightTitle, rows: block.rows };
    case "tryIt":
      return {
        id,
        kind: "lab",
        slug: block.simulation,
        instruction: block.instruction,
        // A lab counts toward the mastery condition only when it is the
        // simulator this topic's mastery actually requires.
        graded: gradedSim === block.simulation,
      };
    case "heading":
      return null;
  }
}

function checkStep(topicId: string, question: Question, index: number): Step {
  return { id: `${topicId}-auto-q-${index}-${question.id}`, kind: "question", role: "check", question };
}

export function deriveQuest(content: TopicContent): Quest {
  const topicId = content.topicId;
  const gradedSim = topicById(topicId).simulation;
  const chapters: Chapter[] = [];
  let current: { title: string; blocks: { block: Block; index: number }[]; lead: string | null } = {
    title: "Overview",
    blocks: [],
    lead: null,
  };

  const flush = () => {
    if (current.blocks.length === 0 && current.lead === null) return;
    const steps: Step[] = [];
    if (current.lead) steps.push(firstStepFor(topicId, current.lead));
    for (const { block, index } of current.blocks) {
      const step = blockToStep(topicId, block, index, gradedSim);
      if (step) steps.push(step);
    }
    if (steps.length === 0) return;
    const leadText = content.lesson.blocks.find((b) => b.kind === "prose");
    const chapterTitle = current.title;
    chapters.push({
      id: `${topicId}-ch-${chapters.length}`,
      kicker: `CHAPTER ${chapters.length + 1}`,
      title: chapterTitle,
      goal: chapterTitle,
      steps,
    });
    void leadText;
  };

  // Split the blocks into chapters at each heading.
  let proseBuffer: string | null = null;
  content.lesson.blocks.forEach((block, index) => {
    if (block.kind === "heading") {
      if (proseBuffer !== null) {
        current.lead = current.title === "Overview" ? proseBuffer : current.lead;
        proseBuffer = null;
      }
      flush();
      current = { title: block.text, blocks: [], lead: null };
      return;
    }
    current.blocks.push({ block, index });
  });
  if (current.lead === null && current.title === "Overview" && current.blocks.length > 0) {
    const firstProse = current.blocks.find((b) => b.block.kind === "prose");
    if (firstProse) current.lead = firstProse.block.kind === "prose" ? firstProse.block.text : null;
  }
  flush();

  // Give the opening chapter a scenario-like beat if it has none.
  if (chapters.length === 0) {
    chapters.push({
      id: `${topicId}-ch-0`,
      kicker: "CHAPTER 1",
      title: content.lesson.objectives[0] ?? "Overview",
      goal: content.lesson.objectives[0] ?? "Overview",
      steps: [{ id: `${topicId}-auto-intro`, kind: "story", kicker: "CHAPTER", text: content.lesson.objectives.join(" ") || "Let's begin." }],
    });
  }

  // If the topic has a simulator that the blocks never referenced, attach it
  // as its own chapter so the objective is reachable from inside the quest.
  const hasLabStep = chapters.some((chapter) => chapter.steps.some((step) => step.kind === "lab"));
  if (gradedSim && !hasLabStep) {
    chapters.push({
      id: `${topicId}-sim`,
      kicker: `CHAPTER ${chapters.length + 1}`,
      title: "Test it in the simulator",
      goal: "Meet the simulator objective that mastery requires.",
      steps: [
        {
          id: `${topicId}-auto-sim`,
          kind: "lab",
          slug: gradedSim,
          instruction:
            "Change one variable at a time. The objective below is graded by the model itself, so it cannot be satisfied by a lucky slider position.",
          graded: true,
        },
      ],
    });
  }

  // The knowledge checks are the final mastery chapter.
  const checks = content.checks;
  if (checks.length > 0) {
    chapters.push({
      id: `${topicId}-mastery`,
      kicker: "FINAL CHAPTER",
      title: "Mastery check",
      goal: "Apply the ideas to scenarios you have not seen before.",
      mastery: true,
      steps: checks.map((question, i) => checkStep(topicId, question, i)),
    });
  }

  return {
    topicId,
    origin: "derived",
    outcomes: content.lesson.objectives,
    chapters,
    recap: content.lesson.objectives,
  };
}
