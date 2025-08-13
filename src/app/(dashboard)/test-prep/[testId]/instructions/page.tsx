import InstructionsContent from "@/components/test-prep/InstructionsContent";
import BeginTestButton from "@/components/test-prep/BeginTestButton";

export default function InstructionsPage({
  params,
}: {
  params: { testId: string };
}) {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <InstructionsContent />
      <BeginTestButton testId={params.testId} />
    </div>
  );
}
