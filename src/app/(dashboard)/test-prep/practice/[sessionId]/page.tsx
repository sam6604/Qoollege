import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import PracticeInterface from "@/components/test-prep/PracticeInterface";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";

export default async function PracticePage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });

  if (!session) {
    redirect("/auth/sign-in");
  }

  // Check if practice session is completed - redirect to results if so
  const [practiceSession] = await db
    .select({ completedAt: schema.practiceSessions.completedAt })
    .from(schema.practiceSessions)
    .where(eq(schema.practiceSessions.id, sessionId))
    .limit(1);

  if (practiceSession?.completedAt) {
    redirect(`/test-prep/practice/${sessionId}/results`);
  }

  return (
    <div className="container mx-auto py-8">
      <ErrorBoundary resetKeys={[sessionId]}>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <PracticeInterface practiceSessionId={sessionId} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

