"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Lock, Target } from "lucide-react";
import { PHASES } from "@/lib/curriculum/phases";
import { TOPICS, topicById } from "@/lib/curriculum/topics";
import { assessmentsByPhase } from "@/lib/curriculum/assessments";
import { isAvailable, isMastered } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import { PageHead, Pill, ProgressBar } from "./ui/primitives";

export function WorldMap() {
  const state = useProgressStore();
  const [phaseId, setPhaseId] = useState(PHASES[0]!.id);
  const phase = PHASES.find((p) => p.id === phaseId)!;
  const topics = TOPICS.filter((t) => t.phase === phaseId);
  const mastered = topics.filter((t) => isMastered(state.topics, t.id));
  const bosses = assessmentsByPhase(phaseId);

  return (
    <div className="stack">
      <PageHead
        label="CAMPAIGN"
        title="Five worlds, one dependency graph"
        text="Worlds unlock in order. Inside a world the prerequisite chain decides what is reachable, and mastery — checks passed plus simulator objective met — decides what unlocks."
      />

      <div className="worlds">
        {PHASES.map((p) => {
          const worldTopics = TOPICS.filter((t) => t.phase === p.id);
          const done = worldTopics.filter((t) => isMastered(state.topics, t.id)).length;
          const startable = worldTopics.some((t) => isAvailable(t.id, state.topics) && !isMastered(state.topics, t.id));
          return (
            <button
              key={p.id}
              type="button"
              className={`world-card${phaseId === p.id ? " active" : ""}`}
              style={{ ["--world" as string]: p.accent }}
              onClick={() => setPhaseId(p.id)}
              aria-pressed={phaseId === p.id}
            >
              <span className="world-tag">World 0{p.order}</span>
              <strong>{p.title}</strong>
              <p>{p.subtitle}</p>
              <div className="row" style={{ gap: 6 }}>
                <Pill tone={done === worldTopics.length ? "mint" : undefined}>
                  {done}/{worldTopics.length} mastered
                </Pill>
                {startable && <Pill tone="amber">In reach</Pill>}
              </div>
            </button>
          );
        })}
      </div>

      <section className="panel stack">
        <div className="split">
          <div>
            <span className="eyebrow" style={{ color: phase.accent }}>
              WORLD 0{phase.order} · {phase.title}
            </span>
            <h2>{phase.subtitle}</h2>
            <p>{phase.outcome}</p>
          </div>
          <div className="stack-sm" style={{ minWidth: 180 }}>
            <ProgressBar value={mastered.length} max={topics.length} label={`${phase.title} progress`} />
            <small className="mono">
              {mastered.length}/{topics.length} mastered
            </small>
          </div>
        </div>

        <div className="topic-chain">
          {topics.map((topic) => {
            const progress = state.topics[topic.id];
            const done = isMastered(state.topics, topic.id);
            const open = isAvailable(topic.id, state.topics);
            return (
              <div key={topic.id} className={`chain-row${done ? " done" : ""}${open ? "" : " locked"}`}>
                <span className="chain-glyph" aria-hidden="true">
                  {done ? <Check size={14} /> : open ? <Target size={14} /> : <Lock size={13} />}
                </span>
                <div className="chain-body">
                  <div className="split">
                    <span>
                      <span className="node-title">{topic.title}</span>
                      <small className="chain-summary">{topic.summary}</small>
                    </span>
                    <span className="row" style={{ gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {topic.checkpoint && <Pill tone="amber">Checkpoint {topic.checkpoint.toUpperCase()}</Pill>}
                      {topic.simulation && <Pill>{topic.simulation}</Pill>}
                      <Pill>{topic.baseXp} XP</Pill>
                    </span>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                    {topic.prereqs.length === 0 ? (
                      <small className="mono">no prerequisites</small>
                    ) : (
                      topic.prereqs.map((id) => (
                        <span key={id} className={`chip${isMastered(state.topics, id) ? " ok" : ""}`}>
                          {isMastered(state.topics, id) ? "✓" : "○"} {topicById(id).title}
                        </span>
                      ))
                    )}
                  </div>
                  <small className="mono">
                    {progress?.masteredAt != null
                      ? "mastered"
                      : progress
                        ? `attempted · ${progress.checksPassed ? "checks passed" : "checks outstanding"}${topic.simulation ? ` · sim ${progress.simulationPassed ? "met" : "outstanding"}` : ""}`
                        : open
                          ? "available"
                          : "locked — master the prerequisites"}
                  </small>
                </div>
                {open ? (
                  <Link href={`/learn/${topic.id}`} className="button" style={{ alignSelf: "center" }}>
                    {done ? "Revisit" : "Enter"} <ArrowRight size={15} />
                  </Link>
                ) : (
                  <span className="pill" style={{ alignSelf: "center" }}>
                    Locked
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="boss-strip">
          {bosses.map((boss) => {
            const result = state.assessments[boss.id];
            const prereqsMastered = boss.requires.every((id) => isMastered(state.topics, id));
            return (
              <div key={boss.id} className="boss-card">
                <span className="eyebrow dim">{boss.kind === "boss" ? "WORLD BOSS" : "MILESTONE"}</span>
                <strong>{boss.title}</strong>
                <small>{boss.scenario}</small>
                <div className="row" style={{ gap: 6 }}>
                  {result?.passed ? <Pill tone="mint">Passed</Pill> : prereqsMastered ? <Pill tone="amber">Unlocked</Pill> : <Pill>Locked</Pill>}
                </div>
                <Link
                  href={`/arena/${boss.id}`}
                  className={`button${prereqsMastered ? "" : " secondary"}`}
                  aria-disabled={!prereqsMastered}
                  style={{ justifySelf: "start" }}
                >
                  {result?.passed ? "Re-attempt" : "Open brief"} <ArrowRight size={15} />
                </Link>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
