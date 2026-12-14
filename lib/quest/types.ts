import type { Question, SimSlug } from "@/lib/curriculum/types";

/**
 * The quest content model.
 *
 * A quest is a topic's lesson re-authored as a guided sequence of *chapters*.
 * Each chapter teaches one idea through small steps — a scenario, an
 * explanation, an interactive picture, a prediction, a check — and only then
 * releases the next chapter.
 *
 * This is deliberately separate from the legacy `LessonDef.blocks`: the blocks
 * remain the canonical written record (and are still tested), while `Quest`
 * is the *experience*. Topics without a hand-authored quest are auto-chaptered
 * from their blocks by `lib/quest/auto.ts`, so nothing loses its content.
 */

/** An interactive scene the learner can manipulate. */
export type SceneSpec =
  | { kind: "shop-architecture"; caption?: string }
  | { kind: "fault-lab"; caption?: string }
  | { kind: "load-parameter"; caption?: string }
  | { kind: "latency-explorer"; caption?: string }
  | { kind: "fanout-timeline"; caption?: string }
  | { kind: "hash-spread"; caption?: string }
  | { kind: "cache-tiers"; caption?: string }
  | { kind: "nines-ledger"; caption?: string }
  | { kind: "replication-cards"; caption?: string }
  | { kind: "consensus-majority"; caption?: string };

export type StepRole = "story" | "explain" | "visual";

interface StepBase {
  /** Stable id within the quest. Used for progress and keys. */
  id: string;
}

export type Step =
  | (StepBase & {
      kind: "story";
      text: string;
      /** Optional speaker/kicker shown above the text. */
      kicker?: string;
    })
  | (StepBase & {
      kind: "concept";
      term: string;
      /** Plain-language definition. Shown first, always. */
      plain: string;
      /** Shown only when the learner expands "Go deeper". */
      deep?: string;
    })
  | (StepBase & {
      kind: "insight";
      tone: "insight" | "warning" | "gotcha";
      title: string;
      text: string;
    })
  | (StepBase & { kind: "formula"; label: string; expression: string; note?: string })
  | (StepBase & { kind: "list"; ordered?: boolean; items: string[] })
  | (StepBase & { kind: "flow"; title: string; steps: string[] })
  | (StepBase & { kind: "compare"; leftTitle: string; rightTitle: string; rows: [string, string, string][] })
  | (StepBase & { kind: "table"; caption?: string; columns: string[]; rows: string[][] })
  | (StepBase & { kind: "code"; language: string; caption?: string; code: string })
  | (StepBase & {
      kind: "question";
      question: Question;
      /** "predict" is asked *before* the explanation and then left visible; "check" gates progress. */
      role: "predict" | "check";
    })
  | (StepBase & { kind: "scene"; scene: SceneSpec; caption?: string })
  | (StepBase & {
      kind: "lab";
      slug: SimSlug;
      instruction: string;
      /** The simulator's graded objective is required to finish the chapter. */
      graded?: boolean;
    })
  | (StepBase & {
      kind: "deep";
      title: string;
      paragraphs: string[];
    });

export interface Chapter {
  id: string;
  /** Short label for the chapter rail, e.g. "Fault ≠ failure". */
  title: string;
  /** One sentence: what the learner should be able to say by the end. */
  goal: string;
  /** "You are here" cue for the chapter card. */
  kicker: string;
  steps: Step[];
  /**
   * True when this chapter is the final mastery gate: it is complete only when
   * the topic's knowledge checks (and simulator objective, if any) pass.
   */
  mastery?: boolean;
}

export interface Quest {
  topicId: string;
  /** How this quest was produced — shown in small print so coverage is honest. */
  origin: "authored" | "derived";
  /**
   * The three or four things this quest will make the learner able to do,
   * phrased as capabilities. Rendered on the quest's opening card, not as a
   * wall of objectives at the top of the page.
   */
  outcomes: string[];
  chapters: Chapter[];
  /** A closing recap, revealed after the mastery chapter. */
  recap: string[];
}
