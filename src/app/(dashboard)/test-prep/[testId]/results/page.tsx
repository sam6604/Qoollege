import ResultsContainer from "@/components/test-prep/ResultsContainer";
import { getTestResults } from "@/lib/actions/test-prep";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error-boundary";
  import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

async function ResultsData({ testId }: { testId: string }) {
  try {
    const resultsData = await getTestResults(testId);
    const headersList = await headers();
    const userData = await getUserServer(headersList);
    const isPaid = userData?.stripeSubscriptionStatus === "active" || false;
    
    return (
      <ErrorBoundary resetKeys={[testId]}>
        <ResultsContainer testId={testId} initialResultsData={resultsData} isPaid={isPaid} />
      </ErrorBoundary>
    );
  } catch (error) {
    // Handle errors - could be unauthorized, test not found, etc.
    const errorMessage =
      error instanceof Error ? error.message : "Failed to load test results";
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-2">
            Error Loading Results
          </h2>
          <p className="text-muted-foreground">{errorMessage}</p>
        </div>
      </div>
    );
  }
}

function ResultsLoadingSkeleton() {
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Back button skeleton */}
      <Skeleton className="h-10 w-32" />

      {/* Score header skeleton */}
      <div className="border rounded-md p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-6 w-40" />
            </div>
          </div>
          <Skeleton className="h-10 w-32" />
        </div>

        {/* KPI grid skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      </div>

      {/* Subject breakdown skeleton */}
      <div className="border rounded-md p-6">
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
    </div>
  );
}

export default async function ResultsPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;

  return (
    <Suspense fallback={<ResultsLoadingSkeleton />}>
      <ResultsData testId={testId} />
    </Suspense>
  );
}
