"use client";

import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Swords } from "lucide-react";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";
import { PHASES } from "@/lib/curriculum/phases";
import { topicById } from "@/lib/curriculum/topics";
import { isMastered } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import { PageHead, Pill } from "@/components/ui/primitives";

export function ArenaIndex() {
  const state = useProgressStore();
  const milestones = ASSESSMENTS.filter((a) => a.kind === "milestone");
  const bosses = ASSESSMENTS.filter((a) => a.kind === "boss");

  const card = (assessmentId: string) => {
    const assessment = ASSESSMENTS.find((a) => a.id === assessmentId)!;
    const result = state.assessments[assessment.id];
    const unlocked = assessment.requires.every((id) => isMastered(state.topics, id));
    return (
      <article key={assessment.id} className={`panel stack-sm arena-card${result?.passed ? " cleared" : ""}`}>
        <div className="split">
          <span className="eyebrow dim">{assessment.kind === "boss" ? `WORLD 0${PHASES.find((p) => p.id === assessment.phase)?.order}` : "CHECKPOINT"}</span>
          {result?.passed ? (
            <Pill tone="mint">
              <ShieldCheck size={12} style={{ verticalAlign: "-1px" }} /> Passed · {Math.round(result.score * 100)}%
            </Pill>
          ) : unlocked ? (
            <Pill tone="amber">Unlocked</Pill>
          ) : (
            <Pill>
              <Lock size={11} style={{ verticalAlign: "-1px" }} /> Locked
            </Pill>
          )}
        </div>
        <h3>{assessment.title}</h3>
        <p>{assessment.scenario}</p>
        <span className="eyebrow dim">Requires mastery of</span>
        <div className="row wrap" style={{ gap: 6 }}>
          {assessment.requires.map((id) => (
            <span key={id} className={`chip${isMastered(state.topics, id) ? " ok" : ""}`}>
              {isMastered(state.topics, id) ? "✓" : "○"} {topicById(id).title}
            </span>
          ))}
        </div>
        <div className="split">
          <small className="mono">pass mark {Math.round(assessment.minPassScore * 100)}%</small>
          <Link href={`/arena/${assessment.id}`} className={`button${unlocked ? "" : " secondary"}`}>
            {result?.passed ? "Re-attempt" : "Open the brief"} <ArrowRight size={15} />
          </Link>
        </div>
      </article>
    );
  };

  return (
    <div className="stack">
      <PageHead
        label="CHALLENGE ARENA"
        title="Assessments decide mastery. Nothing else does."
        text="The three mandatory syllabus checkpoints plus one boss per world. Every assessment combines a graded simulator objective with a written analysis that must answer each required point with quantitative evidence."
      />

      <section className="stack-sm">
        <h2 className="section-h">
          <Swords size={16} style={{ verticalAlign: "-2px", marginRight: 8 }} />
          Mandatory checkpoints
        </h2>
        <div className="arena-grid">{milestones.map((m) => card(m.id))}</div>
      </section>

      <section className="stack-sm">
        <h2 className="section-h">World bosses</h2>
        <div className="arena-grid">{bosses.map((b) => card(b.id))}</div>
      </section>

      <p className="control-note">
        Locked assessments can be opened to read the brief — that is deliberate. Reading the scenario is useful; passing it
        without the prerequisites is not possible.
      </p>
    </div>
  );
}
