"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { topicById } from "@/lib/curriculum/topics";
import { contentFor } from "@/lib/content";
import { scheduleReview } from "@/lib/gamification/mastery";
import { useProgressStore } from "@/lib/state/store";
import { QuestionSet } from "@/components/lesson/question-set";
import { Empty, Pill } from "@/components/ui/primitives";
import { SimFrame } from "@/components/sim/sim-frame";

export function ReviewRoom({ topicId }: { topicId: string }) {
  const topic = topicById(topicId);
  const content = contentFor(topicId);
  const store = useProgressStore();
  const progress = store.topics[topicId];
  const mastered = progress?.masteredAt != null;
  const dueAt = progress?.review.dueAt ?? null;
  const now = Date.now();
  const nextInterval = progress ? scheduleReview(progress.review, 5, now).intervalDays : 1;

  if (!mastered) {
    return (
      <div className="stack">
        <Link href={`/learn/${topicId}`} className="text-link">
          <ArrowLeft size={14} /> Back to the lesson
        </Link>
        <Empty>
          <strong>{topic.title} is not mastered yet</strong>
          <p>
            Revision questions are drawn from scenarios that assume you have passed the first pass. Master the topic first —
            checks and, where present, the simulator objective.
          </p>
          <Link href={`/learn/${topicId}`} className="button">
            Open the learning room <ArrowRight size={15} />
          </Link>
        </Empty>
      </div>
    );
  }

  return (
    <div className="stack">
      <Link href="/" className="text-link">
        <ArrowLeft size={14} /> Control deck
      </Link>
      <header className="page-head">
        <span className="eyebrow">SPACED REVISION</span>
        <h1>{topic.title}</h1>
        <p>
          These are different questions from the first pass: applied scenarios rather than the lesson&apos;s checks. Your answer
          updates an SM-2 style schedule — a strong pass pushes the next review out to roughly {nextInterval} day
          {nextInterval === 1 ? "" : "s"}.
        </p>
        <div className="row" style={{ gap: 6 }}>
          <Pill tone="mint">Mastered</Pill>
          <Pill>{progress?.review.reviewPasses ?? 0} reviews</Pill>
          <Pill>{dueAt ? `due ${new Date(dueAt).toLocaleDateString()}` : "not scheduled"}</Pill>
        </div>
      </header>

      {content.review.length === 0 ? (
        <Empty>
          <strong>No review questions for this topic</strong>
          <p>This topic&apos;s review set is empty, which is a content bug. Report it rather than skipping silently.</p>
        </Empty>
      ) : (
        <QuestionSet
          title="Revision set"
          intro="Answer from reasoning, not memory. A weaker answer shortens the interval instead of failing you."
          questions={content.review}
          submitLabel="Grade revision"
          onSubmit={(answers) =>
            store.reviewTopic(topicId, answers, progress?.simulationPassed ?? true)
          }
        />
      )}

      {topic.simulation && (
        <SimFrame slug={topic.simulation} onGraded={(passed) => store.recordSimRun(topicId, passed)} />
      )}

      <Link href={`/learn/${topicId}`} className="text-link">
        Re-read the lesson <ArrowRight size={14} />
      </Link>
    </div>
  );
}
