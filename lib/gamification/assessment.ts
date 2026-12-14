import type { AssessmentDef } from "@/lib/curriculum/types";

/**
 * Assessment grading.
 *
 * Two machine-checkable inputs:
 *   1. The graded simulator objective for this assessment (if it has one).
 *      The engine re-derives its own scenario, so this cannot be faked by a
 *      slider position.
 *   2. A written response per required analysis point. Each response must be
 *      substantive (>= MIN_CHARS) and, when the point asks for arithmetic, must
 *      contain a figure. This is a *structural* check — it verifies that the
 *      required analysis was actually attempted with quantitative evidence. It
 *      is not semantic grading, and the UI says so.
 *
 * A reviewer rubric is shown alongside so a human can grade the response
 * properly; the structural score exists so the campaign can gate progression
 * offline without inventing an LLM judgement.
 */

export const MIN_CHARS = 140;

const QUANTITY_REQUEST = /calculat|estimat|quantif|percent|ratio|size|sizing|budget|threshold|number|arithmetic|throughput|qps|ops per second/i;

export interface AnalysisPoint {
  index: number;
  text: string;
  requiresFigure: boolean;
}

export function analysisPoints(assessment: AssessmentDef): AnalysisPoint[] {
  return assessment.requiredAnalysis.map((text, index) => ({
    index,
    text,
    requiresFigure: QUANTITY_REQUEST.test(text),
  }));
}

export type PointOutcome =
  | { status: "met" }
  | { status: "too_short"; chars: number }
  | { status: "missing_figure" }
  | { status: "empty" };

export interface AssessmentGrade {
  score: number;
  passed: boolean;
  simulationSatisfied: boolean;
  simulationWeight: number;
  textWeight: number;
  points: PointOutcome[];
  met: number;
  total: number;
  reason: string;
}

export function gradeAssessment(
  assessment: AssessmentDef,
  input: { responses: string[]; simulationPassed: boolean },
): AssessmentGrade {
  const points = analysisPoints(assessment);
  const outcomes: PointOutcome[] = points.map((point) => {
    const response = (input.responses[point.index] ?? "").trim();
    if (response.length === 0) return { status: "empty" };
    if (response.length < MIN_CHARS) return { status: "too_short", chars: response.length };
    if (point.requiresFigure && !/\d/.test(response)) return { status: "missing_figure" };
    return { status: "met" };
  });

  const met = outcomes.filter((o) => o.status === "met").length;
  const hasSimulation = assessment.simulation !== undefined;
  const simulationWeight = hasSimulation ? 0.4 : 0;
  const textWeight = 1 - simulationWeight;
  const simulationSatisfied = hasSimulation ? input.simulationPassed : true;

  const textScore = points.length === 0 ? 1 : met / points.length;
  const score = Math.round((textScore * textWeight + (simulationSatisfied ? simulationWeight : 0)) * 100) / 100;
  const passed = score >= assessment.minPassScore && simulationSatisfied && met === points.length;

  let reason: string;
  if (passed) {
    reason = `Passed with ${Math.round(score * 100)}% — every required analysis point answered and the simulator objective met.`;
  } else if (hasSimulation && !simulationSatisfied) {
    reason = `The graded simulator objective has not been met, so at most ${Math.round(textWeight * 100)}% of the score is available (pass mark ${Math.round(assessment.minPassScore * 100)}%).`;
  } else if (met < points.length) {
    const missing = outcomes
      .map((outcome, i) => (outcome.status === "met" ? null : `${i + 1} (${describe(outcome)})`))
      .filter((v): v is string => v !== null);
    reason = `Analysis incomplete at point${missing.length > 1 ? "s" : ""} ${missing.join(", ")}.`;
  } else {
    reason = `Score ${Math.round(score * 100)}% is below the ${Math.round(assessment.minPassScore * 100)}% pass mark.`;
  }

  return { score, passed, simulationSatisfied, simulationWeight, textWeight, points: outcomes, met, total: points.length, reason };
}

function describe(outcome: PointOutcome): string {
  switch (outcome.status) {
    case "empty":
      return "no response";
    case "too_short":
      return `${outcome.chars} characters, ${MIN_CHARS} required`;
    case "missing_figure":
      return "needs a computed figure";
    case "met":
      return "met";
  }
}
