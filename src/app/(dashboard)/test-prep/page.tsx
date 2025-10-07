import { Suspense } from "react";
import { getUserTests } from "@/lib/actions/test-prep/get-user-tests";
import TestListClient from "@/components/test-prep/TestListClient";
import TestListSkeleton from "@/components/test-prep/TestListSkeleton";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

export default async function TestPrepPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<TestListSkeleton />}>
        <TestListServerComponent />
      </Suspense>
    </div>
  );
}

async function TestListServerComponent() {
  // Get user data for subscription status
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Get initial tests data
  const initialData = await getUserTests({
    skip: 0,
    limit: 10,
    test_type: "SAT",
  });

  const isPaid = userData?.stripeSubscriptionStatus === "active" || false;

  return <TestListClient initialData={initialData} isPaid={isPaid} />;
}
