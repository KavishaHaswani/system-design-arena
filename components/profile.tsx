"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Award, Download, RotateCcw } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/curriculum/achievements";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";
import { PHASES } from "@/lib/curriculum/phases";
import { TOPICS } from "@/lib/curriculum/topics";
import { revisionQueue, upcomingRevisions } from "@/lib/gamification/mastery";
import { levelProgress, rankForLevel, totalXpForLevel } from "@/lib/gamification/xp";
import { selectAchievements, selectStreak, useProgressStore } from "@/lib/state/store";
import { syncStatus, pushProgress, type SyncStatus } from "@/lib/supabase/sync";
import { PageHead, Pill, ProgressBar } from "./ui/primitives";

function SkillTree() {
  const state = useProgressStore();
  const width = 880;
  const height = 460;
  const coords = (x: number, y: number) => ({ cx: (x / 100) * (width - 60) + 30, cy: (y / 100) * (height - 60) + 30 });

  return (
    <div className="skill-tree">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Skill tree of all curriculum topics by prerequisite">
        {TOPICS.flatMap((topic) =>
          topic.prereqs.map((prereqId) => {
            const from = TOPICS.find((t) => t.id === prereqId);
            if (!from) return null;
            const a = coords(from.map.x, from.map.y);
            const b = coords(topic.map.x, topic.map.y);
            const done = state.topics[prereqId]?.masteredAt != null && state.topics[topic.id]?.masteredAt != null;
            const midX = (a.cx + b.cx) / 2;
            return (
              <path
                key={`${prereqId}-${topic.id}`}
                d={`M${a.cx},${a.cy} C${midX},${a.cy} ${midX},${b.cy} ${b.cx},${b.cy}`}
                fill="none"
                stroke={done ? "#2f8f7c" : "#22303f"}
                strokeWidth={done ? 1.8 : 1.2}
              />
            );
          }),
        )}
        {TOPICS.map((topic) => {
          const point = coords(topic.map.x, topic.map.y);
          const mastered = state.topics[topic.id]?.masteredAt != null;
          const attempted = state.topics[topic.id] !== undefined;
          const accent = PHASES.find((p) => p.id === topic.phase)?.accent ?? "#4fe0c0";
          return (
            <g key={topic.id}>
              <circle
                cx={point.cx}
                cy={point.cy}
                r={mastered ? 8 : 6}
                fill={mastered ? accent : attempted ? "#1b2a3a" : "#111a24"}
                stroke={mastered ? accent : attempted ? "#5d7189" : "#2a3a4a"}
                strokeWidth="1.6"
              />
              <text
                x={point.cx}
                y={point.cy + (topic.map.y > 50 ? 20 : -12)}
                textAnchor="middle"
                fill={mastered ? "#c7d6e6" : "#5d7189"}
                fontSize="9"
                fontFamily="monospace"
              >
                {topic.title.length > 26 ? `${topic.title.slice(0, 24)}…` : topic.title}
              </text>
              <title>{`${topic.title} — ${mastered ? "mastered" : attempted ? "in progress" : "not started"}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="legend">
        {PHASES.map((phase) => (
          <span key={phase.id}>
            <i style={{ background: phase.accent }} aria-hidden="true" /> World 0{phase.order}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Profile() {
  const state = useProgressStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const [sync, setSync] = useState<SyncStatus | null>(null);
  const [pushing, setPushing] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    syncStatus().then((status) => {
      if (active) setSync(status);
    });
    return () => {
      active = false;
    };
  }, []);
  const now = Date.now();
  const level = levelProgress(state.xp);
  const unlocked = new Set(selectAchievements(state));
  const mastered = TOPICS.filter((t) => state.topics[t.id]?.masteredAt != null);
  const due = useMemo(() => revisionQueue(state.topics, now), [state.topics, now]);
  const upcoming = useMemo(() => upcomingRevisions(state.topics, now), [state.topics, now]);
  const streak = selectStreak(state, now);
  const defenses = TOPICS.filter((t) => (state.topics[t.id]?.defense ?? "").trim().length > 0);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `system-design-arena-progress-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack">
      <PageHead
        label="LEARNING RECORD"
        title={`${rankForLevel(level.level)} · Level ${level.level}`}
        text="Everything here is derived from stored progress: XP, mastery, assessment results, revision schedule and written defenses. Nothing is decorative."
      />

      <div className="metrics">
        <div className="metric">
          <small>Experience</small>
          <strong>{state.xp.toLocaleString()} XP</strong>
          <div className="xpbar" aria-hidden="true">
            <i style={{ width: `${level.percent}%` }} />
          </div>
          <small style={{ fontSize: "0.76rem", textTransform: "none", letterSpacing: 0, fontFamily: "inherit" }}>
            {level.into} / {level.needed} to level {level.level + 1} (at {totalXpForLevel(level.level + 1).toLocaleString()} XP)
          </small>
        </div>
        <div className="metric">
          <small>Topics mastered</small>
          <strong>
            {mastered.length} / {TOPICS.length}
          </strong>
          <ProgressBar value={mastered.length} max={TOPICS.length} label="Topics mastered" />
        </div>
        <div className="metric">
          <small>Assessments passed</small>
          <strong>
            {ASSESSMENTS.filter((a) => state.assessments[a.id]?.passed).length} / {ASSESSMENTS.length}
          </strong>
          <small style={{ fontSize: "0.76rem", textTransform: "none", letterSpacing: 0, fontFamily: "inherit" }}>
            3 mandatory checkpoints + 5 world bosses
          </small>
        </div>
        <div className="metric">
          <small>Study time</small>
          <strong>
            {Math.floor(state.activeSeconds / 3600)}h {Math.floor((state.activeSeconds % 3600) / 60)}m
          </strong>
          <small style={{ fontSize: "0.76rem", textTransform: "none", letterSpacing: 0, fontFamily: "inherit" }}>
            {streak}-day streak · {state.simRuns} simulator runs
          </small>
        </div>
      </div>

      <section className="panel stack">
        <span className="eyebrow">Skill development</span>
        <h2>Prerequisite graph</h2>
        <p className="control-note">
          Every edge is a declared prerequisite. Filled nodes are mastered; outlined nodes have been attempted.
        </p>
        <SkillTree />
      </section>

      <div className="grid-2">
        <section className="panel stack">
          <span className="eyebrow">Assessment record</span>
          <h2>Checkpoints and bosses</h2>
          {ASSESSMENTS.map((assessment) => {
            const result = state.assessments[assessment.id];
            return (
              <div key={assessment.id} className="split" style={{ alignItems: "center", gap: 12 }}>
                <span>
                  <strong style={{ fontSize: "0.9rem" }}>{assessment.title}</strong>
                  <br />
                  <small>
                    {result
                      ? `${result.attempts} attempt${result.attempts === 1 ? "" : "s"} · best ${Math.round(result.score * 100)}%`
                      : "not attempted"}
                  </small>
                </span>
                <Pill tone={result?.passed ? "mint" : undefined}>{result?.passed ? "Passed" : assessment.kind === "boss" ? "Boss" : "Checkpoint"}</Pill>
              </div>
            );
          })}
        </section>

        <section className="panel stack">
          <span className="eyebrow">Revision schedule</span>
          <h2>{due.length > 0 ? `${due.length} due now` : "Up to date"}</h2>
          {due.length === 0 && upcoming.length === 0 ? (
            <p>Master a topic to start the spaced schedule (1 day → 3 days → expanding by ease).</p>
          ) : (
            <div className="stack-sm">
              {due.map(({ topicId }) => (
                <Link key={topicId} href={`/review/${topicId}`} className="node">
                  <span className="node-title">{TOPICS.find((t) => t.id === topicId)?.title}</span>
                  <small>Due now</small>
                </Link>
              ))}
              {upcoming.map(({ topicId, dueAt }) => (
                <div key={topicId} className="node locked">
                  <span className="node-title">{TOPICS.find((t) => t.id === topicId)?.title}</span>
                  <small>due {new Date(dueAt).toLocaleDateString()}</small>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel stack">
        <div className="split">
          <span className="eyebrow">Achievements</span>
          <span className="eyebrow dim">
            {unlocked.size}/{ACHIEVEMENTS.length}
          </span>
        </div>
        <div className="achievements">
          {ACHIEVEMENTS.map((achievement) => {
            const earned = unlocked.has(achievement.id);
            return (
              <div key={achievement.id} className={`achievement${earned ? " earned" : ""}`}>
                <Award size={16} aria-hidden="true" />
                <strong>{achievement.title}</strong>
                <small>{achievement.description}</small>
              </div>
            );
          })}
        </div>
      </section>

      {defenses.length > 0 && (
        <section className="panel stack">
          <span className="eyebrow">Written defenses</span>
          <h2>{defenses.length} saved</h2>
          {defenses.map((topic) => (
            <details key={topic.id} className="defense-entry">
              <summary>{topic.title}</summary>
              <p>{state.topics[topic.id]?.defense}</p>
            </details>
          ))}
        </section>
      )}


      <section className="panel stack">
        <div className="split">
          <span className="eyebrow">Cloud sync</span>
          <Pill tone={sync?.state === "ready" ? "mint" : undefined}>
            {sync === null ? "checking" : sync.state === "ready" ? "configured" : sync.state === "signed-out" ? "signed out" : sync.state === "disabled" ? "not configured" : "error"}
          </Pill>
        </div>
        <p>
          {sync === null
            ? "Checking backend configuration…"
            : sync.state === "ready"
              ? "Supabase is configured and you are signed in. Pushing writes your local progress to Postgres under row-level security."
              : sync.reason}
        </p>
        {sync?.state === "ready" && (
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="button secondary"
              disabled={pushing}
              onClick={async () => {
                setPushing(true);
                const outcome = await pushProgress(state);
                setPushMessage(outcome.ok ? "Progress written to Postgres." : outcome.messages.join(" · "));
                setPushing(false);
              }}
            >
              {pushing ? "Pushing…" : "Push progress to Supabase"}
            </button>
          </div>
        )}
        {pushMessage && <p className="control-note">{pushMessage}</p>}
        <p className="control-note">
          The backend schema — tables, foreign keys, check constraints, indexes, RLS policies, an XP trigger and
          answer-key isolation — lives in <code>supabase/migrations/0001_init.sql</code>. Nothing here claims to be synced
          until it is.
        </p>
      </section>

      <section className="panel stack">
        <span className="eyebrow">Your data</span>
        <h2>Storage and reset</h2>
        <p>
          Progress lives in this browser&apos;s local storage under <code>sda-progress-v2</code>. Export it as JSON to move it
          between devices; there is no server-side account in this build (see README).
        </p>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="button secondary" onClick={exportJson}>
            <Download size={15} /> Export progress
          </button>
          {confirmReset ? (
            <>
              <button type="button" className="button" onClick={() => { state.resetAll(); setConfirmReset(false); }}>
                Yes, erase everything
              </button>
              <button type="button" className="button ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className="button ghost" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={15} /> Reset progress
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
