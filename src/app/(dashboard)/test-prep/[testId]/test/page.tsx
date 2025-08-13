import TestInterface from "@/components/test-prep/TestInterface";

export default function TestPage({ params }: { params: { testId: string } }) {
  return <TestInterface testId={params.testId} />;
}
