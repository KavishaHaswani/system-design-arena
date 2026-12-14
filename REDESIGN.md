# Redesign: from a textbook with XP to an educational game

This document records the diagnosis, the design decisions and what was built. It is the reference
for extending the remaining 32 topics to the standard set by the flagship quest.

---

## 1. Diagnosis: why the old lesson read like documentation

The v1 lesson room rendered a topic as a single article: title, summary, four objectives, then the
whole `LessonDef.blocks` array (prose, headings, tables, callouts) in one column, plus a collapsed
tab strip for Explore / Solve / Build / Defend. Concretely:

| Symptom | Cause in the code |
|---|---|
| Wall of text on open | `LearningRoom` rendered every block at once; `blocks.tsx` had one component per block kind but no pacing or reveal. |
| Advanced terms before prerequisites | A `LessonDef` is a flat array — there is no place to attach a prerequisite to a concept, only an ordering of paragraphs. |
| Learning objectives as a header block | Objectives lived on `Content`, not as outcomes of a sequence the learner works through. |
| Tables/dense prose as the default view | The only renderer was `BlockView`; a comparison table and an interactive simulation both ended up as boxes in one column. |
| Clicking Next earned XP | XP was tied to `submitChecks` mastery only, but the stage tabs let you click through Explore → Defend without any gate between them. |
| World map was a list | `WorldMap` was a filterable list of phase cards and topic links — same visual for all five phases. |

The content itself is good (facts, syllabus tables, 127 graded questions). The problem was **the
presentation model**: one content type (a block array), one renderer (an article), one layout (cards).

## 2. Design decisions

### 2.1 A separate quest content model (`lib/quest/types.ts`)

Lessons stay canonical (the syllabus tests depend on `LessonDef.blocks`). A *quest* is a second,
presentation-independent content model:

```
Quest  → outcomes[] · chapters[] · recap[] · origin ("authored" | "derived")
Chapter → kicker · title · goal · steps[] · mastery?
Step    → one of: story · concept (+expandable deep) · insight · formula · list · flow · compare
                · table · code · question(role: predict|check) · scene(kind) · lab(slug, graded)
                · deep(title, paragraphs[])
```

* **Chapter** is the unit of progression: each has a goal and one gating check.
* **Step** is the unit of presentation: each step *kind* is rendered by its own component, so a
  definition does not look like a simulation does not look like a timeline does not look like a
  question.
* `role: "predict"` asks the learner to commit to an answer **before** the explanation; it is a
  provocation, not a gate. `role: "check"` is a gate: the next step will not reveal until it is
  answered correctly.
* `lab` steps point at an existing simulator (`lib/sim/*`) and are `graded` only when the topic's
  mastery condition names that simulator.

### 2.2 Two sources, one shape

* `lib/quest/three-pillars.ts` — hand-authored flagship quest (the six-chapter arc in the brief).
* `lib/quest/auto.ts` — `deriveQuest(content)` turns any legacy `LessonDef` into a quest: splits
  at `heading` blocks, maps each block kind to a step, attaches a graded lab for the topic's
  simulator, appends a mastery chapter made of the topic's canonical `checks`.
* `lib/quest/index.ts` — `questFor(topicId)` returns the authored quest if there is one, otherwise
  the derived one, **always** with the topic's canonical checks merged into the mastery chapter
  (so a quest pass and the legacy `submitChecks` credential are the same credential).

### 2.3 The renderer (`components/quest/*`)

| File | Role |
|---|---|
| `quest-room.tsx` | The lesson shell: opening card → chapter rail + stage → recap. Progressive reveal: one step at a time, gated on the chapter's check. |
| `step-view.tsx` | One renderer per step kind; `stepIsGating()`, `stepLabel()`. |
| `quiz-room.tsx` | Mastery chapter: one check at a time, explanation after each, retry allowed, mastery claimed via `store.submitChecks`. |
| `scene-architecture.tsx` | 10 interactive scenes: `ShopArchitecture`, `FaultLab`, `LoadParameterScene`, `LatencyExplorer`, `FanoutTimeline`, `HashSpread`, `CacheTiers`, `NinesLedger`, `ReplicationCards`, `ConsensusMajority`. Every control changes computed output; none is decorative. |
| `scene-registry.tsx` | The scene kind → component switch. |

### 2.4 Gamification is tied to learning acts

| Act | XP | Why |
|---|---|---|
| Clicking Continue / reading a step | 0 | Reading a paragraph is not evidence of understanding. |
| Correct prediction | +4 | Committing to a prediction before the explanation is a learning act. |
| Correct check | +8 | Applying the idea. |
| Graded simulator objective met | +20 | It cannot be satisfied by nudging a slider — the engine grades it. |
| Topic mastery | base XP (in `submitChecks`) | All checks right and, where present, the simulator objective met. |

`completeStep` awards XP only the first time (idempotent), chapters are recorded on
`quests[topicId].chapters`, and the recap flag on `quests[topicId].recapSeen`.

### 2.5 World map as a campaign

`components/world-map.tsx` now has two levels:

1. **The campaign strip** — five world cards, each with its own generative backdrop
   (`WorldArt`: stars + a phase-specific motif — terrain, vault rings, archipelago waves, furnace
   bars, high tower), its own palette (phase accent from `lib/curriculum/phases.ts`), progress bar,
   and a boss star once defeated.
2. **The selected world** — a header with a mastery counter, then the mission path: each topic is a
   node on a line (done ✓ / open ● / sealed 🔒), a mission card with prerequisites, simulator and
   XP tags, a plain-language state ("Ready to start", "Sealed — master the prerequisites"), and a
   link to the quest. The world's boss sits at the bottom with its requirement chips and state.

### 2.6 Honesty preserved

* The app is still local-first; progress is in `localStorage` under `sda-progress-v2`.
* Derived quests say so: "This quest was assembled from the written lesson …". Only
  `three-pillars` is hand-scripted today.
* Written defenses are still graded structurally and the UI says so.

## 3. What was built for the flagship quest

`three-pillars` is fully realised — 6 chapters, 26 steps, 5 interactive scenes:

1. **Something just broke** — the shop scenario (10,000 customers, warehouse laptop, retry storm,
   DB crash), a prediction prompt, and the clickable shop architecture diagram (frontend → app
   server → DB, inspectable nodes with responsibilities and failure modes).
2. **A fault is not a failure** — concept steps (fault, failure, fault tolerance) with expandable
   deeper explanation; the Fault Lab: Version A (one DB) vs Version B (two replicas) with a
   triggerable crash and a live verdict.
3. **Three families of fault — and only one is random** — the correlated-fault insight, the shop
   diagram again to spot the shared-release problem, and a check.
4. **"It scales" is not a sentence** — load parameter concept, performance-vs-scalability insight,
   the Load Parameter scene (request rate, fan-out, payload, skew → the resource that becomes the
   limit), and a check.
5. **Where the cost actually lives** — maintainability concepts, the operability / simplicity /
   evolvability comparison, and a check.
6. **Mastery check** — three lead-in steps and the canonical checks asked one at a time with
   explanations; mastery claimed via `submitChecks`.

## 4. Verification

* `npx tsc --noEmit` clean.
* `npx vitest run` — **157 tests passing** (8 files), including new `tests/quest.test.ts`
  (content invariants + store actions), `tests/scenes.test.tsx` (every scene changes output when
  its controls are exercised — no decorative controls) and rewritten flow tests
  (`tests/flows.test.tsx`, `tests/simulators.test.tsx`) that walk the quest UI with RTL +
  user-event.
* Dev server: all routes return 200 (`/`, `/worlds`, `/learn/:id` ×33, `/arena`, `/lab`, `/profile`,
  `/review/:id`).

## 5. Next steps to bring the rest up to standard

1. Author quests for the remaining Phase-1 topics in priority order: `latency-throughput`
   (LatencyExplorer, FanoutTimeline), `caching-strategies` (CacheTiers), `consistent-hashing-design`
   (HashSpread), `consensus-foundations`/`raft` (ConsensusMajority, ReplicationCards),
   `availability-patterns` (NinesLedger).
2. Each authored quest should mirror the `three-pillars` arc: scenario → predict → concept →
   interactive scene → check, with a deeper panel per concept.
3. Derived quests remain the fallback; as authored quests land, `authoredQuestIds()` grows and the
   "assembled from the written lesson" note disappears per topic.
