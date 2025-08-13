import ResultsContainer from "@/components/test-prep/ResultsContainer";

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  return <ResultsContainer testId={testId} />;
}
