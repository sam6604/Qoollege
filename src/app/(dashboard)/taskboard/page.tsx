"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { TasksClient } from "./tasks-client";
import { AutoRedirect } from "@/components/linked-accounts/auto-redirect";

import { getTasks } from "./actions/get-tasks";

export default async function StudentTasksPage({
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

  // Check if user has STUDENT role or is a LINKED user
  if (!roles.includes("STUDENT") && !isLinked) {
    redirect("/role-selection");
  }

  // Determine which user's data to fetch
  let effectiveUserId = session.user.id;
  let effectiveUser = null;

  // If LINKED user but no studentId, we need to handle it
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

    // Return a client-side redirect component to avoid React hook errors
    return (
      <AutoRedirect
        to={`/taskboard?studentId=${accessibleStudents[0].studentUserId}`}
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
  if (effectiveUser.stripeSubscriptionStatus !== "active") {
    redirect("/");
  }

  // Fetch tasks assigned to the effective user (student)
  try {
    const tasks = await getTasks(effectiveUserId);

    return (
      <div className="container mx-auto py-6">
        <TasksClient
          tasksData={tasks}
          currentUserId={effectiveUserId}
          isLinked={isLinked}
        />
      </div>
    );
  } catch (error) {
    console.error("Error in StudentTasksPage:", error);

    // Return error state UI
    return (
      <div className="container mx-auto py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">My Tasks</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your assigned tasks.
          </p>
        </div>

        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-destructive mb-2">
              Unable to load tasks
            </h2>
            <p className="text-muted-foreground mb-4">
              There was an error loading your tasks. Please try refreshing the
              page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-main/90"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
