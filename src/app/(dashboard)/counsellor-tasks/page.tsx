"use server";

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { TasksClient } from "./tasks-client";
import { fetchWithAuth } from "@/lib/api";

interface User {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
}

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category: TaskCategory;
}

interface Task {
  id: string;
  title: string;
  description: string;
  type_id: string;
  status: string;
  assigned_to: string;
  assigned_by: string;
  university_id: string | null;
  created_at: string;
  updated_at: string;
  creator: User;
  assignee: User;
  task_type: TaskType;
  university: any;
}

async function getTasks(backendToken: string, studentId: string) {
  try {
    const url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/tasks/?assigned_to=${studentId}`;
    const response = await fetchWithAuth(url, {}, backendToken);

    if (!response.ok) {
      console.error(
        `Failed to fetch tasks: ${response.status} ${response.statusText}`
      );
      return [];
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Error fetching tasks:", error);
    return [];
  }
}

export default async function StudentTasksPage() {
  const session = await auth();

  // Check if user is authenticated and has STUDENT role
  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  if (!session.user.roles.includes("STUDENT")) {
    redirect("/access-denied");
  }

  // Fetch tasks assigned to the student
  try {
    const tasks = await getTasks(session.backendToken, session.user.sub);

    return (
      <div className="container mx-auto py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">My Tasks</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your assigned tasks.
          </p>
        </div>

        <TasksClient
          tasksData={tasks}
          backendToken={session.backendToken}
          currentUserId={session.user.sub}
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
