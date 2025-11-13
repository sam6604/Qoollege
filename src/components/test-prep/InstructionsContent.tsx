interface InstructionsContentProps {
  testMode: "timed" | "practice";
}

export default function InstructionsContent({ testMode }: InstructionsContentProps) {
  if (testMode === "practice") {
    return (
      <div className="">
        <h2 className="text-lg font-semibold">Before you begin</h2>
        <ul className="list-disc pl-6 text-sm text-muted-foreground space-y-1">
          <li>This practice session is untimed. Learn at your own pace.</li>
          <li>Do not refresh the page; your progress is auto-saved.</li>
          <li>You can reveal hints, explanations, and answers anytime.</li>
          <li>Revealing explanation or answer will mark the question as skipped.</li>
          <li>Questions are served one at a time sequentially.</li>
        </ul>
      </div>
    );
  }

  return (
    <div className="">
      <h2 className="text-lg font-semibold">Before you begin</h2>
      <ul className="list-disc pl-6 text-sm text-muted-foreground space-y-1">
        <li>This test is timed. Keep an eye on the countdown.</li>
        <li>Do not refresh the page; your progress is auto-saved.</li>
        <li>You can flag questions to review later.</li>
        <li>Use the grid to navigate across questions.</li>
      </ul>
    </div>
  );
}
