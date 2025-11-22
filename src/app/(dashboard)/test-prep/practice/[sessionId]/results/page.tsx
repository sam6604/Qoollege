import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getPracticeReview } from "@/lib/actions/test-prep";
import PracticeResults from "@/components/test-prep/PracticeResults";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import getUserServer from "@/utils/get-user-server";

export default async function PracticeResultsPage({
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

  const { data: reviewData, error } = await getPracticeReview(sessionId);

  if (error || !reviewData) {
    redirect("/test-prep");
  }

  // Get user subscription status
  const userData = await getUserServer(headersList);
  const isPaid = userData?.stripeSubscriptionStatus === "active" || false;

  return (
    <div className="container mx-auto py-8">
      <ErrorBoundary resetKeys={[sessionId]}>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <PracticeResults reviewData={reviewData} isPaid={isPaid} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

