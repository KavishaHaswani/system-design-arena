"use client";

import type { SimSlug } from "@/lib/curriculum/types";
import { CacheLab } from "./cache-lab";
import { HashingLab } from "./hashing-lab";
import { LatencyLab } from "./latency-lab";
import { RaftLab } from "./raft-lab";
import { ReplicationLab } from "./replication-lab";
import { StorageLab } from "./storage-lab";
import { StreamsLab } from "./streams-lab";
import { TrafficLab } from "./traffic-lab";

export const SIM_TITLES: Record<SimSlug, string> = {
  traffic: "Traffic & Load Balancing",
  cache: "Cache & Eviction",
  hashing: "Consistent Hashing Ring",
  storage: "Storage Engine Amplification",
  replication: "Replication & Failover",
  raft: "Raft Consensus",
  streams: "Streaming Pipeline",
  latency: "Tail Latency & Hedging",
};

const SIM_BLURB: Record<SimSlug, string> = {
  traffic: "Size a stateless fleet, lose a node, and watch the drop counter.",
  cache: "Trade hit rate against staleness, and find the crash that loses writes.",
  hashing: "Add a node and measure exactly how many keys move.",
  storage: "Prove the write-amplification and read-amplification trade with numbers.",
  replication: "Choose an acknowledgement mode and a read source, then kill the leader.",
  raft: "Partition five voters and watch a term change hand over leadership.",
  streams: "Partition a topic, crash a consumer, and see silent loss appear.",
  latency: "Fan out to four services and pull p99 under 250 ms.",
};

const LABS: Record<SimSlug, (props: { onGraded?: (passed: boolean) => void }) => React.ReactElement> = {
  traffic: TrafficLab,
  cache: CacheLab,
  hashing: HashingLab,
  storage: StorageLab,
  replication: ReplicationLab,
  raft: RaftLab,
  streams: StreamsLab,
  latency: LatencyLab,
};

export function SimFrame({ slug, onGraded }: { slug: SimSlug; onGraded?: (passed: boolean) => void }) {
  const Lab = LABS[slug];
  return (
    <section className="panel stack" aria-label={`Simulator: ${SIM_TITLES[slug]}`}>
      <div className="split">
        <div>
          <span className="eyebrow">SIMULATOR</span>
          <h2 className="sim-title">{SIM_TITLES[slug]}</h2>
          <p>{SIM_BLURB[slug]}</p>
        </div>
        <span className="pill mono">{slug}</span>
      </div>
      <Lab onGraded={onGraded} />
    </section>
  );
}
