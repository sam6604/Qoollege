import TestInterface from "@/components/test-prep/TestInterface";

export default async function TestPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  return <TestInterface testId={testId} />;
}
