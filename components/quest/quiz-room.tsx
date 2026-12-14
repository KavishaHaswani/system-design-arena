"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, RotateCcw, ShieldCheck, X } from "lucide-react";
import { contentFor } from "@/lib/content";
import { gradeQuestion } from "@/lib/gamification/grading";
import { useProgressStore } from "@/lib/state/store";
import type { Question } from "@/lib/curriculum/types";

/**
 * The mastery chapter's question flow.
 *
 * Each check is answered one at a time and explained immediately; the learner
 * may retry until every one is correct. Mastery is granted by the *same*
 * `submitChecks` path the rest of the app uses — so a quest pass and a legacy
 * check pass are the same credential, not two competing systems.
 */
export function QuizRoom({
  topicId,
  mastered,
  simulationPassed,
  hasSimulation,
  leadStepIds,
}: {
  topicId: string;
  mastered: boolean;
  simulationPassed: boolean;
  hasSimulation: boolean;
  leadStepIds?: string[];
}) {
  const content = contentFor(topicId);
  const questions: Question[] = content.checks;
  const store = useProgressStore();

  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, unknown>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [attempted, setAttempted] = useState<Record<string, boolean>>({});

  // Reading the lead-in steps counts as completing them (no XP — XP is for
  // answered checks and simulator objectives, not for scrolling).
  useEffect(() => {
    for (const id of leadStepIds ?? []) store.completeStep(topicId, id, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  const question = questions[index];
  const correctCount = useMemo(() => Object.values(submitted).filter(Boolean).length, [submitted]);
  const allCorrect = correctCount === questions.length;

  if (!question) {
    return <p>This topic has no knowledge checks, which is a content bug.</p>;
  }

  const answer = drafts[question.id];
  const answered = submitted[question.id] !== undefined;
  const wasCorrect = submitted[question.id] === true;

  const canSubmit =
    question.kind === "numeric"
      ? typeof answer === "string" && answer.trim() !== ""
      : question.kind === "multi"
        ? Array.isArray(answer) && answer.length > 0
        : question.kind === "ordering"
          ? order.length === question.items.length
          : answer !== undefined;

  const submit = () => {
    const result = gradeQuestion(question, question.kind === "ordering" ? order : answer);
    setSubmitted((s) => ({ ...s, [question.id]: result.correct }));
    setAttempted((a) => ({ ...a, [question.id]: true }));
    if (result.correct) {
      // Record the step completion and the XP for a demonstrated check.
      store.completeStep(topicId, `${topicId}-q-${question.id}`, 8);
    }
  };

  const goNext = () => {
    setOrder([]);
    if (index < questions.length - 1) {
      setIndex(index + 1);
    } else {
      setFinished(true);
    }
  };

  const retry = () => {
    setSubmitted((s) => {
      const next = { ...s };
      delete next[question.id];
      return next;
    });
    setDrafts((d) => {
      const next = { ...d };
      delete next[question.id];
      return next;
    });
    setOrder([]);
  };

  const allAttemptedCorrect = questions.every((q) => submitted[q.id] === true);
  const allAttempted = questions.every((q) => attempted[q.id] === true);
  // A topic mastered in an earlier session (or through the canonical check
  // path) opens on the earned summary instead of an empty quiz.
  const alreadyMastered = mastered === true;

  // Once every check is correct, push the result through the canonical mastery
  // path so assessment, XP and review scheduling all agree.
  const claimMastery = () => {
    const answers = Object.fromEntries(
      questions.map((q) => {
        if (q.kind === "mcq") return [q.id, q.answer];
        if (q.kind === "numeric") return [q.id, q.answer];
        if (q.kind === "multi") return [q.id, q.answer];
        return [q.id, q.items];
      }),
    );
    store.submitChecks(topicId, answers);
    setFinished(false);
  };

  if (finished || allAttemptedCorrect || alreadyMastered) {
    return (
      <div className="quiz-summary">
        <div className={`quiz-summary-icon ${allAttemptedCorrect ? "ok" : ""}`}>
          {allAttemptedCorrect ? <ShieldCheck size={26} /> : <X size={26} />}
        </div>
        <h2>{alreadyMastered || allAttemptedCorrect ? "Every check correct" : `${correctCount} of ${questions.length} correct`}</h2>
        <p>
          {alreadyMastered
            ? hasSimulation && !simulationPassed
              ? "You have mastered the checks on this topic. The simulator objective is still open — complete it to finish."
              : "You have already mastered this topic. Every check was correct and the mastery condition was met. Revisiting is free; nothing is awarded twice."
            : allAttemptedCorrect
            ? hasSimulation && !simulationPassed
              ? "The checks are done. One thing remains: meet the simulator objective in the earlier chapter, and the topic is mastered."
              : mastered
                ? "You have already mastered this topic. Revisiting is free; nothing is awarded twice."
                : "The checks are done. Claim mastery below and the topic goes onto your review schedule."
            : "Mastery requires every check to be correct. Look at the explanations, then try the ones you missed again."}
        </p>

        <div className="quiz-dots" aria-hidden="true">
          {questions.map((q) => (
            <span key={q.id} className={alreadyMastered || submitted[q.id] === true ? "ok" : submitted[q.id] === false ? "bad" : "pending"} />
          ))}
        </div>

        <div className="quiz-summary-actions">
          {alreadyMastered ? (
            mastered && hasSimulation && !simulationPassed ? (
              <p className="warning">Simulator objective outstanding — complete the simulator chapter to finish mastery.</p>
            ) : (
              <span className="pill mint"><Check size={13} /> Mastered</span>
            )
          ) : !allAttemptedCorrect ? (
            <>
              <button type="button" className="button" onClick={() => { setIndex(0); setFinished(false); }}>
                <RotateCcw size={15} /> Review the checks
              </button>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  const firstWrong = questions.findIndex((q) => submitted[q.id] !== true);
                  setIndex(Math.max(0, firstWrong));
                  setFinished(false);
                }}
              >
                Jump to the first missed check
              </button>
            </>
          ) : (
            <>
              {hasSimulation && !simulationPassed ? (
                <p className="warning">Simulator objective outstanding — complete the simulator chapter to finish mastery.</p>
              ) : mastered ? (
                <span className="pill mint"><Check size={13} /> Mastered</span>
              ) : allAttempted ? (
                <button type="button" className="button" onClick={claimMastery}>
                  <ShieldCheck size={15} /> Claim mastery
                </button>
              ) : (
                <>
                  <p className="scene-note dim">Answer every check before claiming mastery — a check you skipped is a check you have not demonstrated.</p>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => {
                      const missed = questions.find((q) => submitted[q.id] !== true);
                      if (missed) {
                        setIndex(questions.findIndex((q) => q.id === missed.id));
                        setFinished(false);
                      }
                    }}
                  >
                    Back to the unanswered checks
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="quiz-room">
      <div className="quiz-progress">
        <span>Check {index + 1} of {questions.length}</span>
        <div className="quiz-dots" aria-hidden="true">
          {questions.map((q, i) => (
            <span key={q.id} className={submitted[q.id] === true ? "ok" : submitted[q.id] === false ? "bad" : i === index ? "current" : "pending"} />
          ))}
        </div>
      </div>

      <div className={`quest-question ${answered ? (wasCorrect ? "ok" : "bad") : ""}`}>
        <div className="qq-head">
          <span className="qq-badge check">CHECK</span>
          <p className="qq-prompt">{question.prompt}</p>
        </div>

        {question.kind === "mcq" && (
          <div className="qq-options" role="radiogroup" aria-label={question.prompt}>
            {question.options.map((option) => {
              const chosen = answer === option;
              const isAnswer = answered && option === question.answer;
              const wrong = answered && chosen && !wasCorrect;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  disabled={answered}
                  className={`qq-option${chosen ? " selected" : ""}${isAnswer ? " correct" : ""}${wrong ? " incorrect" : ""}`}
                  onClick={() => setDrafts((d) => ({ ...d, [question.id]: option }))}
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
              disabled={answered}
              onChange={(e) => setDrafts((d) => ({ ...d, [question.id]: e.target.value }))}
              placeholder="value"
            />
            {question.unit ? <span>{question.unit}</span> : null}
          </div>
        )}

        {question.kind === "multi" && (
          <div className="qq-options" role="group" aria-label={question.prompt}>
            {question.options.map((option) => {
              const chosen = Array.isArray(answer) && (answer as string[]).includes(option);
              const shouldBe = answered && question.answer.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  role="checkbox"
                  aria-checked={chosen}
                  disabled={answered}
                  className={`qq-option${chosen ? " selected" : ""}${shouldBe ? " correct" : ""}`}
                  onClick={() => {
                    const current = Array.isArray(answer) ? (answer as string[]) : [];
                    setDrafts((d) => ({ ...d, [question.id]: current.includes(option) ? current.filter((c) => c !== option) : [...current, option] }));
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
              {order.map((item, i) => (
                <li key={item}>
                  <span>{i + 1}. {item}</span>
                  {!answered && (
                    <button type="button" className="text-link" onClick={() => setOrder(order.filter((o) => o !== item))}>Remove</button>
                  )}
                </li>
              ))}
              {order.length === 0 && <li className="qq-empty">Add the steps in the order they happen.</li>}
            </ol>
            {!answered && (
              <div className="row wrap" style={{ gap: 6 }}>
                {question.items.filter((item) => !order.includes(item)).map((item) => (
                  <button key={item} type="button" className="pill clickable" onClick={() => setOrder([...order, item])}>+ {item}</button>
                ))}
              </div>
            )}
          </div>
        )}

        {!answered ? (
          <div className="qq-actions">
            <button type="button" className="button" disabled={!canSubmit} onClick={submit}>
              Check my answer
            </button>
            <details className="qq-hint">
              <summary>Hint</summary>
              <p>{question.hint}</p>
            </details>
          </div>
        ) : (
          <div className="qq-feedback" aria-live="polite">
            <strong>{wasCorrect ? "Correct" : "Not quite"}</strong>
            <p>{question.explanation}</p>
            <div className="row" style={{ gap: 8 }}>
              {wasCorrect ? (
                <button type="button" className="button" onClick={goNext}>
                  {index < questions.length - 1 ? "Next check" : "See results"}
                </button>
              ) : (
                <button type="button" className="button secondary" onClick={retry}>
                  <RotateCcw size={14} /> Try again
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
