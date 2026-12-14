import { notFound } from "next/navigation";
import { AssessmentRunner } from "@/components/arena/assessment-runner";
import { ASSESSMENTS } from "@/lib/curriculum/assessments";

export function generateStaticParams() {
  return ASSESSMENTS.map((a) => ({ assessmentId: a.id }));
}

export default async function ArenaPage({ params }: { params: Promise<{ assessmentId: string }> }) {
  const { assessmentId } = await params;
  if (!ASSESSMENTS.some((a) => a.id === assessmentId)) notFound();
  return <AssessmentRunner assessmentId={assessmentId} />;
}
