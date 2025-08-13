"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getTestSession, submitTest } from "@/components/test-prep/api";
import { use } from "react";

export default function ReviewPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = use(params);
  const router = useRouter();
  const { data: session } = useQuery({
    queryKey: ["test-session", testId],
    queryFn: () => getTestSession(testId),
  });

  const unanswered =
    (session?.test_info.total_questions ?? 0) -
    (session?.test_info.answered_questions ?? 0);

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="text-lg font-semibold">Review before submitting</div>
          <div className="text-sm text-muted-foreground">
            Unanswered questions: {unanswered}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => router.push(`/test-prep/${testId}/test`)}
            >
              Return to Test
            </Button>
            <Button
              onClick={async () => {
                await submitTest(testId);
                router.push(`/test-prep/${testId}/results`);
              }}
            >
              Submit Test
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
