import TestInterface from "@/components/test-prep/TestInterface";
import { getTestSession } from "@/lib/actions/test-prep";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error-boundary";

async function TestData({ testId }: { testId: string }) {
  try {
    // Check if this is a practice test - if so, redirect to practice route
    const [test] = await db
      .select({ config: schema.tests.config })
      .from(schema.tests)
      .where(eq(schema.tests.id, testId))
      .limit(1);
    
    if (test) {
      const config = test.config as any;
      if (config?.isPracticeMode === true) {
        redirect(`/test-prep/practice/${testId}`);
      }
    }
    
    const sessionData = await getTestSession(testId);

    // Redirect to results if test already completed or expired
    if (
      sessionData.test_info.current_status === "completed" ||
      sessionData.test_info.current_status === "expired"
    ) {
      redirect(`/test-prep/${testId}/results`);
    }

    return (
      <ErrorBoundary resetKeys={[testId]}>
        <TestInterface testId={testId} initialSessionData={sessionData} />
      </ErrorBoundary>
    );
  } catch (error) {
    // Don't show error for Next.js redirects
    if (error instanceof Error && error.message === "NEXT_REDIRECT") {
      throw error; // Re-throw redirect errors to let Next.js handle them
    }

    // Handle other errors - could be unauthorized, test not found, etc.
    const errorMessage =
      error instanceof Error ? error.message : "Failed to load test";
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-2">
            Error Loading Test
          </h2>
          <p className="text-muted-foreground">{errorMessage}</p>
        </div>
      </div>
    );
  }
}

function TestLoadingSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        {/* Header skeleton */}
        <div className="border rounded-md p-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-2 w-48" />
            <Skeleton className="h-6 w-16" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-16" />
          </div>
        </div>

        {/* Question card skeleton */}
        <div className="border rounded-md p-6">
          <Skeleton className="h-4 w-32 mb-4" />
          <Skeleton className="h-6 w-full mb-6" />
          <div className="space-y-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
          <div className="flex gap-2 mt-6">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24 ml-auto" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
      </div>

      {/* Sidebar skeleton */}
      <div className="hidden lg:block">
        <div className="border rounded-md p-6">
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 20 }).map((_, i) => (
              <Skeleton key={i} className="h-8 w-8" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function TestPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;

  return (
    <Suspense fallback={<TestLoadingSkeleton />}>
      <TestData testId={testId} />
    </Suspense>
  );
}
