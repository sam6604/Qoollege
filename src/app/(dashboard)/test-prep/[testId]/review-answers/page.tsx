import AnswerReviewInterface from "@/components/test-prep/AnswerReviewInterface";

export default function AnswerReviewPage({
  params,
}: {
  params: { testId: string };
}) {
  return <AnswerReviewInterface testId={params.testId} />;
}
