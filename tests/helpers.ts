import { gradeFleet, type TrafficConfig } from "@/lib/sim/traffic";

/** Build a fleet of N × 400 req/s servers behind a balancer and grade it. */
export function gradeTrafficGuard(servers: number): ReturnType<typeof gradeFleet> {
  const config: TrafficConfig = {
    durationSec: 30,
    arrivals: { kind: "constant", rps: 900 },
    servers: Array.from({ length: servers }, (_, i) => ({ id: `s${i + 1}`, capacityRps: 400 })),
    loadBalancer: true,
    queueSeconds: 0,
    failures: [],
  };
  return gradeFleet(config);
}
