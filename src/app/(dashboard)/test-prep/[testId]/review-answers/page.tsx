import AnswerReviewInterface from "@/components/test-prep/AnswerReviewInterface";

export default async function AnswerReviewPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  return <AnswerReviewInterface testId={testId} />;
}
