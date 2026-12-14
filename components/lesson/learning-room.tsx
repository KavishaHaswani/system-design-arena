"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookMarked, Check, Lock, PenLine, Terminal } from "lucide-react";
import { PHASES } from "@/lib/curriculum/phases";
import { READINGS } from "@/lib/curriculum/readings";
import { topicById, topicsByPhase } from "@/lib/curriculum/topics";
import { contentFor } from "@/lib/content";
import { isAvailable, isMastered, type TopicProgress } from "@/lib/gamification/mastery";
import { useProgressStore, type Stage } from "@/lib/state/store";
import { Pill, ProgressBar } from "@/components/ui/primitives";
import { BlockView } from "./blocks";
import { QuestionSet } from "./question-set";
import { SimFrame } from "@/components/sim/sim-frame";

const STAGES: { id: Stage; label: string }[] = [
  { id: "learn", label: "Learn" },
  { id: "explore", label: "Explore" },
  { id: "solve", label: "Solve" },
  { id: "build", label: "Build" },
  { id: "defend", label: "Defend" },
];

export function LearningRoom({ topicId }: { topicId: string }) {
  const topic = topicById(topicId);
  const content = contentFor(topicId);
  const phase = PHASES.find((p) => p.id === topic.phase);
  const store = useProgressStore();
  const progress: TopicProgress = store.topics[topicId] ?? {
    checksPassed: false,
    bestAccuracy: 0,
    simulationPassed: false,
    attempts: 0,
    masteredAt: null,
    lastStudiedAt: null,
    defense: "",
    review: { intervalDays: 0, ease: 2.5, dueAt: null, reviewPasses: 0 },
  };

  const [stage, setStage] = useState<Stage>("learn");
  const [defenseDraft, setDefenseDraft] = useState(progress.defense);

  useEffect(() => {
    setDefenseDraft(store.topics[topicId]?.defense ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  const available = isAvailable(topicId, store.topics);
  const mastered = isMastered(store.topics, topicId);
  const hasSim = topic.simulation !== null;

  const stageDone: Record<Stage, boolean> = {
    learn: progress.attempts > 0,
    explore: hasSim ? progress.simulationPassed : progress.checksPassed,
    solve: progress.checksPassed,
    build: hasSim ? progress.simulationPassed : progress.checksPassed,
    defend: progress.defense.trim().length > 80,
  };

  const tryIt = content.lesson.blocks.find((b) => b.kind === "tryIt");
  const readingRefs = useMemo(
    () => topic.readings.map((id) => READINGS.find((r) => r.id === id)).filter((r) => r !== undefined),
    [topic.readings],
  );

  const phaseTopics = topicsByPhase(topic.phase);
  const index = phaseTopics.findIndex((t) => t.id === topicId);
  const nextTopic = phaseTopics[index + 1] ?? null;
  const sequence = ["phase-1", "phase-2", "phase-3", "phase-4", "phase-5"] as const;
  const nextPhaseId = mastered && nextTopic === null ? sequence[sequence.indexOf(topic.phase) + 1] : undefined;
  const nextPhaseFirst = nextPhaseId ? topicsByPhase(nextPhaseId)[0] : undefined;
  const continueTarget = mastered ? (nextTopic ?? nextPhaseFirst ?? null) : null;

  if (!available) {
    const blockers = topic.prereqs.filter((id) => !isMastered(store.topics, id));
    return (
      <div className="panel stack">
        <span className="eyebrow">LOCKED</span>
        <h1 className="page-title">{topic.title}</h1>
        <p>
          This topic is gated on demonstrated mastery, not on curiosity. Pass the knowledge checks and the simulator objective
          for the prerequisites below to unlock it.
        </p>
        <div className="stack-sm">
          {blockers.map((id) => {
            const blocker = topicById(id);
            return (
              <Link key={id} href={`/learn/${id}`} className="node">
                <span className="node-icon">
                  <Lock size={14} />
                </span>
                <span>
                  <span className="node-title">{blocker.title}</span>
                  <small>Prerequisite · not yet mastered</small>
                </span>
                <ArrowRight size={15} className="arrow" />
              </Link>
            );
          })}
        </div>
        <Link href="/worlds" className="button secondary" style={{ justifySelf: "start" }}>
          Back to the world map
        </Link>
      </div>
    );
  }

  return (
    <div className="stack">
      <Link href="/worlds" className="text-link">
        <ArrowLeft size={14} /> {phase?.title ?? "Worlds"}
      </Link>

      <header className="topic-head">
        <div className="stack-sm">
          <span className="eyebrow">
            WORLD 0{phase?.order} · TOPIC {index + 1}/{phaseTopics.length} · {content.lesson.estimatedMinutes} MIN
          </span>
          <h1>{topic.title}</h1>
          <p>{topic.summary}</p>
        </div>
        <div className="stack-sm" style={{ minWidth: 200 }}>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
            <Pill>{topic.baseXp} XP</Pill>
            {mastered ? <Pill tone="mint">Mastered</Pill> : <Pill>{progress.attempts} attempt{progress.attempts === 1 ? "" : "s"}</Pill>}
            {topic.checkpoint !== undefined && <Pill tone="amber">Mandatory checkpoint</Pill>}
          </div>
          <ProgressBar value={Object.values(stageDone).filter(Boolean).length} max={5} label="Stages complete" />
          <small className="mono">{Object.values(stageDone).filter(Boolean).length}/5 stages</small>
        </div>
      </header>

      <nav className="stage-nav" aria-label="Lesson stages">
        {STAGES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-current={stage === s.id ? "step" : undefined}
            className={`${stage === s.id ? "active" : ""}${stageDone[s.id] ? " done" : ""}`}
            onClick={() => setStage(s.id)}
          >
            <span className="stage-index">{stageDone[s.id] ? <Check size={13} /> : String(i + 1).padStart(2, "0")}</span>
            {s.label}
          </button>
        ))}
      </nav>

      <div className="room">
        <div className="room-main stack">
          {stage === "learn" && (
            <>
              <section className="panel stack">
                <span className="eyebrow">Learning objectives</span>
                <ul className="bullet">
                  {content.lesson.objectives.map((objective) => (
                    <li key={objective}>{objective}</li>
                  ))}
                </ul>
              </section>
              <article className="panel prose stack">
                {content.lesson.blocks.map((block, i) => (
                  <BlockView key={i} block={block} />
                ))}
              </article>
              <button type="button" className="button" style={{ justifySelf: "start" }} onClick={() => setStage("explore")}>
                Continue to Explore <ArrowRight size={16} />
              </button>
            </>
          )}

          {stage === "explore" && (
            <>
              {hasSim && topic.simulation ? (
                <>
                  <section className="panel stack">
                    <span className="eyebrow">What to look for</span>
                    <p>
                      {tryIt?.kind === "tryIt"
                        ? tryIt.instruction
                        : "Change one variable at a time. Every number below is recomputed from the model's stated assumptions, so the effect you see is the effect the physics allows — not an animation."}
                    </p>
                  </section>
                  <SimFrame
                    slug={topic.simulation}
                    onGraded={(passed) => store.recordSimRun(topicId, passed)}
                  />
                </>
              ) : (
                <section className="panel stack">
                  <span className="eyebrow">Reason from the model, not a slider</span>
                  <p>
                    This topic has no dedicated simulator: its mastery condition is the knowledge checks. The readings in the margin
                    are the evidence base — every claim in the checks traces back to one of them. Where another topic&apos;s
                    simulator exercises the same mechanism, the lesson links to it directly.
                  </p>
                  <p>
                    Try quantifying the scenario by hand before continuing. The checks reward arithmetic, not vocabulary.
                  </p>
                </section>
              )}
            </>
          )}

          {stage === "solve" && (
            <QuestionSet
              title="Knowledge checks"
              intro="Mastery requires every check to be correct. Answers are graded in your browser; the explanations are the lesson."
              questions={content.checks}
              submitLabel="Grade answers"
              onSubmit={(answers) => store.submitChecks(topicId, answers)}
            />
          )}

          {stage === "build" && (
            <>
              {hasSim && topic.simulation ? (
                <SimFrame slug={topic.simulation} onGraded={(passed) => store.recordSimRun(topicId, passed)} />
              ) : null}
              <section className="panel stack">
                <span className="eyebrow">Mission</span>
                <h2>{topic.title} — build it yourself</h2>
                <p>
                  The checks prove you can reason about this topic; the build step is where it becomes a system you could operate.
                  Produce an artifact — a diagram, a sizing sheet, a schema, a failure table — that another engineer could critique.
                </p>
                <span className="eyebrow dim">Deliverables</span>
                <ul className="bullet">
                  <li>A component diagram with the request path annotated for one representative action.</li>
                  <li>Capacity arithmetic: QPS, storage and bandwidth, with the assumptions written down.</li>
                  <li>The top two failure modes and the specific mechanism that contains each one.</li>
                  {hasSim ? <li>The simulator objective met, with the configuration that met it recorded.</li> : null}
                </ul>
              </section>
            </>
          )}

          {stage === "defend" && (
            <section className="panel stack">
              <span className="eyebrow">
                <PenLine size={12} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                Written defense
              </span>
              <h2>{content.defense.prompt}</h2>
              <p className="control-note">Your answer is saved in this browser and shown on your profile as a learning artifact.</p>
              <textarea
                className="defense-box"
                rows={8}
                value={defenseDraft}
                onChange={(e) => setDefenseDraft(e.target.value)}
                placeholder="State your choice, the trade-off you accepted, and what you would measure to know it worked."
              />
              <div className="split">
                <span className="eyebrow dim">{defenseDraft.trim().length} characters</span>
                <button type="button" className="button" onClick={() => store.submitDefense(topicId, defenseDraft)}>
                  Save defense
                </button>
              </div>
              <span className="eyebrow dim">Self-review rubric</span>
              <ul className="bullet">
                {content.defense.rubric.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="button ghost"
              disabled={stage === "learn"}
              onClick={() => setStage(STAGES[Math.max(0, STAGES.findIndex((s) => s.id === stage) - 1)]!.id)}
            >
              <ArrowLeft size={15} /> Back
            </button>
            {stage !== "defend" ? (
              <button
                type="button"
                className="button secondary"
                onClick={() => setStage(STAGES[Math.min(STAGES.length - 1, STAGES.findIndex((s) => s.id === stage) + 1)]!.id)}
              >
                Next stage <ArrowRight size={15} />
              </button>
            ) : continueTarget ? (
              <Link href={`/learn/${continueTarget.id}`} className="button">
                Next topic: {continueTarget.title} <ArrowRight size={15} />
              </Link>
            ) : null}
          </div>
        </div>

        <aside className="room-side stack">
          <section className="panel stack-sm">
            <span className="eyebrow">Mastery condition</span>
            <div className={`check-row${progress.checksPassed ? " ok" : ""}`}>
              <span aria-hidden="true">{progress.checksPassed ? "✓" : "○"}</span>
              Every knowledge check correct
            </div>
            {hasSim && (
              <div className={`check-row${progress.simulationPassed ? " ok" : ""}`}>
                <span aria-hidden="true">{progress.simulationPassed ? "✓" : "○"}</span>
                Simulator objective met
              </div>
            )}
            {mastered && <p className="mono">Mastered · review scheduled</p>}
          </section>

          <section className="panel stack-sm">
            <span className="eyebrow">
              <BookMarked size={12} style={{ verticalAlign: "-2px", marginRight: 6 }} />
              Source readings
            </span>
            {readingRefs.length === 0 ? (
              <p>No external readings for this topic.</p>
            ) : (
              readingRefs.map((reading) => (
                <div key={reading!.id} className="reading">
                  <strong>{reading!.title}</strong>
                  <small>{reading!.author}</small>
                  <p>{reading!.objective}</p>
                </div>
              ))
            )}
          </section>

          {topic.prereqs.length > 0 && (
            <section className="panel stack-sm">
              <span className="eyebrow">Prerequisites</span>
              {topic.prereqs.map((id) => (
                <Link key={id} href={`/learn/${id}`} className="check-row ok">
                  <span aria-hidden="true">{isMastered(store.topics, id) ? "✓" : "○"}</span>
                  {topicById(id).title}
                </Link>
              ))}
            </section>
          )}

          <section className="panel stack-sm">
            <span className="eyebrow">
              <Terminal size={12} style={{ verticalAlign: "-2px", marginRight: 6 }} />
              Deterministic model
            </span>
            <p className="control-note">
              Every simulator is seeded and framework-free. Identical inputs produce identical output on every reload and in the
              test suite.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
