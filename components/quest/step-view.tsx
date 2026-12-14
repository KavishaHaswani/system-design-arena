"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Lightbulb, RotateCcw, X } from "lucide-react";
import type { Question } from "@/lib/curriculum/types";
import { gradeQuestion, type QuestionResult } from "@/lib/gamification/grading";
import type { Step } from "@/lib/quest/types";
import { Scene } from "./scene-registry";
import { SimFrame } from "@/components/sim/sim-frame";

interface StepContext {
  /** Report that this step is complete; the return value is the XP granted. */
  complete: (stepId: string, xp?: number) => number;
  /** Report a simulator objective result for a lab step. */
  labResult: (passed: boolean) => void;
  /** Whether the step already counts as done from a previous visit. */
  completed: boolean;
}

function QuestionView({
  question,
  role,
  onCorrect,
  completed,
}: {
  question: Question;
  role: "predict" | "check";
  onCorrect: () => void;
  completed: boolean;
}) {
  const [answer, setAnswer] = useState<unknown>(undefined);
  const [result, setResult] = useState<QuestionResult | null>(null);
  const [order, setOrder] = useState<string[]>([]);

  const submit = (value: unknown) => {
    const graded = gradeQuestion(question, value);
    setResult(graded);
    if (graded.correct) onCorrect();
  };

  const retry = () => {
    setResult(null);
    setAnswer(undefined);
    setOrder([]);
  };

  const locked = result?.correct === true || (completed && result === null);

  return (
    <div className={`quest-question ${result ? (result.correct ? "ok" : "bad") : ""}`}>
      <div className="qq-head">
        <span className={`qq-badge ${role}`}>{role === "predict" ? "PREDICT" : "CHECK"}</span>
        <p className="qq-prompt">{question.prompt}</p>
      </div>

      {question.kind === "mcq" && (
        <div className="qq-options" role="radiogroup" aria-label={question.prompt}>
          {question.options.map((option) => {
            const chosen = answer === option;
            const isAnswer = result && option === question.answer;
            const wrong = result && chosen && !result.correct;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={chosen}
                disabled={result?.correct === true}
                className={`qq-option${chosen ? " selected" : ""}${isAnswer ? " correct" : ""}${wrong ? " incorrect" : ""}`}
                onClick={() => setAnswer(option)}
              >
                <span>{option}</span>
                {isAnswer && <Check size={15} aria-hidden="true" />}
                {wrong && <X size={15} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}

      {question.kind === "numeric" && (
        <div className="qq-numeric">
          <input
            type="text"
            inputMode="decimal"
            aria-label={question.prompt}
            value={typeof answer === "string" ? answer : ""}
            disabled={result?.correct === true}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="value"
          />
          {question.unit ? <span>{question.unit}</span> : null}
        </div>
      )}

      {question.kind === "multi" && (
        <div className="qq-options" role="group" aria-label={question.prompt}>
          {question.options.map((option) => {
            const chosen = Array.isArray(answer) && (answer as string[]).includes(option);
            const shouldBe = result && question.answer.includes(option);
            return (
              <button
                key={option}
                type="button"
                role="checkbox"
                aria-checked={chosen}
                disabled={result?.correct === true}
                className={`qq-option${chosen ? " selected" : ""}${shouldBe ? " correct" : ""}`}
                onClick={() => {
                  const current = Array.isArray(answer) ? (answer as string[]) : [];
                  setAnswer(current.includes(option) ? current.filter((c) => c !== option) : [...current, option]);
                }}
              >
                <span>{option}</span>
              </button>
            );
          })}
        </div>
      )}

      {question.kind === "ordering" && (
        <div className="qq-ordering">
          <ol>
            {order.map((item, index) => (
              <li key={item}>
                <span>{index + 1}. {item}</span>
                <button type="button" className="text-link" onClick={() => setOrder(order.filter((o) => o !== item))}>
                  Remove
                </button>
              </li>
            ))}
            {order.length === 0 && <li className="qq-empty">Add the steps in the order they happen.</li>}
          </ol>
          <div className="row wrap" style={{ gap: 6 }}>
            {question.items
              .filter((item) => !order.includes(item))
              .map((item) => (
                <button key={item} type="button" className="pill clickable" onClick={() => setOrder([...order, item])}>
                  + {item}
                </button>
              ))}
          </div>
        </div>
      )}

      {!locked ? (
        <div className="qq-actions">
          <button
            type="button"
            className="button"
            disabled={
              question.kind === "numeric"
                ? typeof answer !== "string" || answer.trim() === ""
                : question.kind === "multi"
                  ? !Array.isArray(answer) || answer.length === 0
                  : question.kind === "ordering"
                    ? order.length !== question.items.length
                    : answer === undefined
            }
            onClick={() => submit(question.kind === "ordering" ? order : answer)}
          >
            {role === "predict" ? "Lock in my prediction" : "Check my answer"}
          </button>
          <details className="qq-hint">
            <summary>Hint</summary>
            <p>{question.hint}</p>
          </details>
        </div>
      ) : role === "predict" ? (
        <div className="qq-actions">
          <button type="button" className="button ghost" onClick={retry}>
            <RotateCcw size={14} /> Reconsider
          </button>
        </div>
      ) : null}

      {result && (
        <div className="qq-feedback" aria-live="polite">
          <strong>{result.correct ? "Correct" : "Not quite"}</strong>
          <p>{question.explanation}</p>
          {!result.correct && question.kind !== "mcq" && (
            <p className="mono">Expected: {result.expected}</p>
          )}
          {!result.correct && role === "check" && (
            <button type="button" className="button secondary" onClick={retry}>
              <RotateCcw size={14} /> Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function StepView({ step, context }: { step: Step; context: StepContext }) {
  const [deepOpen, setDeepOpen] = useState(false);

  switch (step.kind) {
    case "story":
      return (
        <div className="step-story">
          {step.kicker ? <span className="step-kicker">{step.kicker}</span> : null}
          <p>{step.text}</p>
        </div>
      );

    case "concept":
      return (
        <div className="step-concept">
          <h3>{step.term}</h3>
          <p>{step.plain}</p>
          {step.deep ? (
            <>
              <button type="button" className="deep-toggle" aria-expanded={deepOpen} onClick={() => setDeepOpen((o) => !o)}>
                {deepOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                {deepOpen ? "Hide deeper explanation" : "Go deeper"}
              </button>
              {deepOpen && <p className="step-deep">{step.deep}</p>}
            </>
          ) : null}
        </div>
      );

    case "insight":
      return (
        <div className={`step-insight ${step.tone}`}>
          <Lightbulb size={16} aria-hidden="true" />
          <div>
            <strong>{step.title}</strong>
            <p>{step.text}</p>
          </div>
        </div>
      );

    case "formula":
      return (
        <figure className="step-formula">
          <span className="step-kicker">{step.label}</span>
          <code>{step.expression}</code>
          {step.note ? <figcaption>{step.note}</figcaption> : null}
        </figure>
      );

    case "list":
      return step.ordered ? (
        <ol className="step-list ordered">
          {step.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      ) : (
        <ul className="step-list">
          {step.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );

    case "flow":
      return (
        <figure className="step-flow">
          <span className="step-kicker">{step.title}</span>
          <ol>
            {step.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </figure>
      );

    case "compare":
      return (
        <div className="step-compare">
          <div className="sc-head">
            <span>{step.leftTitle}</span>
            <span>{step.rightTitle}</span>
          </div>
          {step.rows.map((row, i) => (
            <div key={i} className="sc-row">
              <p>{row[0]}</p>
              <p>{row[1]}</p>
              <small>{row[2]}</small>
            </div>
          ))}
        </div>
      );

    case "table":
      return (
        <figure className="table-wrap">
          <table className="data-table">
            {step.caption ? <caption>{step.caption}</caption> : null}
            <thead>
              <tr>
                {step.columns.map((c) => (
                  <th key={c} scope="col">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {step.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      );

    case "code":
      return (
        <figure className="code">
          {step.caption ? <figcaption>{step.caption}</figcaption> : null}
          <pre>
            <code>{step.code}</code>
          </pre>
        </figure>
      );

    case "question":
      return (
        <QuestionView
          question={step.question}
          role={step.role}
          completed={context.completed}
          onCorrect={() => {
            if (step.role === "check") context.complete(step.id, 8);
            else context.complete(step.id, 4);
          }}
        />
      );

    case "scene":
      return <Scene scene={step.scene} caption={step.caption} />;

    case "lab":
      return (
        <div className="step-lab">
          <p className="step-lab-instruction">
            <span className="step-kicker">TRY IT</span>
            {step.instruction}
          </p>
          <SimFrame
            slug={step.slug}
            onGraded={(passed) => {
              context.labResult(passed);
              if (passed) context.complete(step.id, 20);
            }}
          />
        </div>
      );

    case "deep":
      return (
        <details className="step-deep-panel">
          <summary>{step.title}</summary>
          {step.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </details>
      );

    default:
      return null;
  }
}

/**
 * Some steps are "gating" — the learner cannot advance past them until they
 * have engaged with them. A predict question does not gate (it is a provocation,
 * not a test); a check question, a graded lab and a mastery chapter do.
 */
export function stepIsGating(step: Step): boolean {
  if (step.kind === "question") return step.role === "check";
  if (step.kind === "lab") return step.graded === true;
  return false;
}

export function stepNeedsAnswer(step: Step): boolean {
  return stepIsGating(step);
}

/** A short human label for a step, used in the chapter rail. */
export function stepLabel(step: Step): string {
  switch (step.kind) {
    case "story":
      return "Scenario";
    case "concept":
      return `Concept: ${step.term}`;
    case "insight":
      return "Key insight";
    case "question":
      return step.role === "predict" ? "Make a prediction" : "Check your understanding";
    case "scene":
      return "Explore";
    case "lab":
      return "Simulator";
    case "formula":
      return "Formula";
    case "list":
      return "Points to remember";
    case "flow":
      return "How it unfolds";
    case "compare":
      return "Compare";
    case "table":
      return "Reference";
    case "code":
      return "Code";
    case "deep":
      return step.title;
  }
}
