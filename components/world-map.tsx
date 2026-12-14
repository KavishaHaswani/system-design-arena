"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Compass, Lock, Skull, Sparkles, Star, X } from "lucide-react";
import { PHASES } from "@/lib/curriculum/phases";
import { TOPICS, topicById } from "@/lib/curriculum/topics";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";
import { isAvailable, isMastered } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import type { PhaseId } from "@/lib/curriculum/types";

/** Each world gets its own atmospheric backdrop and palette. */
const WORLD_LOOK: Record<PhaseId, { sky: string; terrain: string; haze: string; motif: string; blurb: string }> = {
  "phase-1": {
    sky: "radial-gradient(760px 300px at 20% 0%, rgba(79,224,192,0.20), transparent 68%), linear-gradient(180deg, #0a1e24, #07121a 70%)",
    terrain: "linear-gradient(180deg, transparent, #0a2026 62%)",
    haze: "#4fe0c0",
    motif: "Harbour City · where single servers grow into fleets",
    blurb: "The foundation. Learn to name load, measure latency, and choose a data model before you ever touch a cluster.",
  },
  "phase-2": {
    sky: "radial-gradient(760px 300px at 80% 0%, rgba(169,155,255,0.22), transparent 68%), linear-gradient(180deg, #14132a, #0a0c18 70%)",
    terrain: "linear-gradient(180deg, transparent, #131430 62%)",
    haze: "#a99bff",
    motif: "The Vault · where bytes are kept, merged and lost",
    blurb: "Storage engines and the five papers that defined distributed storage: GFS, Bigtable, Dynamo and Spanner.",
  },
  "phase-3": {
    sky: "radial-gradient(760px 300px at 30% 0%, rgba(111,183,245,0.20), transparent 68%), linear-gradient(180deg, #0b1a30, #07101f 70%)",
    terrain: "linear-gradient(180deg, transparent, #0c1b33 62%)",
    haze: "#6fb7f5",
    motif: "The Archipelago · islands that must agree on one truth",
    blurb: "Replication, partitioning and consensus — including the two mandatory checkpoints on failover and leader election.",
  },
  "phase-4": {
    sky: "radial-gradient(760px 300px at 65% 0%, rgba(245,183,106,0.22), transparent 68%), linear-gradient(180deg, #241a0c, #120d07 70%)",
    terrain: "linear-gradient(180deg, transparent, #221810 62%)",
    haze: "#f5b76a",
    motif: "The Furnace · a million events a second",
    blurb: "Batch, streams and the tail: how to process everything, lose nothing, and keep p99 under budget.",
  },
  "phase-5": {
    sky: "radial-gradient(760px 300px at 50% 0%, rgba(240,129,156,0.24), transparent 68%), linear-gradient(180deg, #22101a, #120810 70%)",
    terrain: "linear-gradient(180deg, transparent, #200f18 62%)",
    haze: "#f0819c",
    motif: "The High Tower · where the interview happens",
    blurb: "The framework, real production case studies, and the final boss: a full system design interview under time pressure.",
  },
};

/** A small generative backdrop: stars for early worlds, waves for the archipelago. */
function WorldArt({ phase, seed }: { phase: PhaseId; seed: number }) {
  const look = WORLD_LOOK[phase];
  const dots = useMemo(() => {
    const out: { x: number; y: number; r: number; o: number }[] = [];
    let state = seed * 9301 + 49297;
    const rand = () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
    for (let i = 0; i < 46; i++) {
      out.push({ x: rand() * 100, y: rand() * 62, r: 0.4 + rand() * 1.1, o: 0.18 + rand() * 0.5 });
    }
    return out;
  }, [seed]);

  return (
    <svg className="world-art" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
      <rect width="400" height="200" fill="none" />
      {dots.map((d, i) => (
        <circle key={i} cx={d.x * 4} cy={d.y * 3.2} r={d.r} fill={look.haze} opacity={d.o} />
      ))}
      {phase === "phase-3" && (
        <g opacity="0.5">
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={`M${-20 + i * 30} 170 Q ${80 + i * 30} ${132 + i * 6} ${200 + i * 26} 176 T ${430} 168`}
              stroke={look.haze}
              strokeOpacity="0.28"
              fill="none"
              strokeWidth="1.4"
            />
          ))}
        </g>
      )}
      {phase === "phase-4" && (
        <g opacity="0.45">
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={30 + i * 40} y={150 - (i % 3) * 12} width="16" height={50 + (i % 3) * 12} rx="3" fill={look.haze} opacity={0.16 + (i % 3) * 0.08} />
          ))}
        </g>
      )}
      {phase === "phase-5" && (
        <g opacity="0.5">
          <polygon points="200,44 228,72 214,72 214,166 186,166 186,72 172,72" fill={look.haze} opacity="0.16" />
          <circle cx="200" cy="44" r="5" fill={look.haze} opacity="0.8" />
        </g>
      )}
      {phase === "phase-2" && (
        <g opacity="0.5">
          {[0, 1, 2].map((i) => (
            <ellipse key={i} cx={200} cy={168 - i * 14} rx={130 - i * 26} ry={16 - i * 3} fill="none" stroke={look.haze} strokeOpacity="0.32" strokeWidth="1.3" />
          ))}
        </g>
      )}
      {phase === "phase-1" && (
        <g opacity="0.5">
          <path d="M0 170 L60 132 L120 158 L190 118 L260 150 L330 112 L400 150 L400 200 L0 200 Z" fill={look.haze} opacity="0.1" />
          <path d="M0 170 L60 132 L120 158 L190 118 L260 150 L330 112 L400 150" fill="none" stroke={look.haze} strokeOpacity="0.3" strokeWidth="1.3" />
        </g>
      )}
    </svg>
  );
}

export function WorldMap() {
  const state = useProgressStore();
  const [phaseId, setPhaseId] = useState<PhaseId>(PHASES[0]!.id);
  const phase = PHASES.find((p) => p.id === phaseId)!;
  const look = WORLD_LOOK[phaseId];
  const topics = TOPICS.filter((t) => t.phase === phaseId);
  const mastered = topics.filter((t) => isMastered(state.topics, t.id));
  const boss = ASSESSMENTS.find((a) => a.id === phase.bossId);

  const ready = (topicId: string) => isAvailable(topicId, state.topics) && !isMastered(state.topics, topicId);

  return (
    <div className="world-hall">
      <header className="world-hall-head">
        <span className="quest-hero-kicker"><Compass size={12} style={{ verticalAlign: "-1px", marginRight: 6 }} />THE CAMPAIGN</span>
        <h1>Five worlds. One climb from single server to system architect.</h1>
        <p>
          Each world is a distinct environment with its own topics, its own boss, and its own set of ideas. You unlock them in
          order — and inside a world, mastery of one topic opens the next.
        </p>
      </header>

      <div className="world-cards">
        {PHASES.map((p, i) => {
          const pTopics = TOPICS.filter((t) => t.phase === p.id);
          const done = pTopics.filter((t) => isMastered(state.topics, t.id)).length;
          const active = p.id === phaseId;
          const pBoss = ASSESSMENTS.find((a) => a.id === p.bossId);
          const bossPassed = pBoss ? state.assessments[pBoss.id]?.passed === true : false;
          const started = pTopics.some((t) => state.topics[t.id] !== undefined);
          const reachable = pTopics.some((t) => ready(t.id)) || started || done > 0;
          const lock = i > 0 && !PHASES.slice(0, i).some((prev) => TOPICS.filter((t) => t.phase === prev.id).every((t) => isMastered(state.topics, t.id))) && !reachable;

          return (
            <button
              key={p.id}
              type="button"
              className={`world-card-v2${active ? " active" : ""}${lock ? " sealed" : ""}`}
              style={{ background: WORLD_LOOK[p.id].sky, ["--world" as string]: p.accent }}
              aria-pressed={active}
              onClick={() => setPhaseId(p.id)}
            >
              <WorldArt phase={p.id} seed={p.order} />
              <div className="world-card-v2-body">
                <span className="world-card-v2-kicker">World 0{p.order}</span>
                <strong>{p.title}</strong>
                <small>{LOOK_BLURB[p.id]}</small>
                <div className="world-card-v2-foot">
                  <span className="world-progress">
                    <i style={{ width: `${(done / pTopics.length) * 100}%` }} />
                  </span>
                  <span className="world-card-v2-count">{done}/{pTopics.length}</span>
                  {bossPassed ? <Star size={13} className="star" aria-label="Boss defeated" /> : lock ? <Lock size={13} /> : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <section
        className="world-realm"
        style={{ background: look.sky, ["--world" as string]: phase.accent }}
      >
        <div className="world-realm-env" aria-hidden="true">
          <WorldArt phase={phaseId} seed={phase.order + 10} />
        </div>
        <div className="world-realm-head">
          <div>
            <span className="quest-hero-kicker">World 0{phase.order} · {look.motif}</span>
            <h2>{phase.title}</h2>
            <p>{look.blurb}</p>
          </div>
          <div className="world-realm-stat">
            <strong>{mastered.length}<span>/{topics.length}</span></strong>
            <small>topics mastered</small>
            <span className="world-progress big">
              <i style={{ width: `${(mastered.length / topics.length) * 100}%` }} />
            </span>
          </div>
        </div>

        <div className="world-path">
          {topics.map((topic, i) => {
            const progress = state.topics[topic.id];
            const done = isMastered(state.topics, topic.id);
            const open = isAvailable(topic.id, state.topics);
            const nextUp = ready(topic.id);
            const prevOpen = i === 0 || isAvailable(topics[i - 1]!.id, state.topics) || isMastered(state.topics, topics[i - 1]!.id);
            void prevOpen;
            return (
              <div key={topic.id} className={`path-stop${done ? " done" : ""}${open ? " open" : " locked"}${nextUp ? " next" : ""}`}>
                {i > 0 && <span className={`path-link${done || open ? " lit" : ""}`} aria-hidden="true" />}
                <div className="path-node" aria-hidden="true">
                  {done ? <Check size={16} /> : open ? <span className="path-node-dot" /> : <Lock size={14} />}
                </div>
                <div className="path-card">
                  <div className="path-card-head">
                    <span className="path-card-index">Mission {String(i + 1).padStart(2, "0")}</span>
                    <div className="path-card-tags">
                      {topic.checkpoint && <span className="tag amber">Checkpoint {topic.checkpoint.toUpperCase()}</span>}
                      {topic.simulation && <span className="tag">{topic.simulation}</span>}
                      <span className="tag">+{topic.baseXp} XP</span>
                    </div>
                  </div>
                  <h3>{topic.title}</h3>
                  <p>{topic.summary}</p>
                  <div className="path-prereqs">
                    {topic.prereqs.length === 0 ? (
                      <span className="chip">no prerequisites</span>
                    ) : (
                      topic.prereqs.map((id) => (
                        <span key={id} className={`chip${isMastered(state.topics, id) ? " ok" : ""}`}>
                          {isMastered(state.topics, id) ? "✓" : "○"} {topicById(id).title}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="path-card-foot">
                    <span className="path-state">
                      {done
                        ? "Mastered"
                        : progress
                          ? progress.checksPassed
                            ? topic.simulation && !progress.simulationPassed
                              ? "Checks passed · simulator objective outstanding"
                              : "In progress"
                            : "In progress"
                          : open
                            ? nextUp
                              ? "Ready to start"
                              : "Available"
                            : "Sealed — master the prerequisites"}
                    </span>
                    {open ? (
                      <Link href={`/learn/${topic.id}`} className={`button${nextUp ? "" : " secondary"}`}>
                        {done ? "Replay" : nextUp ? "Start mission" : "Enter"} <ArrowRight size={14} />
                      </Link>
                    ) : (
                      <span className="pill"><Lock size={11} /> Sealed</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {boss && (
          <div className="realm-boss">
            <div className="realm-boss-art" aria-hidden="true">
              {state.assessments[boss.id]?.passed ? <Star size={26} /> : <Skull size={26} />}
            </div>
            <div className="realm-boss-body">
              <span className="quest-hero-kicker">{boss.kind === "boss" ? "World boss" : "Milestone"}</span>
              <strong>{boss.title}</strong>
              <p>{boss.scenario}</p>
              <div className="realm-boss-req">
                {boss.requires.map((id) => (
                  <span key={id} className={`chip${isMastered(state.topics, id) ? " ok" : ""}`}>
                    {isMastered(state.topics, id) ? "✓" : "○"} {topicById(id).title}
                  </span>
                ))}
              </div>
            </div>
            <div className="realm-boss-actions">
              {state.assessments[boss.id]?.passed ? (
                <span className="pill mint"><Sparkles size={12} /> Defeated</span>
              ) : boss.requires.every((id) => isMastered(state.topics, id)) ? (
                <span className="pill amber"><Sparkles size={12} /> Unlocked</span>
              ) : (
                <span className="pill"><X size={11} /> Sealed</span>
              )}
              <Link href={`/arena/${boss.id}`} className="button secondary">
                View the brief <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const LOOK_BLURB: Record<PhaseId, string> = {
  "phase-1": "Scalability, latency and the trade-offs behind every tier.",
  "phase-2": "Storage engines and the papers that defined distributed storage.",
  "phase-3": "Replication, partitioning and consensus.",
  "phase-4": "Batch, streams and tail latency.",
  "phase-5": "Interview framework and production case studies.",
};
