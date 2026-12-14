"use client";

import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { TOPICS } from "@/lib/curriculum/topics";
import { contentFor, hasContent } from "@/lib/content";
import type { SimSlug } from "@/lib/curriculum/types";
import { SIM_TITLES } from "@/components/sim/sim-frame";
import { useProgressStore } from "@/lib/state/store";
import { PageHead, Pill } from "@/components/ui/primitives";

const SIMS: { slug: SimSlug; teases: string; outputs: string[] }[] = [
  {
    slug: "traffic",
    teases: "Capacity, headroom and a single point of failure",
    outputs: ["Dropped requests per second", "Per-server utilisation", "Failover headroom after one loss"],
  },
  {
    slug: "cache",
    teases: "Hit rate against staleness, and the write that disappears",
    outputs: ["Hit rate and store reads", "Stale reads", "Acknowledged writes lost on crash"],
  },
  {
    slug: "hashing",
    teases: "Modulo hashing versus a ring with virtual nodes",
    outputs: ["Keys moved on join", "Ownership imbalance", "Whether every moved key reaches the new node"],
  },
  {
    slug: "storage",
    teases: "B-tree page splits versus LSM compaction",
    outputs: ["Write amplification", "Read amplification", "Fill factor and SSTable count"],
  },
  {
    slug: "replication",
    teases: "Acknowledgement modes, read sources and leader failure",
    outputs: ["Acknowledged writes lost on failover", "Staleness of a probe read", "Promoted replica"],
  },
  {
    slug: "raft",
    teases: "Five voters, a partition, a term change",
    outputs: ["Majority-side leader election", "Minority commit safety", "Rolled-back suffix at the heal"],
  },
  {
    slug: "streams",
    teases: "Partitions, consumer crashes and the commit ordering that loses data",
    outputs: ["Events lost or duplicated", "Throughput headroom", "Per-partition lag"],
  },
  {
    slug: "latency",
    teases: "Fan-out, tail amplification and hedging",
    outputs: ["p50 → p99.9", "Tail ratio", "Hedge rate and extra backend calls"],
  },
];

export function LabIndex() {
  const state = useProgressStore();

  return (
    <div className="stack">
      <PageHead
        label="PRACTICE"
        title="Simulation Lab"
        text="Eight deterministic models, all seeded and framework-free. Each one re-derives its own graded scenario, so a slider position cannot fake a pass."
      />
      <div className="lab-grid">
        {SIMS.map((sim) => {
          const users = TOPICS.filter((t) => t.simulation === sim.slug);
          const passed = users.filter((t) => state.topics[t.id]?.simulationPassed).length;
          return (
            <section key={sim.slug} className="panel stack-sm">
              <div className="split">
                <span className="eyebrow">
                  <FlaskConical size={12} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                  {sim.slug}
                </span>
                <Pill tone={passed > 0 ? "mint" : undefined}>
                  {users.length === 0 ? "unused" : `${passed}/${users.length} objectives`}
                </Pill>
              </div>
              <h2 className="sim-title">{SIM_TITLES[sim.slug]}</h2>
              <p>{sim.teases}</p>
              <ul className="bullet small">
                {sim.outputs.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              {users.length > 0 ? (
                <div className="row wrap" style={{ gap: 6 }}>
                  {users.map((topic) => (
                    <Link key={topic.id} href={`/learn/${topic.id}`} className="chip">
                      {hasContent(topic.id) ? contentFor(topic.id).lesson.estimatedMinutes : 0} min · {topic.title}
                    </Link>
                  ))}
                </div>
              ) : null}
              {users[0] && (
                <Link href={`/learn/${users[0].id}`} className="button secondary" style={{ justifySelf: "start" }}>
                  Open in context <ArrowRight size={15} />
                </Link>
              )}
            </section>
          );
        })}
      </div>
      <p className="control-note">
        Simulations open inside their lesson so the model and the reading stay together. The lab page is the index — every
        simulator is reachable here, and each is linked to the topic whose mission it serves.
      </p>
    </div>
  );
}
