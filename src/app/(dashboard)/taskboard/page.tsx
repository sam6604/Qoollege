"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { TasksClient } from "./tasks-client";

import { getTasks } from "./actions/get-tasks";

export default async function StudentTasksPage() {
  // Get the current session using Better Auth
  const headersList = await headers();
  const session = await auth.api.getSession({
    headers: headersList,
  });

  // Check if user is authenticated
  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  // Get user details including roles and subscription status
  const user = await db.query.user.findFirst({
    where: eq(schema.user.id, session.user.id),
    columns: {
      id: true,
      email: true,
      isActive: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!user) {
    redirect("/sign-in");
  }

  // Check if user has active subscription
  if (!user.isActive) {
    redirect("/");
  }

  // Get user roles
  const userRoles = await db.query.userRoles.findMany({
    where: eq(schema.userRoles.userId, session.user.id),
  });

  const roles = userRoles.map((role) => role.role);
  console.log(roles);
  // Check if user has STUDENT role or is a parent
  if (!roles.includes("STUDENT")) {
    redirect("/role-selection");
  }

  // Fetch tasks assigned to the student
  try {
    const tasks = await getTasks();

    return (
      <div className="container mx-auto py-6">
        <TasksClient tasksData={tasks} currentUserId={session.user.id} />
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
