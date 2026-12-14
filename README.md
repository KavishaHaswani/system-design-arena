# System Design Arena

A gamified, interactive curriculum for system design: five worlds, 33 assessed topics, eight
deterministic simulators, three mandatory syllabus checkpoints and one boss per world.

It is not a landing page. Every topic is a learning room with five stages — **Learn → Explore →
Solve → Build → Defend** — and progression is gated on *demonstrated mastery*, never on clicks.

```
33 topics  ·  37 cited readings  ·  389 content blocks  ·  ~15,000 words of lesson prose
127 graded questions (20 of them numeric)  ·  8 simulators  ·  8 assessments  ·  12 achievements
134 unit/component tests passing
```

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm run build      # production build (82 static pages)
npm run typecheck  # tsc --noEmit, strict
npm test           # vitest: 134 tests
npm run e2e        # playwright (requires `npx playwright install chromium` first)
```

Progress is stored locally in `localStorage` under `sda-progress-v2`. No account is needed to use
the whole curriculum.

---

## The curriculum

The five phases follow the supplied syllabus in order; no topic was dropped and no phase was
reordered.

| # | World | Topics | Syllabus sources | Boss |
|---|-------|--------|------------------|------|
| 1 | **Foundations of Scalability & System Trade-offs** | 10 | DDIA 1, 2, 4 · SD Primer · SDI 1, 2 | Zero to Millions of Users |
| 2 | **Storage Engines & Distributed Storage** | 5 | DDIA 3 · GFS 2003 · Bigtable 2006 · Dynamo 2007 · Spanner 2012 | Design a Planet-Scale Datastore |
| 3 | **Replication, Partitioning & Consensus** | 7 | DDIA 5–9 · Lamport 1978 · Raft 2014 · Chubby 2006 | Survive the Partition |
| 4 | **Batch, Streams & Tail Latency** | 7 | DDIA 10–12 · MapReduce · Kafka · The Log · Facebook Realtime · Tail at Scale | Tame the Firehose |
| 5 | **Interview Framework & Case Studies** | 4 | SDI 3, 4, 5, 6, 14 · Count YouTube Views · microservices.io · Uber / Netflix / AWS | The Full Interview |

Both syllabus comparison tables are rendered as data:

* **Operational Challenge | Root Cause | Mitigation | Trade-off** — the Phase 1 `three-pillars` lesson.
* **System | Data Model | Storage Basis | Consistency | Key Innovation** — the Phase 1 `data-models` lesson (GFS, Bigtable, Dynamo, Spanner side by side).
* **Boundary | Latency Target | Fault Handling | Dominant Workload** — the Phase 4 `tail-latency` lesson.

### The three mandatory checkpoints

Preserved in substance, each backed by the simulator that exercises it and a written analysis that
must answer every required point:

1. **Consistent Hashing Implementation Mechanics** (`/arena/milestone-1-consistent-hashing`) — mod N
   versus a ring with virtual nodes, the percentage of keys moved from N to N+1, and why vnodes
   cannot fix a semantically hot key. Graded by the hashing simulator.
2. **Replicated Consensus & Leader Failover** (`/arena/milestone-2-raft-failover`) — distinguishing a
   3 | 2 split (the leader keeps quorum) from a true 2 | 3 split, election in a higher term, and the
   fate of an uncommitted suffix at the heal. Graded by the Raft simulator.
3. **End-to-End Real-Time Aggregation Pipeline** (`/arena/milestone-3-realtime-pipeline`) — 50,000 ad
   clicks/s, sub-second dashboards, zero loss; idempotent processing, WAL and atomic checkpointing
   for effectively-once; and the exact failure envelope in which "zero loss" holds. Graded by the
   streams simulator.

---

## How mastery works

A topic is **mastered** only when both conditions hold:

1. every knowledge check in its lesson has been answered **correctly** (retries are unlimited and
   unpenalised), and
2. if the topic has a simulator, that simulator's graded objective has been **met**.

Attempting is recorded but unlocks nothing. XP for a topic is awarded **once**, on the transition
into mastery (`lib/state/store.ts`, and a matching database trigger). Re-reading, re-passing, or
re-visiting awards nothing. Spaced revision awards a small, capped amount — never a second mastery
award.

A dependent topic becomes available only when **all** of its prerequisites are mastered. The gate is
enforced in the UI (`components/lesson/learning-room.tsx` renders a locked view instead of the room)
and in the curriculum graph (`lib/gamification/mastery.ts`). No lesson content is rendered behind the
gate, so the block is not merely cosmetic.

### Spaced revision

Mastered topics enter an SM-2-style schedule: 1 day → 3 days → `interval × ease`, with ease adjusted
by the grade and a lapse resetting to 1 day. Revision questions are a different, applied set from the
first-pass checks. See `scheduleReview` and `revisionQueue` in `lib/gamification/mastery.ts`.

### Assessments

Each assessment combines two machine-checkable inputs (`lib/gamification/assessment.ts`):

* the **graded simulator objective** — the engine re-derives its own scenario, so a favourable slider
  position cannot produce a pass;
* a **written response per required analysis point**, which must be substantive and, where the point
  asks for arithmetic, contain a computed figure.

This is a *structural* check — completeness, length and quantitative evidence — not semantic
grading. The UI says so, and shows the reviewer rubric alongside so a human can grade properly. It is
deliberately not presented as an LLM judgement.

---

## The eight simulators

All live in `lib/sim/`, are framework-free, seeded and deterministic, and follow the same shape:
`validate(config) → string | null`, `simulate(config) → report`, `grade(input) → { ok, checks, message }`.
The React labs in `components/sim/` are thin presentational wrappers.

| Slug | Model | Graded objective |
|------|-------|------------------|
| `traffic` | 1-second fleet simulation, round-robin balancing, permanent failures | 900 req/s with zero drops while any single node is offline, ≤ 4 nodes at ≤ 400 req/s |
| `cache` | LRU/LFU/FIFO with write-around / write-through / write-behind, crash injection | no stale read, ≤ 2 store reads, no acknowledged write lost on crash |
| `hashing` | FNV-1a ring with virtual nodes versus `hash mod N` | < 20 % movement on join, all moved keys land on the new node, imbalance < 1.6 |
| `storage` | Page-granular B-tree versus LSM with flushes and compaction | low B-tree fill factor, LSM write amplification below the B-tree's, compaction observed |
| `replication` | Leader + N followers, sync/async ack, read-from-leader/any, leader kill, promotion | a fresh probe read *and* no acknowledged write lost on failover |
| `raft` | Mini-Raft: randomised timeouts, terms, partition, heal | majority elects, minority never commits, one leader after heal, commits survive |
| `streams` | Partitioned log, consumer group, crash, at-least-once / effectively-once | ≥ 50,000 events/s headroom, zero silent loss, duplicates declared or suppressed |
| `latency` | Fan-out with utilisation-dependent tails, hedging | p99 < 250 ms at 4-way fan-out, parallel execution, hedge load acknowledged |

Every lab states its assumptions in the UI (tick size, what a crash destroys, what the model does
*not* include). The `streams` model reproduces the classic silent-loss ordering: commit the offset
before the sink write and a crash loses events with no error.

---

## Architecture

```
app/                       routes (all statically rendered)
  page.tsx                 control deck
  worlds/                  world map · prerequisite chains · bosses
  learn/[topicId]/         the five-stage learning room (33 pages)
  review/[topicId]/        spaced revision (33 pages)
  lab/                     simulator index
  arena/                   assessment index + runner (8 pages)
  profile/                 skill tree, achievements, schedule, export
  loading · error · not-found
components/
  lesson/                  block renderer, question set, learning room, review room
  sim/                     eight labs, charts, controls, shared frame
  arena/ · profile · world-map · dashboard
lib/
  curriculum/              phases, readings, topics, assessments, achievements (typed data)
  content/                 the lesson prose and questions, per phase
  sim/                     eight deterministic engines
  gamification/            xp, mastery + SM-2, answer grading, assessment grading
  state/                   zustand store with persist + zod validation
  supabase/                client + sync (config-gated)
supabase/migrations/0001_init.sql
tests/                     134 tests across engines, curriculum, progression, schema, UI
e2e/                       playwright critical-path specs
```

### Content as data

Curriculum is typed data, not JSX. `lib/curriculum/types.ts` defines the `Block` union — `prose`,
`heading`, `list`, `formula`, `callout`, `table`, `flow`, `code`, `compare`, `tryIt` — and
`components/lesson/blocks.tsx` is the only renderer. Adding a lesson means adding data; the room, the
review flow, the world map and the tests all pick it up.

`tests/curriculum.test.ts` enforces the invariants that matter: every topic has content, every cited
reading id resolves, the prerequisite graph is acyclic (`topologicalOrder`) and never points backwards
across phases, question ids are globally unique, every `tryIt` slug is a real simulator, every
assessment requirement exists, and both syllabus comparison tables are actually present.

### State

`zustand` + `persist`, validated by `zod` on rehydration. A corrupted or hand-edited document is
detected, replaced with an empty state and reported in the UI rather than crashing the app. Study
time only accrues while the tab is visible, focused, and the user has interacted within two minutes.

### Backend (Supabase / Postgres)

`supabase/migrations/0001_init.sql` defines the full schema:

* **Reference data** — `phases`, `readings`, `topics`, `topic_prereqs`, `topic_readings`,
  `assessments`, `assessment_requirements`, `questions`, `achievements`. Readable by `anon` and
  `authenticated`; writable only by the service role.
* **Progress** — `profiles`, `topic_progress`, `check_attempts`, `simulation_runs`,
  `assessment_results`, `user_achievements`, `activity_days`. Every table has RLS with
  `user_id = auth.uid()` on both `using` and `with check`.
* **Answer keys** — `question_keys` has RLS enabled and **no policy**, so clients cannot read answers
  at all.
* Foreign keys with explicit `on delete` behaviour, check constraints on every numeric range,
  `mastery_requires_checks`, a unique index guaranteeing exactly one topic per checkpoint, a partial
  index for the revision queue, an `award_topic_xp` trigger that fires only on the mastery
  transition, and a profile-creation trigger on signup.

**What is not wired up, honestly:** there is no authentication UI in this build, and the app does not
upload anything by default. `lib/supabase/sync.ts` contains a real `pushProgress` implementation that
writes the local document through RLS, but it is gated behind configuration. Without
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`), the profile page
reports *"Cloud sync is not configured"* with the exact steps required — it never shows a fake
"Synced" state. To enable it: apply the migration, set the two variables, and add a sign-in screen
(the schema and triggers already assume `auth.users`).

---

## Design direction

Dark-first, deep navy/charcoal (`#070b12` base), restrained accents (mint `#4fe0c0`, amber for
warnings, rose for failure), monospaced labels for anything numeric, and subtle gradients rather than
glassmorphism. One token layer in `app/globals.css` drives every surface; components use those
classes rather than ad-hoc styles. Motion is limited to state changes (progress bars, the award
toast), and `prefers-reduced-motion` disables it.

Accessibility: semantic landmarks, a skip link, `aria-current` on navigation, labelled range inputs,
`fieldset`/`legend` around every question, `aria-live` on verdicts and the award toast, and visible
focus rings.

---

## Tests

```
tests/sim.test.ts           53  engine physics, determinism, and calibration
tests/simulators.test.tsx   15  all eight labs mount; learning-room stages
tests/curriculum.test.ts    25  content integrity, syllabus coverage, checkpoints
tests/progression.test.ts   26  gating, XP-once, assessment grading, SM-2, levelling, schema
tests/flows.test.tsx         7  critical learner flows through the real components
tests/supabase.test.ts       8  schema structure, RLS coverage, answer-key isolation
                           ---
                           134  all passing
```

The engine suite encodes the physics rather than the implementation: `gradeFleet` at the initial
traffic level *must* fail, sync acknowledgement with reads pinned to the leader *must* pass, and
commit-before-sink *must* lose events.

`e2e/campaign.spec.ts` covers the browser-level critical path (locking, grading, persistence,
assessment briefs). It requires a Playwright browser download, which fails in network-restricted
environments; the component tests cover the same logic in that case.

---

## Known limitations

* **No auth UI.** The schema supports it; the interface does not ship a sign-in flow.
* **Possessives are ungraded.** Written defenses and assessment analysis are checked structurally.
  A human rubric is shown for real grading.
* **Simulators are teaching models**, not benchmarks: discrete ticks, simplified failures, and
  assumptions stated in each lab. They are accurate about the *mechanisms* they demonstrate.
* **`tryIt` blocks** attach a simulator to the lesson that owns it; the world map and lab index link
  to all eight, but a topic does not embed a simulator it does not own.
* **Leaderboards and multiplayer** are absent by design — the gamification is personal mastery, not
  competition.

---

## Attribution

All reading objectives paraphrase the supplied syllabus and the works it cites (Kleppmann's *Designing
Data-Intensive Applications*, the System Design Primer, system-design-interview material, and the
original papers: GFS, Bigtable, Dynamo, Spanner, Lamport 1978, Raft, Chubby, MapReduce, Kafka, *The
Log*, Facebook's real-time analytics papers, and *The Tail at Scale*). Numbers used in lessons are
derived from the models in `lib/sim/` and stated with their assumptions — no research finding is
invented.
