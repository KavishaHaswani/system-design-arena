"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Lock, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { PHASES } from "@/lib/curriculum/phases";
import { READINGS } from "@/lib/curriculum/readings";
import { topicById, topicsByPhase } from "@/lib/curriculum/topics";
import { contentFor } from "@/lib/content";
import { questFor, questStepCount } from "@/lib/quest";
import type { Chapter, Quest, Step } from "@/lib/quest/types";
import { isAvailable, isMastered } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import { StepView, stepIsGating, stepLabel } from "./step-view";
import { QuizRoom } from "./quiz-room";

/* ───────────────────────── opening card ───────────────────────── */

function QuestIntro({
  quest,
  topicId,
  started,
  onStart,
}: {
  quest: Quest;
  topicId: string;
  started: boolean;
  onStart: () => void;
}) {
  const topic = topicById(topicId);
  const total = questStepCount(quest);
  const minutes = contentFor(topicId).lesson.estimatedMinutes;
  const readings = topic.readings.map((id) => READINGS.find((r) => r.id === id)).filter((r) => r !== undefined);

  return (
    <div className="quest-intro">
      <section className="quest-hero">
        <span className="quest-hero-kicker">QUEST · {quest.chapters.length} chapters · ~{minutes} min</span>
        <h1>{topic.title}</h1>
        <p>{topic.summary}</p>
        <div className="quest-outcomes">
          <span className="quest-outcomes-label">By the end you will be able to</span>
          <ul>
            {quest.outcomes.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
        <div className="quest-hero-actions">
          <button type="button" className="button" onClick={onStart}>
            {started ? "Continue the quest" : "Begin the quest"} <ArrowRight size={16} />
          </button>
          <span className="quest-hero-meta">{total} steps · {quest.chapters[quest.chapters.length - 1]?.mastery ? "mastery check" : "checks included"}</span>
        </div>
      </section>

      <aside className="quest-intro-side">
        <details className="quest-sources">
          <summary>Where this comes from</summary>
          {readings.map((r) => (
            <div key={r!.id} className="quest-reading">
              <strong>{r!.title}</strong>
              <small>{r!.author}</small>
              <p>{r!.objective}</p>
            </div>
          ))}
        </details>
        {quest.origin === "derived" && (
          <p className="quest-origin-note">
            This quest was assembled from the written lesson. It follows the same read → check loop, but it has not yet been
            hand-scripted the way the flagship quests are.
          </p>
        )}
      </aside>
    </div>
  );
}

/* ───────────────────────── chapter rail ───────────────────────── */

function ChapterRail({
  quest,
  currentId,
  doneChapters,
  onSelect,
}: {
  quest: Quest;
  currentId: string;
  doneChapters: Set<string>;
  onSelect: (chapterId: string) => void;
}) {
  return (
    <nav className="chapter-rail" aria-label="Quest chapters">
      {quest.chapters.map((chapter, index) => {
        const done = doneChapters.has(chapter.id);
        const active = chapter.id === currentId;
        return (
          <button
            key={chapter.id}
            type="button"
            className={`chapter-pill${active ? " active" : ""}${done ? " done" : ""}`}
            aria-current={active ? "step" : undefined}
            onClick={() => onSelect(chapter.id)}
          >
            <span className="chapter-pill-index">{done ? <Check size={12} /> : String(index + 1).padStart(2, "0")}</span>
            <span className="chapter-pill-body">
              <strong>{chapter.title}</strong>
              <small>{chapter.goal}</small>
            </span>
            {chapter.mastery && <Trophy size={13} className="chapter-trophy" aria-label="Mastery chapter" />}
          </button>
        );
      })}
    </nav>
  );
}

/* ───────────────────────── the room ───────────────────────── */

export function QuestRoom({ topicId }: { topicId: string }) {
  const topic = topicById(topicId);
  const phase = PHASES.find((p) => p.id === topic.phase)!;
  const quest = useMemo(() => questFor(topicId), [topicId]);
  const content = contentFor(topicId);
  const estMinutes = content.lesson.estimatedMinutes;

  const store = useProgressStore();
  const available = isAvailable(topicId, store.topics);
  const mastered = isMastered(store.topics, topicId);
  const progress = store.topics[topicId];
  const questState = store.quests[topicId];
  const completedSteps = useMemo(() => new Set(questState?.completed ?? []), [questState]);
  const doneChapters = useMemo(() => new Set(questState?.chapters ?? []), [questState]);

  const [started, setStarted] = useState(false);
  const [chapterId, setChapterId] = useState(quest.chapters[0]!.id);
  const [revealed, setRevealed] = useState(1);
  const [showRecap, setShowRecap] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const chapterIndex = Math.max(0, quest.chapters.findIndex((c) => c.id === chapterId));
  const chapter = quest.chapters[chapterIndex]!;

  // Resume at the first chapter that is not finished.
  useEffect(() => {
    if (!started) return;
    const firstOpen = quest.chapters.findIndex((c) => !doneChapters.has(c.id));
    if (firstOpen >= 0) {
      setChapterId(quest.chapters[firstOpen]!.id);
      setRevealed(1);
    } else if (mastered) {
      setShowRecap(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId, started]);

  const mounted = useRef(false);
  useEffect(() => {
    setRevealed(1);
    if (mounted.current) topRef.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    mounted.current = true;
  }, [chapterId]);

  const complete = useCallback(
    (stepId: string, xp = 0) => store.completeStep(topicId, stepId, xp),
    [store, topicId],
  );

  const labResult = useCallback(
    (passed: boolean) => {
      // Only the simulator the topic's mastery condition names counts.
      if (passed) store.recordSimRun(topicId, true);
    },
    [store, topicId],
  );

  const chapterSteps = chapter.steps;
  const visibleSteps = chapterSteps.slice(0, revealed);

  const stepDone = (step: Step): boolean => {
    if (completedSteps.has(step.id)) return true;
    if (step.kind === "question" && step.role === "predict") return false;
    if (step.kind === "lab") return step.graded ? Boolean(progress?.simulationPassed) : true;
    return false;
  };

  const lastVisible = visibleSteps[visibleSteps.length - 1];
  const lastGated = lastVisible ? (stepDone(lastVisible) || !stepIsGating(lastVisible)) : true;

  const isMasteryChapter = chapter.mastery === true;
  const hasMoreSteps = revealed < chapterSteps.length;
  const isLastChapter = chapterIndex === quest.chapters.length - 1;

  const cleanSteps = chapterSteps.filter((s) => !(s.kind === "question" && s.role === "check"));

  const finishChapter = () => {
    store.completeChapter(topicId, chapter.id);
    if (isLastChapter) {
      setShowRecap(true);
      store.markRecapSeen(topicId);
    } else {
      setChapterId(quest.chapters[chapterIndex + 1]!.id);
    }
  };

  const revealNext = () => {
    setRevealed((r) => Math.min(chapterSteps.length, r + 1));
  };

  /* ── locked ── */
  if (!available) {
    const blockers = topic.prereqs.filter((id) => !isMastered(store.topics, id));
    return (
      <div className="quest-locked">
        <div className="quest-locked-glow" aria-hidden="true" />
        <span className="quest-hero-kicker">SEALED · {phase.title}</span>
        <h1>{topic.title}</h1>
        <p>
          This quest is sealed behind demonstrated mastery. Finish the quests below — checks passed and the simulator objective met
          — and the gate opens.
        </p>
        <div className="quest-locked-list">
          {blockers.map((id) => {
            const blocker = topicById(id);
            return (
              <Link key={id} href={`/learn/${id}`} className="quest-locked-item">
                <span className="quest-locked-icon">
                  <Lock size={15} />
                </span>
                <span>
                  <strong>{blocker.title}</strong>
                  <small>Not yet mastered</small>
                </span>
                <ChevronRight size={16} />
              </Link>
            );
          })}
        </div>
        <Link href="/worlds" className="button secondary">
          <ArrowLeft size={15} /> Back to the world map
        </Link>
      </div>
    );
  }

  /* ── opening card ── */
  if (!started) {
    return (
      <div className="stack" style={{ ["--world" as string]: phase.accent }}>
        <Link href="/worlds" className="text-link">
          <ArrowLeft size={14} /> {phase.title}
        </Link>
        <QuestIntro quest={quest} topicId={topicId} started={Boolean(questState && questState.completed.length > 0)} onStart={() => setStarted(true)} />
      </div>
    );
  }

  /* ── recap ── */
  if (showRecap) {
    const phaseTopics = topicsByPhase(topic.phase);
    const idx = phaseTopics.findIndex((t) => t.id === topicId);
    const next = phaseTopics[idx + 1] ?? null;
    const doneSteps = questStepCount(quest);
    return (
      <div className="quest-recap" style={{ ["--world" as string]: phase.accent }}>
        <div className="quest-recap-burst" aria-hidden="true">
          <Sparkles size={28} />
        </div>
        <span className="quest-hero-kicker">{mastered ? "QUEST COMPLETE" : "RECAP"}</span>
        <h1>{mastered ? `${topic.title} — mastered` : "Before you go"}</h1>
        <p className="quest-recap-sub">
          {mastered
            ? `Every check correct${topic.simulation ? " and the simulator objective met" : ""}. ${doneSteps} steps completed. The topic is now on your spaced-review schedule.`
            : "You have reached the end of the quest. The mastery chapter is still open — finish it to unlock what comes next."}
        </p>
        <ul className="quest-recap-list">
          {quest.recap.map((line) => (
            <li key={line}>
              <Check size={15} aria-hidden="true" /> {line}
            </li>
          ))}
        </ul>
        <div className="quest-recap-actions">
          {mastered && next ? (
            <Link href={`/learn/${next.id}`} className="button">
              Next quest: {next.title} <ArrowRight size={16} />
            </Link>
          ) : !mastered ? (
            <button type="button" className="button" onClick={() => { setShowRecap(false); setChapterId(quest.chapters[quest.chapters.length - 1]!.id); setRevealed(99); }}>
              Return to the mastery check
            </button>
          ) : (
            <Link href="/arena" className="button">
              Go to the Challenge Arena <ArrowRight size={16} />
            </Link>
          )}
          <Link href="/worlds" className="button secondary">
            World map
          </Link>
        </div>
      </div>
    );
  }

  /* ── the room ── */
  return (
    <div className="quest-room" style={{ ["--world" as string]: phase.accent }} ref={topRef}>
      <div className="quest-topbar">
        <Link href="/worlds" className="text-link">
          <ArrowLeft size={14} /> {phase.title}
        </Link>
        <div className="quest-topbar-meta">
          <span>Chapter {chapterIndex + 1} of {quest.chapters.length}</span>
          <span className="quest-topbar-xp">{estMinutes} min quest</span>
          {mastered && <span className="quest-mastered-badge"><Trophy size={13} /> Mastered</span>}
        </div>
      </div>

      <div className="quest-layout">
        <aside className="quest-rail-col">
          <ChapterRail
            quest={quest}
            currentId={chapter.id}
            doneChapters={doneChapters}
            onSelect={(id) => {
              // Chapter navigation is deliberately open: a chapter is a place
              // you can revisit, and the gate that matters is mastery, enforced
              // by the mastery chapter itself (not by hiding the rail).
              setChapterId(id);
            }}
          />
        </aside>

        <main className="quest-stage">
          <header className="quest-chapter-head">
            <span className="quest-hero-kicker">{chapter.kicker}</span>
            <h1>{chapter.title}</h1>
            <p className="quest-goal">{chapter.goal}</p>
            <div className="quest-chapter-progress" aria-hidden="true">
              <i style={{ width: `${(Math.min(revealed, chapterSteps.length) / chapterSteps.length) * 100}%` }} />
            </div>
          </header>

          {isMasteryChapter ? (
            <div className="quest-mastery">
              {chapterSteps.filter((s) => s.kind === "story").map((s) => (s.kind === "story" ? <p key={s.id} className="quest-mastery-lead">{s.text}</p> : null))}
              <QuizRoom
                topicId={topicId}
                mastered={mastered}
                simulationPassed={progress?.simulationPassed ?? false}
                hasSimulation={topic.simulation !== null}
                leadStepIds={chapterSteps.filter((s) => s.kind !== "question").map((s) => s.id)}
              />
              {mastered && (
                <div className="quest-nav">
                  <button
                    type="button"
                    className="button quest-next"
                    onClick={() => {
                      store.completeChapter(topicId, chapter.id);
                      setShowRecap(true);
                      store.markRecapSeen(topicId);
                    }}
                  >
                    Finish the quest <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="quest-steps">
                {cleanSteps.slice(0, Math.min(revealed, cleanSteps.length)).map((step, index) => (
                  <div key={step.id} className={`quest-step${index === revealed - 1 ? " current" : ""}`} data-step={stepLabel(step)}>
                    <StepView
                      step={step}
                      context={{
                        complete,
                        labResult,
                        completed: stepDone(step),
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="quest-nav">
                {hasMoreSteps && (!stepIsGating(lastVisible!) || !lastGated) ? (
                  <button
                    type="button"
                    className="button quest-next"
                    disabled={stepIsGating(lastVisible!) && !lastGated}
                    onClick={revealNext}
                  >
                    {stepIsGating(lastVisible!) && !lastGated ? "Answer the check to continue" : "Continue"} <ArrowRight size={16} />
                  </button>
                ) : (
                  <button type="button" className="button quest-next" onClick={finishChapter}>
                    {isLastChapter ? "Finish the quest" : `Next chapter: ${quest.chapters[chapterIndex + 1]!.title}`} <ArrowRight size={16} />
                  </button>
                )}
                {revealed > 1 && (
                  <button type="button" className="button ghost" onClick={() => setRevealed(1)}>
                    <RotateCcw size={14} /> Restart chapter
                  </button>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
