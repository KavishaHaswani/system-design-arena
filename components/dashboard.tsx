"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  ChevronRight,
  Flame,
  Gauge,
  Target,
} from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/curriculum/achievements";
import { PHASES } from "@/lib/curriculum/phases";
import { TOPICS, topicById } from "@/lib/curriculum/topics";
import { revisionQueue } from "@/lib/gamification/mastery";
import { levelProgress, rankForLevel } from "@/lib/gamification/xp";
import {
  selectAchievements,
  selectNextTopic,
  selectStreak,
  useProgressStore,
} from "@/lib/state/store";
import { Metric, Pill, ProgressBar } from "./ui/primitives";

function Topology() {
  return (
    <svg className="topology" viewBox="0 0 420 250" role="img" aria-label="Request routing: clients through a load balancer to three stateless servers, with a cache and data tier">
      <defs>
        <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0V22" fill="none" stroke="#1b2735" strokeWidth="1" />
        </pattern>
        <radialGradient id="glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#4fe0c0" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#4fe0c0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="420" height="250" fill="url(#grid)" opacity="0.55" />
      <circle cx="210" cy="120" r="110" fill="url(#glow)" />

      <g stroke="#2c6f63" strokeWidth="1.4" fill="none">
        <path d="M44 120H104" />
        <path d="M168 120H196" />
        <path d="M244 120H282V56H322" />
        <path d="M244 120H322" />
        <path d="M244 120H282V184H322" />
        <path d="M120 145V196H196" />
      </g>

      <circle cx="40" cy="120" r="7" fill="#0e2430" stroke="#4fe0c0" strokeWidth="1.4" />
      <rect x="104" y="98" width="64" height="44" rx="8" fill="#10262d" stroke="#4fe0c0" strokeWidth="1.3" />
      <text x="136" y="117" textAnchor="middle" fill="#bff5e7" fontSize="9" fontFamily="monospace">
        BALANCER
      </text>
      <text x="136" y="129" textAnchor="middle" fill="#6f9c95" fontSize="7.5" fontFamily="monospace">
        L7
      </text>

      {[56, 120, 184].map((y, i) => (
        <g key={y}>
          <rect x="322" y={y - 15} width="58" height="30" rx="6" fill="#161a33" stroke="#a99bff" strokeWidth="1.2" />
          <text x="351" y={y + 3.5} textAnchor="middle" fill="#d6cdff" fontSize="8.5" fontFamily="monospace">
            WEB-0{i + 1}
          </text>
        </g>
      ))}

      <rect x="196" y="196" width="74" height="30" rx="6" fill="#101c28" stroke="#f5b76a" strokeWidth="1.2" />
      <text x="233" y="215" textAnchor="middle" fill="#f7d7ab" fontSize="8.5" fontFamily="monospace">
        CACHE
      </text>
      <text x="18" y="238" fill="#5d7189" fontSize="8" fontFamily="monospace">
        FIG 01 · ONE REQUEST, FIVE FAILURE DOMAINS
      </text>
    </svg>
  );
}

export function Dashboard() {
  const state = useProgressStore();
  const now = Date.now();

  const nextId = useMemo(() => selectNextTopic(state), [state]);
  const nextTopic = nextId ? topicById(nextId) : null;
  const phase = nextTopic ? PHASES.find((p) => p.id === nextTopic.phase) : undefined;
  const mastered = TOPICS.filter((t) => state.topics[t.id]?.masteredAt != null);
  const level = levelProgress(state.xp);
  const streak = selectStreak(state, now);
  const unlocked = selectAchievements(state);
  const due = revisionQueue(state.topics, now);
  const recent = ACHIEVEMENTS.filter((a) => unlocked.includes(a.id)).slice(-3);

  return (
    <div className="stack">
      <section className="hero">
        <div className="stack">
          <span className="eyebrow">SYSTEM DESIGN · FIVE WORLDS · 34 ASSESSED TOPICS</span>
          <h1>
            Build systems.
            <br />
            Break assumptions.
            <br />
            Defend the design.
          </h1>
          <p>
            Each topic is a quest: a scenario you react to, an idea explained one step at a time, a
            simulation you can break, and a check that has to be right before anything unlocks. Mastery
            is demonstrated, never clicked.
          </p>
          <div className="row" style={{ marginTop: 4 }}>
            {nextTopic ? (
              <Link href={`/learn/${nextTopic.id}`} className="button">
                {mastered.length === 0 ? "Begin the campaign" : "Continue"} <ArrowRight size={16} />
              </Link>
            ) : (
              <Link href="/arena" className="button">
                All topics mastered — final boss <ArrowRight size={16} />
              </Link>
            )}
            <Link href="/worlds" className="button secondary">
              World map
            </Link>
          </div>
        </div>
        <Topology />
      </section>

      <div className="metrics">
        <Metric label={`Level ${level.level} · ${rankForLevel(level.level)}`} value={`${state.xp.toLocaleString()} XP`}>
          <div className="xpbar" aria-hidden="true">
            <i style={{ width: `${level.percent}%` }} />
          </div>
          <small style={{ fontFamily: "inherit", letterSpacing: 0, textTransform: "none" }}>
            {level.into} / {level.needed} XP to level {level.level + 1}
          </small>
        </Metric>
        <Metric label="Curriculum mastery" value={`${mastered.length} / ${TOPICS.length}`} detail="Topics with checks passed and simulation objective met">
          <ProgressBar value={mastered.length} max={TOPICS.length} label="Topics mastered" />
        </Metric>
        <Metric
          label="Learning streak"
          value={
            <span className="row" style={{ gap: 6 }}>
              {streak} {streak >= 2 && <Flame size={17} style={{ color: "var(--amber)" }} />}
            </span>
          }
          detail={streak > 0 ? "Consecutive days with assessed work" : "Pass a check to start a streak"}
        />
      </div>

      <div className="grid-2">
        <section className="panel stack">
          <div className="split">
            <span className="eyebrow">Recommended next</span>
            {phase && <span className="world-tag" style={{ ["--world" as string]: phase.accent }}>World 0{phase.order}</span>}
          </div>
          {nextTopic ? (
            <>
              <h2>{nextTopic.title}</h2>
              <p>{nextTopic.summary}</p>
              <div className="row">
                <Pill>{nextTopic.baseXp} XP</Pill>
                {nextTopic.simulation && <Pill tone="mint">Simulator objective</Pill>}
                {nextTopic.prereqs.length > 0 && <Pill>{nextTopic.prereqs.length} prerequisite{nextTopic.prereqs.length > 1 ? "s" : ""} cleared</Pill>}
              </div>
              <Link href={`/learn/${nextTopic.id}`} className="button" style={{ justifySelf: "start" }}>
                Open the quest <ChevronRight size={16} />
              </Link>
            </>
          ) : (
            <p>Every topic is mastered. The final boss and the revision queue remain.</p>
          )}
        </section>

        <section className="panel stack">
          <div className="split">
            <span className="eyebrow">Revision queue</span>
            <Gauge size={16} style={{ color: "var(--faint)" }} aria-hidden="true" />
          </div>
          <h2>{due.length > 0 ? `${due.length} topic${due.length > 1 ? "s" : ""} due` : "Nothing due"}</h2>
          {due.length === 0 ? (
            <p>
              Mastered topics return on a spaced schedule (1 day, 3 days, then expanding intervals). Pass a mission to
              schedule the first review.
            </p>
          ) : (
            <div className="stack-sm">
              {due.slice(0, 3).map(({ topicId }) => (
                <Link key={topicId} href={`/review/${topicId}`} className="node">
                  <span className="node-icon">
                    <BookOpenCheck size={14} />
                  </span>
                  <span>
                    <span className="node-title">{topicById(topicId).title}</span>
                    <small>Due now · different questions from the first pass</small>
                  </span>
                  <ArrowRight size={15} className="arrow" />
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="panel stack">
          <span className="eyebrow">Skill development</span>
          <h2>Prerequisite chain</h2>
          <div className="tree">
            {TOPICS.filter((t) => t.phase === "phase-1").map((topic) => {
              const p = state.topics[topic.id];
              const masteredNow = p?.masteredAt != null;
              return (
                <Link
                  key={topic.id}
                  href={masteredNow || state.topics[topic.id] ? `/learn/${topic.id}` : "#"}
                  className={`node${masteredNow ? " done" : ""}${p ? "" : " locked"}`}
                  aria-disabled={!p && topic.prereqs.length > 0}
                >
                  <span className="node-icon">
                    <Target size={14} />
                  </span>
                  <span>
                    <span className="node-title">{topic.title}</span>
                    <small>
                      {masteredNow
                        ? "Mastered"
                        : p?.checksPassed
                          ? "Checks passed · simulation objective outstanding"
                          : p
                            ? "In progress"
                            : topic.prereqs.length === 0
                              ? "Available"
                              : "Locked behind prerequisites"}
                    </small>
                  </span>
                  {masteredNow && <Award size={14} className="arrow" style={{ color: "var(--mint)" }} />}
                </Link>
              );
            })}
          </div>
        </section>

        <section className="panel stack">
          <span className="eyebrow">Service record</span>
          <h2>Recent achievements</h2>
          {recent.length === 0 ? (
            <p>
              No badges yet. Master your first topic to earn <strong>First Mission Completed</strong>, and pass Milestone 1
              for <strong>Hash Slinger</strong>.
            </p>
          ) : (
            <div className="stack-sm">
              {recent.map((achievement) => (
                <div key={achievement.id} className="row" style={{ gap: 9 }}>
                  <Award size={16} style={{ color: "var(--mint)" }} aria-hidden="true" />
                  <span>
                    <strong style={{ fontSize: "0.88rem" }}>{achievement.title}</strong>
                    <br />
                    <small>{achievement.description}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
          <Link href="/profile" className="text-link">
            Full learning record <ArrowRight size={14} />
          </Link>
          <hr className="divider" />
          <span className="eyebrow dim">Checkpoints completed</span>
          <div className="row">
            {["Milestone 1 · Hashing", "Milestone 2 · Failover", "Milestone 3 · Pipeline"].map((label, index) => {
              const id = ["milestone-1-consistent-hashing", "milestone-2-raft-failover", "milestone-3-realtime-pipeline"][index]!;
              const passed = state.assessments[id]?.passed === true;
              return (
                <Pill key={id} tone={passed ? "mint" : undefined}>
                  {passed ? "✓" : "○"} {label}
                </Pill>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
