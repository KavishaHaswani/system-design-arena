import type { Quest } from "./types";

/**
 * Reliability, Scalability & Maintainability — the flagship quest.
 *
 * Every chapter introduces one idea through a scenario the learner can react
 * to, explains it in plain language, lets them manipulate it, then asks them
 * to apply it. The deeper technical material is attached to each idea as an
 * expandable "Go deeper" step instead of being front-loaded.
 */
export const THREE_PILLARS_QUEST: Quest = {
  topicId: "three-pillars",
  origin: "authored",
  outcomes: [
    "Tell the difference between a fault and a failure — and why the gap between them is the whole job.",
    "Name the load parameter that request rate alone would hide.",
    "Explain why a bug deployed to every replica defeats replication.",
    "Point at the concrete design decision behind each of operability, simplicity and evolvability.",
  ],
  chapters: [
    {
      id: "scenario",
      kicker: "CHAPTER 1 · The outage",
      title: "Something just broke",
      goal: "React to a real failure before you have the vocabulary for it.",
      steps: [
        {
          id: "tp-story-1",
          kind: "story",
          kicker: "MONDAY, 14:02",
          text: "Your online shop is serving 10,000 customers. A laptop in the warehouse drops off the network, a retry storm starts, and then the database server crashes. The orders page stops loading. Support tickets start arriving before anyone has opened the incident channel.",
        },
        {
          id: "tp-story-2",
          kind: "story",
          text: "Before you know what to call any of this, answer one question honestly: whose problem is this — the database's, or the shop's?",
        },
        {
          id: "tp-predict-1",
          kind: "question",
          role: "predict",
          question: {
            id: "q-tp-predict-1",
            kind: "mcq",
            prompt: "The database server crashed and the shop can no longer take orders. Which statement is the most useful description of what happened?",
            options: [
              "The shop failed, because customers can no longer order.",
              "The database failed, so the shop must have failed too.",
              "The entire architecture is wrong.",
              "This is a performance problem that needs a faster database.",
            ],
            answer: "The shop failed, because customers can no longer order.",
            hint: "Look at it from the customer's side of the screen. What do they experience?",
            explanation:
              "One component (the database) stopped. The service the customer depends on (ordering) went down with it. The useful question is not 'which box broke?' but 'why was there nothing behind that box?' Keep both terms separate and the next two chapters will make sense.",
          },
        },
        {
          id: "tp-scene-shop",
          kind: "scene",
          scene: { kind: "shop-architecture" },
          caption:
            "Three components, three very different failure stories. Click each one, then press “Crash the database” and watch what the customer sees.",
        },
      ],
    },
    {
      id: "fault-vs-failure",
      kicker: "CHAPTER 2 · Two words",
      title: "A fault is not a failure",
      goal: "Define fault, failure and fault tolerance, and see one example of each outcome.",
      steps: [
        {
          id: "tp-concept-fault",
          kind: "concept",
          term: "Fault",
          plain: "One component of a system stops behaving as it should. A disk dies, a packet is dropped, a process throws an error, a server's power supply fails.",
          deep: "A fault is local and specific: it has a location (this disk, this node), a time, and a deviation from the specification. At scale, hardware faults are not exceptions — they are routine. A fleet of 10,000 machines loses disks daily, so a system that only works when nothing faults is a system that never works.",
        },
        {
          id: "tp-concept-failure",
          kind: "concept",
          term: "Failure",
          plain: "The system as a whole stops providing the service its users need. From the customer's side, the shop is down.",
          deep: "Failure is a property of the whole system, not of a component. A system can have many faults at once and no failure — as long as the user-facing contract still holds. That is the entire point of redundancy.",
        },
        {
          id: "tp-concept-tolerance",
          kind: "concept",
          term: "Fault tolerance",
          plain: "Designing the system so that a fault does not become a failure. The gap between “a component broke” and “the customer noticed” is exactly the amount of fault tolerance you built.",
        },
        {
          id: "tp-insight-gap",
          kind: "insight",
          tone: "insight",
          title: "The gap is the product",
          text: "A lone database crashing is a failure. One of three replicas crashing is a non-event the customer never sees. Same fault, different system, different outcome.",
        },
        {
          id: "tp-scene-fault",
          kind: "scene",
          scene: { kind: "fault-lab" },
          caption:
            "Switch between the single-database version and the primary-plus-replica version, then crash the database in each. Watch the customer's experience, not the boxes.",
        },
        {
          id: "tp-check-1",
          kind: "question",
          role: "check",
          question: {
            id: "q-tp-check-1",
            kind: "mcq",
            prompt: "One replica of a three-replica database crashes. Users still receive correct responses. What happened?",
            options: ["A service failure", "A component fault", "A correlated software fault", "A scalability regression"],
            answer: "A component fault",
            hint: "Judge by the externally visible service, not by the health of one component.",
            explanation:
              "A fault is a single component deviating from spec. The system still delivers its contract, so no failure occurred. The next chapter is the case where replication can't save you.",
          },
        },
      ],
    },
    {
      id: "fault-families",
      kicker: "CHAPTER 3 · Where faults come from",
      title: "Three families of fault — and only one is random",
      goal: "Classify faults by cause and name the mitigation for each.",
      steps: [
        {
          id: "tp-story-families",
          kind: "story",
          text: "You might assume faults are rare accidents. In a real fleet they arrive in three very different shapes — and the mitigation that works for one does nothing for the next.",
        },
        {
          id: "tp-list-families",
          kind: "list",
          items: [
            "Hardware faults are random and independent. RAID, dual power supplies and replicas handle them well — at scale they are routine, not exceptional.",
            "Software faults are systematic and correlated. A runaway process, an exhausted shared resource, a bad deploy. Replication does not help when every replica runs the same bug.",
            "Human error is a leading cause of outages — not because people are careless, but because the systems let one mistake reach production.",
          ],
        },
        {
          id: "tp-insight-correlated",
          kind: "insight",
          tone: "warning",
          title: "The failure that replication cannot fix",
          text: "If every replica runs the same buggy release, they fail at the same moment. That is one fault wearing five copies of itself. Staged rollouts, canaries, fast rollback and process isolation are what actually cover it.",
        },
        {
          id: "tp-scene-fault-families-1",
          kind: "scene",
          scene: { kind: "shop-architecture" },
          caption:
            "Look again at the architecture. Nothing in it stops a bug in the app server from being deployed to all three copies at once. Replication protects independent faults; the shop's biggest risk is a correlated one.",
        },
        {
          id: "tp-check-2",
          kind: "question",
          role: "check",
          question: {
            id: "q-tp-check-2",
            kind: "mcq",
            prompt: "Which failure is replication LEAST able to protect against?",
            options: [
              "A single disk controller failing",
              "A rack losing power",
              "A bug in the request handler deployed to every replica",
              "A network cable being unplugged",
            ],
            answer: "A bug in the request handler deployed to every replica",
            hint: "Ask what all the replicas have in common.",
            explanation:
              "Replication protects against independent component failure. A shared code defect is correlated: every replica fails the same way at the same time. That requires staged rollouts, canaries and fast rollback.",
          },
        },
      ],
    },
    {
      id: "scalability",
      kicker: "CHAPTER 4 · Scalability",
      title: "“It scales” is not a sentence",
      goal: "Name the load parameter that predicts where a system breaks.",
      steps: [
        {
          id: "tp-story-scale",
          kind: "story",
          kicker: "THE GROWTH PROBLEM",
          text: "The shop is doing well: a million users, then ten million. Before you reach for a bigger server, someone asks the question that decides everything: “what exactly is growing — and how fast?”",
        },
        {
          id: "tp-concept-parameter",
          kind: "concept",
          term: "Load parameter",
          plain: "The one thing you describe demand with — requests per second, followers per user, bytes per upload, read/write ratio. Scalability means: if this parameter grows, what are my options?",
          deep: "You can't say a system is scalable without saying which parameter is growing. Different parameters grow at different rates and stress different parts of the design. The parameter matters more than the number: a service that handles a million evenly spread users can collapse on one user with ten million followers, because that one event creates a fan-out spike that the average hides completely.",
        },
        {
          id: "tp-insight-perf-vs-scale",
          kind: "insight",
          tone: "gotcha",
          title: "Performance problem or scalability problem?",
          text: "A performance problem is slow for one user with no load. A scalability problem is fast for one user and degrades as concurrency rises. The fixes are unrelated, and applying one to the other wastes quarters.",
        },
        {
          id: "tp-scene-load",
          kind: "scene",
          scene: { kind: "load-parameter" },
          caption:
            "Same million users, three different things growing. Switch between them and watch the bottleneck change.",
        },
        {
          id: "tp-check-3",
          kind: "question",
          role: "check",
          question: {
            id: "q-tp-check-3",
            kind: "mcq",
            prompt: "A service is 40 ms for one user with zero concurrency, and 900 ms at 500 concurrent users. Which problem is it?",
            options: ["A performance problem", "A scalability problem", "A reliability problem", "A maintainability problem"],
            answer: "A scalability problem",
            hint: "Compare the single-user latency with the latency under load.",
            explanation:
              "It is fast for one user and degrades with load — the definition above. A performance problem would already be slow with no load at all.",
          },
        },
      ],
    },
    {
      id: "maintainability",
      kicker: "CHAPTER 5 · Maintainability",
      title: "Where the cost actually lives",
      goal: "Give one concrete design mechanism for operability, simplicity and evolvability.",
      steps: [
        {
          id: "tp-story-maint",
          kind: "story",
          text: "The shop now runs on twelve services. It is reliable and it scales. Then a new engineer joins, and the real question appears: can this team still change it without breaking it?",
        },
        {
          id: "tp-concept-maint",
          kind: "concept",
          term: "Maintainability",
          plain: "Most of a system's cost is paid after it launches. Maintainability has three parts: operability (can the system explain itself at runtime?), simplicity (have you removed avoidable complexity?), and evolvability (can you change it easily?).",
          deep: "Operability is about the system's behaviour on a bad day: good metrics, predictable runtime behaviour, sensible defaults, and automation so nobody is manually restarting things at 3 a.m. Simplicity means removing accidental complexity — the kind that comes from your implementation rather than the problem itself. The primary tool for that is a good abstraction, which is exactly what SQL is for disks and a load balancer is for a fleet. Evolvability follows from the other two: an operable, simple system is easier to change.",
        },
        {
          id: "tp-insight-accidental",
          kind: "insight",
          tone: "insight",
          title: "Every tier should earn a sentence",
          text: "In a design review: “this tier exists to solve a measured bottleneck, and here is the failure mode it adds.” If nobody can finish that sentence, the tier is accidental complexity.",
        },
        {
          id: "tp-compare",
          kind: "compare",
          leftTitle: "Accidental complexity",
          rightTitle: "Essential complexity",
          rows: [
            ["A hand-rolled retry loop with three ad-hoc backoff policies", "Retries are genuinely needed because the network is unreliable", "Replace with one shared, tested policy"],
            ["A custom binary protocol invented for a service with one caller", "Serialization is genuinely needed", "Use the boring format until it measurably fails"],
            ["A cache added before measuring the read path", "Read load is genuinely the bottleneck", "Measure first; a cache fixes a measured problem"],
          ],
        },
        {
          id: "tp-check-4",
          kind: "question",
          role: "check",
          question: {
            id: "q-tp-check-4",
            kind: "mcq",
            prompt: "Which change is about operability rather than scalability?",
            options: [
              "Adding read replicas to the database",
              "Sharding the orders table across four nodes",
              "Adding structured metrics and a fast rollback for each deploy",
              "Moving sessions out of the app server's memory",
            ],
            answer: "Adding structured metrics and a fast rollback for each deploy",
            hint: "Operability is about how the system behaves on a bad day, and how safely you can change it.",
            explanation:
              "Metrics and fast rollback make the system explain itself and make change reversible — that is operability. The other three are scalability moves: adding capacity or spreading load.",
          },
        },
      ],
    },
    {
      id: "mastery",
      kicker: "FINAL CHAPTER · Prove it",
      title: "Mastery check",
      goal: "Apply all three pillars to scenarios you have not seen before.",
      mastery: true,
      steps: [
        {
          id: "tp-story-mastery",
          kind: "story",
          kicker: "NO HINTS",
          text: "Three pillars, one system. So far every idea arrived with a diagram and a slider. Now you get scenarios you have not seen — an inventory service, a payments retry loop, a team shipping every hour — and you have to say what will break and why.",
        },
        {
          id: "tp-story-mastery-2",
          kind: "insight",
          tone: "insight",
          title: "What the check is really asking",
          text: "Not 'do you remember the definition of a fault?' but 'can you look at a system you have never seen and predict where the fault will turn into a failure?' Every question has one defensible answer, and the explanation after it is the teaching.",
        },
        {
          id: "tp-story-mastery-3",
          kind: "list",
          items: [
            "A fault is a component deviating from its spec. A failure is the system no longer serving its user. Most reliability work lives in the gap.",
            "Replication covers independent, random faults. It does not cover a bug that ships to every replica at once.",
            "Scalability is a sentence with a parameter in it: load parameter, then the resource that becomes the limit.",
            "Every tier you add should name the measured problem it solves and the failure mode it introduces.",
          ],
        },
      ],
    },
  ],
  recap: [
    "A fault is one component deviating from spec; a failure is the whole system no longer serving its user. Fault tolerance is the gap between them.",
    "Hardware faults are random and replication covers them. Software faults are correlated: a bug on every replica is one fault wearing several hats.",
    "Scalability only means something once you name the load parameter. Request rate alone hides fan-out, skew and payload size.",
    "Maintainability is operability, simplicity and evolvability — and every tier you add should be able to say which measured problem it solves and what failure mode it introduces.",
  ],
};
