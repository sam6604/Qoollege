import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { TasksClient } from "@/app/counselor/tasks/tasks-client";
import { fetchWithAuth } from "@/lib/api";

interface Student {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  roles: string[];
}

interface StudentsResponse {
  data: Student[];
  count: number;
  page: number;
  total_pages: number;
  total_count: number;
}

// Server-side function to fetch tasks
async function getTasks(backendToken: string, assignedTo?: string) {
  try {
    const url = new URL(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/tasks/`);
    if (assignedTo) {
      url.searchParams.append("assigned_to", assignedTo);
    }

    const response = await fetchWithAuth(url.toString(), {}, backendToken);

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

// Server-side function to fetch students
async function getStudents(backendToken: string) {
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=STUDENT&skip=0&limit=200`,
      {},
      backendToken
    );

    if (!response.ok) {
      console.error(
        `Failed to fetch students: ${response.status} ${response.statusText}`
      );
      return [];
    }

    const data: StudentsResponse = await response.json();
    return data.data || [];
  } catch (error) {
    console.error("Error fetching students:", error);
    return [];
  }
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ assigned_to?: string }>;
}) {
  const { assigned_to } = await searchParams;
  const session = await auth();

  // Check if user is authenticated and has COUNSELOR role
  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  if (!session.user.roles.includes("COUNSELOR")) {
    redirect("/admin/dashboard");
  }

  // Fetch data server-side with proper error handling
  try {
    const [tasks, students] = await Promise.all([
      getTasks(session.backendToken, assigned_to),
      getStudents(session.backendToken),
    ]);

    return (
      <div className="">
        {/* <div className="mb-6">
          <h1 className="text-3xl font-bold">Tasks</h1>
          <p className="text-muted-foreground mt-2">
            Manage and track all assigned tasks.
          </p>
        </div> */}

        <TasksClient
          tasksData={tasks}
          studentsData={students}
          backendToken={session.backendToken}
          currentUserId={session.user.sub}
          selectedStudentId={assigned_to || null}
        />
      </div>
    );
  } catch (error) {
    console.error("Error in TasksPage:", error);

    // Return error state UI
    return (
      <div className="container mx-auto py-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Tasks</h1>
          <p className="text-muted-foreground mt-2">
            Manage and track all assigned tasks.
          </p>
        </div>

        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-destructive mb-2">
              Unable to load data
            </h2>
            <p className="text-muted-foreground mb-4">
              There was an error loading the tasks data. Please try refreshing
              the page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
