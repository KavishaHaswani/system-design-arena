"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import type { Question } from "@/lib/curriculum/types";
import { gradeSet, type GradeSet } from "@/lib/gamification/grading";

interface Props {
  questions: Question[];
  title: string;
  intro?: string;
  submitLabel?: string;
  /** Called with the answers on submit; return the graded set to display. */
  onSubmit: (answers: Record<string, unknown>) => GradeSet;
  onReviewed?: () => void;
}

function McqInput({
  question,
  value,
  onChange,
  disabled,
  highlighted,
}: {
  question: Extract<Question, { kind: "mcq" }>;
  value: string | undefined;
  onChange: (v: string) => void;
  disabled: boolean;
  highlighted: { correct: boolean; expected: string } | null;
}) {
  return (
    <div className="options" role="radiogroup" aria-label={question.prompt}>
      {question.options.map((option) => {
        const chosen = value === option;
        const isAnswer = highlighted !== null && option === highlighted.expected;
        const wrongChoice = highlighted !== null && chosen && !highlighted.correct;
        return (
          <label
            key={option}
            className={`option${chosen ? " selected" : ""}${isAnswer ? " correct" : ""}${wrongChoice ? " incorrect" : ""}`}
          >
            <input
              type="radio"
              name={question.id}
              value={option}
              checked={chosen}
              disabled={disabled}
              onChange={() => onChange(option)}
            />
            <span>{option}</span>
            {isAnswer && <Check size={15} aria-hidden="true" />}
            {wrongChoice && <X size={15} aria-hidden="true" />}
          </label>
        );
      })}
    </div>
  );
}

function NumericInput({
  question,
  value,
  onChange,
  disabled,
}: {
  question: Extract<Question, { kind: "numeric" }>;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="numeric">
      <input
        type="text"
        inputMode="decimal"
        aria-label={question.prompt}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="value"
      />
      {question.unit ? <span className="unit">{question.unit}</span> : null}
    </div>
  );
}

function MultiInput({
  question,
  value,
  onToggle,
  disabled,
  highlighted,
}: {
  question: Extract<Question, { kind: "multi" }>;
  value: string[];
  onToggle: (option: string) => void;
  disabled: boolean;
  highlighted: { correct: boolean; expected: string } | null;
}) {
  const expected = new Set(question.answer);
  return (
    <div className="options" role="group" aria-label={question.prompt}>
      {question.options.map((option) => {
        const chosen = value.includes(option);
        const shouldBe = highlighted !== null && expected.has(option);
        return (
          <label
            key={option}
            className={`option checkbox${chosen ? " selected" : ""}${shouldBe ? " correct" : ""}`}
          >
            <input
              type="checkbox"
              checked={chosen}
              disabled={disabled}
              onChange={() => onToggle(option)}
            />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

function OrderingInput({
  question,
  value,
  onChange,
  disabled,
}: {
  question: Extract<Question, { kind: "ordering" }>;
  value: string[];
  onChange: (v: string[]) => void;
  disabled: boolean;
}) {
  const pool = question.items.filter((item) => !value.includes(item));
  return (
    <div className="stack-sm">
      <ol className="ordered">
        {value.map((item, index) => (
          <li key={item}>
            <span>{index + 1}. {item}</span>
            <button
              type="button"
              className="text-link"
              disabled={disabled}
              onClick={() => onChange(value.filter((v) => v !== item))}
            >
              Remove
            </button>
          </li>
        ))}
        {value.length === 0 && <li className="muted-cell">Nothing ordered yet — add steps from the pool below.</li>}
      </ol>
      {pool.length > 0 && (
        <div className="row wrap">
          {pool.map((item) => (
            <button
              key={item}
              type="button"
              className="pill clickable"
              disabled={disabled}
              onClick={() => onChange([...value, item])}
            >
              + {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function QuestionSet({ questions, title, intro, submitLabel = "Submit answers", onSubmit }: Props) {
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<GradeSet | null>(null);
  const [showHints, setShowHints] = useState<Record<string, boolean>>({});

  const allAnswered = questions.every((q) => {
    const value = answers[q.id];
    if (q.kind === "numeric") return typeof value === "string" && value.trim() !== "";
    if (q.kind === "multi" || q.kind === "ordering") return Array.isArray(value) && value.length > 0;
    return typeof value === "string" && value !== "";
  });

  const submit = () => {
    const graded = onSubmit(answers);
    setResult(graded);
  };

  const retry = () => {
    setResult(null);
    setAnswers({});
    setShowHints({});
  };

  const feedbackFor = (id: string) => {
    const found = result?.results.find((r) => r.questionId === id);
    return found ? { correct: found.correct, expected: found.expected } : null;
  };

  return (
    <section className="panel stack" aria-labelledby="check-title">
      <div className="split">
        <span className="eyebrow">{title}</span>
        <span className="eyebrow dim">
          {questions.length} question{questions.length > 1 ? "s" : ""}
        </span>
      </div>
      {intro ? <p className="lede">{intro}</p> : null}

      {questions.map((question, index) => {
        const feedback = result ? feedbackFor(question.id) : null;
        return (
          <fieldset key={question.id} className="question" disabled={result !== null}>
            <legend>
              <span className="q-index">{String(index + 1).padStart(2, "0")}</span>
              {question.prompt}
            </legend>

            {question.kind === "mcq" && (
              <McqInput
                question={question}
                value={answers[question.id] as string | undefined}
                onChange={(v) => setAnswers((a) => ({ ...a, [question.id]: v }))}
                disabled={result !== null}
                highlighted={feedback}
              />
            )}
            {question.kind === "numeric" && (
              <NumericInput
                question={question}
                value={(answers[question.id] as string | undefined) ?? ""}
                onChange={(v) => setAnswers((a) => ({ ...a, [question.id]: v }))}
                disabled={result !== null}
              />
            )}
            {question.kind === "multi" && (
              <MultiInput
                question={question}
                value={(answers[question.id] as string[] | undefined) ?? []}
                onToggle={(option) => {
                  const current = (answers[question.id] as string[] | undefined) ?? [];
                  setAnswers((a) => ({
                    ...a,
                    [question.id]: current.includes(option) ? current.filter((c) => c !== option) : [...current, option],
                  }));
                }}
                disabled={result !== null}
                highlighted={feedback}
              />
            )}
            {question.kind === "ordering" && (
              <OrderingInput
                question={question}
                value={(answers[question.id] as string[] | undefined) ?? []}
                onChange={(v) => setAnswers((a) => ({ ...a, [question.id]: v }))}
                disabled={result !== null}
              />
            )}

            {result ? (
              <div className={`feedback ${feedback?.correct ? "ok" : "bad"}`}>
                <strong>{feedback?.correct ? "Correct" : "Not yet"}</strong>
                <p>{question.explanation}</p>
                {!feedback?.correct && question.kind !== "mcq" && (
                  <p className="mono">Expected: {feedback?.expected}</p>
                )}
              </div>
            ) : (
              <div className="row" style={{ gap: 10 }}>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setResult(null);
                    setShowHints((h) => ({ ...h, [question.id]: !h[question.id] }));
                  }}
                  aria-expanded={Boolean(showHints[question.id])}
                >
                  {showHints[question.id] ? "Hide hint" : "Hint"}
                </button>
                {showHints[question.id] && <span className="hint">{question.hint}</span>}
              </div>
            )}
          </fieldset>
        );
      })}

      <div className="split">
        {result ? (
          <>
            <span className="eyebrow dim">
              {result.correct} / {result.total} correct · {Math.round(result.accuracy * 100)}%
            </span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="button secondary" onClick={retry}>
                <RotateCcw size={15} /> Retry
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="eyebrow dim">{allAnswered ? "All questions answered" : "Answer every question to submit"}</span>
            <button type="button" className="button" onClick={submit} disabled={!allAnswered}>
              {submitLabel}
            </button>
          </>
        )}
      </div>

      {result && !result.allCorrect && (
        <p className="warning">
          Mastery requires every check to be correct. Read the explanations, then retry — retries are unlimited and
          unpenalised, but they award no additional XP.
        </p>
      )}
    </section>
  );
}

/** Adapter that grades against a fixed set (used by the review flow). */
export function useLocalGrading(questions: Question[]) {
  return (answers: Record<string, unknown>) => gradeSet(questions, answers);
}
