import ResultsContainer from "@/components/test-prep/ResultsContainer";

export default function ResultsPage({
  params,
}: {
  params: { testId: string };
}) {
  return <ResultsContainer testId={params.testId} />;
}
