"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Clock, ShieldCheck } from "lucide-react";
import { assessmentById } from "@/lib/curriculum/assessments";
import { topicById } from "@/lib/curriculum/topics";
import { analysisPoints, gradeAssessment, MIN_CHARS } from "@/lib/gamification/assessment";
import { isMastered } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import { SimFrame } from "@/components/sim/sim-frame";
import { Empty, Pill } from "@/components/ui/primitives";

export function AssessmentRunner({ assessmentId }: { assessmentId: string }) {
  const assessment = assessmentById(assessmentId);
  const state = useProgressStore();
  const points = useMemo(() => analysisPoints(assessment), [assessment]);
  const [responses, setResponses] = useState<string[]>(() => points.map(() => ""));
  const [simPassed, setSimPassed] = useState(false);
  const [submitted, setSubmitted] = useState<null | ReturnType<typeof gradeAssessment>>(null);
  const [elapsed, setElapsed] = useState(0);

  const existing = state.assessments[assessmentId];
  const unlocked = assessment.requires.every((id) => isMastered(state.topics, id));
  const graded = useMemo(() => gradeAssessment(assessment, { responses, simulationPassed: simPassed }), [assessment, responses, simPassed]);

  // A real clock, not a decorative progress bar: the interview timebox is the point.
  useEffect(() => {
    const start = Date.now();
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const submit = () => {
    const result = gradeAssessment(assessment, { responses, simulationPassed: simPassed });
    state.submitAssessment(assessmentId, { score: result.score, analysis: JSON.stringify(responses), evidence: { simPassed } });
    setSubmitted(result);
  };

  if (!unlocked) {
    return (
      <div className="stack">
        <Link href="/arena" className="text-link">
          <ArrowLeft size={14} /> Challenge arena
        </Link>
        <Empty>
          <strong>This assessment is locked</strong>
          <p>Master the prerequisite topics first. Mastery means every knowledge check correct and, where present, the simulator objective met.</p>
          <div className="row wrap" style={{ gap: 6 }}>
            {assessment.requires.map((id) => (
              <Link key={id} href={`/learn/${id}`} className="chip">
                {isMastered(state.topics, id) ? "✓" : "○"} {topicById(id).title}
              </Link>
            ))}
          </div>
          <p className="control-note">You may still read the scenario below — the brief is not secret, the credential is.</p>
          <p className="callout-copy">{assessment.scenario}</p>
        </Empty>
      </div>
    );
  }

  const minutes = Math.floor(elapsed / 60);
  const seconds = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="stack">
      <Link href="/arena" className="text-link">
        <ArrowLeft size={14} /> Challenge arena
      </Link>

      <header className="page-head">
        <span className="eyebrow">{assessment.kind === "boss" ? "WORLD BOSS" : "MANDATORY CHECKPOINT"}</span>
        <h1>{assessment.title}</h1>
        <p className="scenario">{assessment.scenario}</p>
        <div className="row" style={{ gap: 6 }}>
          <Pill>
            <Clock size={11} style={{ verticalAlign: "-1px" }} /> {minutes}:{seconds}
          </Pill>
          <Pill>pass mark {Math.round(assessment.minPassScore * 100)}%</Pill>
          {assessment.simulation && <Pill tone="mint">graded simulator: {assessment.simulation}</Pill>}
          {existing?.passed && <Pill tone="mint">previously passed</Pill>}
        </div>
      </header>

      {assessment.simulation && (
        <SimFrame slug={assessment.simulation} onGraded={(passed) => setSimPassed(passed || simPassed)} />
      )}

      <section className="panel stack">
        <div className="split">
          <span className="eyebrow">Required analysis</span>
          <Pill tone={simPassed ? "mint" : undefined}>{simPassed ? "simulator objective met" : "simulator objective outstanding"}</Pill>
        </div>
        {points.map((point) => {
          const value = responses[point.index] ?? "";
          const outcome = graded.points[point.index];
          return (
            <div key={point.index} className="question">
              <label htmlFor={`p-${point.index}`} className="defense-prompt">
                <span className="q-index">{String(point.index + 1).padStart(2, "0")}</span>
                {point.text}
              </label>
              <textarea
                id={`p-${point.index}`}
                rows={4}
                value={value}
                disabled={submitted !== null}
                onChange={(e) =>
                  setResponses((current) => current.map((v, i) => (i === point.index ? e.target.value : v)))
                }
                placeholder={point.requiresFigure ? "Reason it through, and include a computed figure." : "Explain the mechanism and its consequence."}
              />
              <small className="mono">
                {value.trim().length}/{MIN_CHARS} characters{point.requiresFigure ? " · a computed figure is required" : ""}
              </small>
              {outcome && outcome.status !== "met" && <span className="warning">{outcome.status === "too_short" ? `Short by ${MIN_CHARS - outcome.chars} characters.` : outcome.status === "missing_figure" ? "No number found in this answer." : "No answer."}</span>}
            </div>
          );
        })}

        <div className="split">
          <span className="eyebrow dim">
            structural score {Math.round(graded.score * 100)}% · {graded.met}/{graded.total} points met
          </span>
          {submitted ? (
            <button type="button" className="button secondary" onClick={() => { setSubmitted(null); setResponses(points.map(() => "")); }}>
              New attempt
            </button>
          ) : (
            <button type="button" className="button" onClick={submit}>
              Submit for grading
            </button>
          )}
        </div>

        {submitted && (
          <div className={`verdict ${submitted.passed ? "pass" : "fail"}`}>
            <span className="eyebrow">{submitted.passed ? "PASSED" : "NOT YET"}</span>
            <p>{submitted.reason}</p>
            <p className="control-note">
              This is a structural check — length, completeness and the presence of computed figures. It is not semantic grading.
              The rubric below is what a human reviewer would apply to your answer.
            </p>
          </div>
        )}
      </section>

      <section className="panel stack-sm">
        <span className="eyebrow">Reviewer rubric</span>
        <ul className="bullet">
          {assessment.requiredAnalysis.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {submitted?.passed && (
          <p className="row">
            <ShieldCheck size={16} style={{ color: "var(--mint)" }} />
            Recorded. This credential now appears on your profile and in the world map.
          </p>
        )}
        <Link href="/profile" className="text-link">
          View your record <ArrowRight size={14} />
        </Link>
      </section>
    </div>
  );
}
