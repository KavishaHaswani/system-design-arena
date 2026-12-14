import type { Question, TopicContent } from "@/lib/curriculum/types";
import { TOPICS, topicById } from "@/lib/curriculum/topics";
import { PHASE_1_CONTENT } from "./phase-1";
import { PHASE_2_CONTENT } from "./phase-2";
import { PHASE_3_CONTENT } from "./phase-3";
import { PHASE_4_CONTENT } from "./phase-4";
import { PHASE_5_CONTENT } from "./phase-5";

export const TOPIC_CONTENT: TopicContent[] = [
  ...PHASE_1_CONTENT,
  ...PHASE_2_CONTENT,
  ...PHASE_3_CONTENT,
  ...PHASE_4_CONTENT,
  ...PHASE_5_CONTENT,
];

const byTopic = new Map(TOPIC_CONTENT.map((c) => [c.topicId, c]));

export function contentFor(topicId: string): TopicContent {
  const content = byTopic.get(topicId);
  if (!content) throw new Error(`No lesson content for topic: ${topicId}`);
  return content;
}

export function hasContent(topicId: string): boolean {
  return byTopic.has(topicId);
}

export const allQuestions: Question[] = TOPIC_CONTENT.flatMap((c) => [...c.checks, ...c.review]);

export function questionById(id: string): Question | undefined {
  return allQuestions.find((q) => q.id === id);
}

/** Topics with a lesson but no checks would be unmasterable — used by a test. */
export function topicsMissingContent(): string[] {
  return TOPICS.filter((t) => !byTopic.has(t.id)).map((t) => t.id);
}

export function contentCoverage() {
  const total = TOPICS.length;
  const covered = TOPICS.filter((t) => byTopic.has(t.id)).length;
  return { total, covered, percent: Math.round((covered / total) * 100) };
}

/** Sanity helper used by the coverage test and the diagnostics page. */
export function contentStats() {
  let blocks = 0;
  let words = 0;
  let numeric = 0;
  let mcq = 0;
  for (const content of TOPIC_CONTENT) {
    blocks += content.lesson.blocks.length;
    for (const block of content.lesson.blocks) {
      if (block.kind === "prose") words += block.text.split(/\s+/).length;
      if (block.kind === "callout") words += block.text.split(/\s+/).length;
      if (block.kind === "list") words += block.items.join(" ").split(/\s+/).length;
      if (block.kind === "table") words += block.rows.flat().join(" ").split(/\s+/).length;
    }
    for (const q of content.checks) {
      if (q.kind === "numeric") numeric++;
      else mcq++;
    }
  }
  return { topics: TOPIC_CONTENT.length, blocks, words, numeric, mcq };
}

export { topicById };
