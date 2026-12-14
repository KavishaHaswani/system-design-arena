import { notFound } from "next/navigation";
import { LearningRoom } from "@/components/lesson/learning-room";
import { TOPICS } from "@/lib/curriculum/topics";

export function generateStaticParams() {
  return TOPICS.map((topic) => ({ topicId: topic.id }));
}

export default async function LearnPage({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  if (!TOPICS.some((t) => t.id === topicId)) notFound();
  return <LearningRoom topicId={topicId} />;
}
