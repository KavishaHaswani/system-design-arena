import { notFound } from "next/navigation";
import { ReviewRoom } from "@/components/lesson/review-room";
import { TOPICS } from "@/lib/curriculum/topics";

export function generateStaticParams() {
  return TOPICS.map((topic) => ({ topicId: topic.id }));
}

export default async function ReviewPage({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  if (!TOPICS.some((t) => t.id === topicId)) notFound();
  return <ReviewRoom topicId={topicId} />;
}
