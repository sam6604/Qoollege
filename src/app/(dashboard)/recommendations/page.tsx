import { DashboardContent } from "../../../components/dashboard/dashboard-content";
import { RecommendationsPreview } from "../../../components/dashboard/recommendations-preview";
import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AutoRedirect } from "@/components/linked-accounts/auto-redirect";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  // Await searchParams (Next.js 15 requirement)
  const params = await searchParams;

  // Get the current session using Better Auth
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });

  // Check if user is authenticated
  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  // Get user roles
  const userRoles = await db.query.userRoles.findMany({
    where: eq(schema.userRoles.userId, session.user.id),
  });

  const roles = userRoles.map((role) => role.role);
  const isLinked = roles.includes("LINKED");
  const isStudent = roles.includes("STUDENT");

  // Check if user has STUDENT role or is a LINKED user
  if (!isStudent && !isLinked) {
    redirect("/role-selection");
  }

  // Determine which user's data to fetch
  let effectiveUserId = session.user.id;
  let effectiveUser = null;

  // If LINKED user but no studentId, handle redirect
  if (isLinked && !params.studentId) {
    // Get the first accessible student
    const accessibleStudents = await db.query.linkedAccountAccess.findMany({
      where: eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
      limit: 1,
    });

    if (accessibleStudents.length === 0) {
      // No students accessible, redirect to home
      redirect("/");
    }

    // Return a client-side redirect component
    return (
      <AutoRedirect
        to={`/recommendations?studentId=${accessibleStudents[0].studentUserId}`}
      />
    );
  }

  if (isLinked && params.studentId) {
    // Verify the linked user has access to this student
    const access = await db.query.linkedAccountAccess.findFirst({
      where: and(
        eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
        eq(schema.linkedAccountAccess.studentUserId, params.studentId)
      ),
    });

    if (!access) {
      redirect("/"); // No access to this student
    }

    effectiveUserId = params.studentId;
  }

  // Get the effective user's details including subscription status
  effectiveUser = await db.query.user.findFirst({
    where: eq(schema.user.id, effectiveUserId),
    columns: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      stripeSubscriptionStatus: true,
    },
  });

  if (!effectiveUser) {
    redirect("/sign-in");
  }

  // Check if the effective user (student being viewed) has active subscription
  const isPreviewMode = effectiveUser.stripeSubscriptionStatus !== "active";

  // Pass user data to client component
  const user = {
    id: effectiveUser.id,
    firstName: effectiveUser.firstName,
    lastName: effectiveUser.lastName,
    email: effectiveUser.email,
    isPaid: effectiveUser.stripeSubscriptionStatus === "active",
  };

  if (isPreviewMode) {
    return <RecommendationsPreview user={user} isLinked={isLinked} />;
  }

  return <DashboardContent user={user} isLinked={isLinked} />;
}
