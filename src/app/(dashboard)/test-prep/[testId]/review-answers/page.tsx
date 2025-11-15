import { Suspense } from "react";
import { getReviewData } from "@/lib/actions/test-prep";
import AnswerReviewInterface from "@/components/test-prep/AnswerReviewInterface";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { ErrorBoundary } from "@/components/ui/error-boundary";

function ReviewLoadingSkeleton() {
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Header skeleton */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-2 w-48" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preferences skeleton */}
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>

      {/* Question skeleton */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-24 w-full" />
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

async function ReviewContent({ testId }: { testId: string }) {
  try {
    const reviewData = await getReviewData(testId);

    return (
      <ErrorBoundary resetKeys={[testId]}>
        <AnswerReviewInterface testId={testId} initialReviewData={reviewData} />
      </ErrorBoundary>
    );
  } catch (error: any) {
    // Re-throw redirect errors to let Next.js handle them
    if (isRedirectError(error)) {
      throw error;
    }

    return (
      <div className="max-w-3xl mx-auto">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center space-y-2">
              <div className="text-lg font-semibold text-destructive">
                Error Loading Review
              </div>
              <div className="text-sm text-muted-foreground">
                {error?.message || "Failed to load review data"}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
}

export default async function AnswerReviewPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;

  return (
    <Suspense fallback={<ReviewLoadingSkeleton />}>
      <ReviewContent testId={testId} />
    </Suspense>
  );
}
