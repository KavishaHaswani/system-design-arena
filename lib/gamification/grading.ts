import type { Question } from "@/lib/curriculum/types";

export interface QuestionResult {
  questionId: string;
  correct: boolean;
  expected: string;
  received: string;
  explanation: string;
  hint: string;
}

/** Parse a numeric answer leniently: strips units, thousands separators and %. */
export function parseNumeric(input: string): number | null {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/,/g, "")
    .replace(/(ms|qps|gb|mb|kb|tb|%|s|minutes|min|partitions|chunks|slots|reads\/s|req\/s|events\/s|mbps)$/u, "")
    .trim();
  if (cleaned === "") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Grade one answer. `response` is a string for numeric, the chosen label for mcq. */
export function gradeQuestion(question: Question, response: unknown): QuestionResult {
  const base = {
    questionId: question.id,
    explanation: question.explanation,
    hint: question.hint,
  };

  if (question.kind === "numeric") {
    const parsed = typeof response === "number" ? response : parseNumeric(String(response ?? ""));
    const tolerance = question.tolerance ?? Math.max(1e-9, Math.abs(question.answer) * 0.001);
    const correct = parsed !== null && Math.abs(parsed - question.answer) <= tolerance;
    return { ...base, correct, expected: `${question.answer}${question.unit ? ` ${question.unit}` : ""}`, received: String(response ?? "") };
  }

  if (question.kind === "mcq") {
    const correct = typeof response === "string" && response === question.answer;
    return { ...base, correct, expected: question.answer, received: String(response ?? "") };
  }

  if (question.kind === "multi") {
    const chosen = Array.isArray(response) ? [...response].map(String).sort() : [];
    const expected = [...question.answer].sort();
    const correct = chosen.length === expected.length && chosen.every((v, i) => v === expected[i]);
    return { ...base, correct, expected: question.answer.join(" · "), received: chosen.join(" · ") };
  }

  // ordering
  const chosen = Array.isArray(response) ? response.map(String) : [];
  const correct = chosen.length === question.items.length && chosen.every((v, i) => v === question.items[i]);
  return { ...base, correct, expected: question.items.join(" → "), received: chosen.join(" → ") };
}

export interface GradeSet {
  results: QuestionResult[];
  correct: number;
  total: number;
  accuracy: number;
  allCorrect: boolean;
}

export function gradeSet(questions: readonly Question[], answers: Record<string, unknown>): GradeSet {
  const results = questions.map((q) => gradeQuestion(q, answers[q.id]));
  const correct = results.filter((r) => r.correct).length;
  return {
    results,
    correct,
    total: results.length,
    accuracy: results.length === 0 ? 0 : correct / results.length,
    allCorrect: results.length > 0 && correct === results.length,
  };
}

/** Convert an accuracy plus sim result into a review grade on the SM-2 scale. */
export function reviewGrade(accuracy: number, simulationPassed: boolean): number {
  if (!simulationPassed) return 2;
  if (accuracy >= 1) return 5;
  if (accuracy >= 0.8) return 4;
  if (accuracy >= 0.6) return 3;
  return 2;
}
