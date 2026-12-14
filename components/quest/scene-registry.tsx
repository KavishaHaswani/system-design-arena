"use client";

import type { SceneSpec } from "@/lib/quest/types";
import { CacheTiers, ConsensusMajority, FanoutTimeline, FaultLab, HashSpread, LatencyExplorer, LoadParameterScene, NinesLedger, ReplicationCards, ShopArchitecture } from "./scene-architecture";

/** The one place a scene kind is turned into a component. */
export function Scene({ scene, caption }: { scene: SceneSpec; caption?: string }) {
  switch (scene.kind) {
    case "shop-architecture":
      return <ShopArchitecture caption={caption ?? scene.caption} />;
    case "fault-lab":
      return <FaultLab caption={caption ?? scene.caption} />;
    case "load-parameter":
      return <LoadParameterScene caption={caption ?? scene.caption} />;
    case "latency-explorer":
      return <LatencyExplorer caption={caption ?? scene.caption} />;
    case "fanout-timeline":
      return <FanoutTimeline caption={caption ?? scene.caption} />;
    case "hash-spread":
      return <HashSpread caption={caption ?? scene.caption} />;
    case "cache-tiers":
      return <CacheTiers caption={caption ?? scene.caption} />;
    case "nines-ledger":
      return <NinesLedger caption={caption ?? scene.caption} />;
    case "replication-cards":
      return <ReplicationCards caption={caption ?? scene.caption} />;
    case "consensus-majority":
      return <ConsensusMajority caption={caption ?? scene.caption} />;
    default:
      return null;
  }
}
