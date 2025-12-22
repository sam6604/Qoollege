"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { AutoRedirect } from "@/components/linked-accounts/auto-redirect";
import { PreviewWrapper } from "./preview-wrapper";

import { getTasks } from "./actions/get-tasks";
import type { SimpleTask } from "./actions/get-tasks";

// Sample task data for preview mode (2-3 tasks per category)
const SAMPLE_TASKS: SimpleTask[] = [
  // Academic Planning
  {
    id: "sample-1",
    title: "Create Academic Plan",
    description:
      "Develop a comprehensive academic plan for college preparation",
    type_id: "sample-type-1",
    status: "pending",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-1",
      name: "Academic Goal Setting",
      description: "Set and track academic objectives",
      config: {},
      category: {
        id: "sample-cat-1",
        name: "Academic Planning",
        description:
          "Tasks related to academic preparation and course selection",
        config: { priority: "high", color: "blue" },
      },
    },
  },
  {
    id: "sample-2",
    title: "Track GPA Progress",
    description: "Monitor and improve academic performance throughout the year",
    type_id: "sample-type-2",
    status: "in_progress",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-2",
      name: "GPA Tracking",
      description: "Monitor and improve academic performance",
      config: {},
      category: {
        id: "sample-cat-1",
        name: "Academic Planning",
        description:
          "Tasks related to academic preparation and course selection",
        config: { priority: "high", color: "blue" },
      },
    },
  },
  {
    id: "sample-3",
    title: "Select AP Courses",
    description:
      "Choose appropriate Advanced Placement courses for next semester",
    type_id: "sample-type-3",
    status: "completed",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-3",
      name: "Course Selection",
      description: "Choose appropriate courses for college preparation",
      config: {},
      category: {
        id: "sample-cat-1",
        name: "Academic Planning",
        description:
          "Tasks related to academic preparation and course selection",
        config: { priority: "high", color: "blue" },
      },
    },
  },
  // Testing & Assessments
  {
    id: "sample-4",
    title: "SAT Practice Test",
    description:
      "Complete a full-length SAT practice test to assess current level",
    type_id: "sample-type-4",
    status: "pending",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-4",
      name: "SAT Preparation",
      description: "Prepare for SAT standardized test",
      config: {},
      category: {
        id: "sample-cat-2",
        name: "Testing & Assessments",
        description: "Standardized tests and academic assessments",
        config: { priority: "high", color: "green" },
      },
    },
  },
  {
    id: "sample-5",
    title: "Register for ACT",
    description: "Sign up for the next available ACT test date",
    type_id: "sample-type-5",
    status: "in_progress",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-5",
      name: "ACT Preparation",
      description: "Prepare for ACT standardized test",
      config: {},
      category: {
        id: "sample-cat-2",
        name: "Testing & Assessments",
        description: "Standardized tests and academic assessments",
        config: { priority: "high", color: "green" },
      },
    },
  },
  {
    id: "sample-6",
    title: "AP Exam Study Plan",
    description: "Create a comprehensive study plan for upcoming AP exams",
    type_id: "sample-type-6",
    status: "pending",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-6",
      name: "AP Exam Preparation",
      description: "Prepare for Advanced Placement exams",
      config: {},
      category: {
        id: "sample-cat-2",
        name: "Testing & Assessments",
        description: "Standardized tests and academic assessments",
        config: { priority: "high", color: "green" },
      },
    },
  },
  // Application Process
  {
    id: "sample-7",
    title: "Draft Personal Statement",
    description:
      "Write the first draft of your college application personal statement",
    type_id: "sample-type-7",
    status: "pending",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-7",
      name: "Essay Writing",
      description: "Write compelling college application essays",
      config: {},
      category: {
        id: "sample-cat-3",
        name: "Application Process",
        description: "College application related tasks",
        config: { priority: "critical", color: "purple" },
      },
    },
  },
  {
    id: "sample-8",
    title: "Request Recommendation Letters",
    description:
      "Ask teachers and counselors for college recommendation letters",
    type_id: "sample-type-8",
    status: "in_progress",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-8",
      name: "Recommendation Letters",
      description: "Request and manage recommendation letters",
      config: {},
      category: {
        id: "sample-cat-3",
        name: "Application Process",
        description: "College application related tasks",
        config: { priority: "critical", color: "purple" },
      },
    },
  },
  {
    id: "sample-9",
    title: "Complete College Applications",
    description: "Fill out and submit applications to target colleges",
    type_id: "sample-type-9",
    status: "pending",
    assigned_to: "sample-user",
    assigned_by: "sample-user",
    university_id: null,
    is_archived: false,
    archived_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    task_type: {
      id: "sample-type-9",
      name: "Application Submission",
      description: "Complete and submit college applications",
      config: {},
      category: {
        id: "sample-cat-3",
        name: "Application Process",
        description: "College application related tasks",
        config: { priority: "critical", color: "purple" },
      },
    },
  },
];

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
  let isCounselor = false; // Whether the linked user has COUNSELOR access to the student
  const hasStudentRole = roles.includes("STUDENT");

  // If LINKED-only user (not also a STUDENT) and no studentId, redirect to first accessible student
  if (isLinked && !hasStudentRole && !params.studentId) {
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

  // If viewing a specific student (via studentId param)
  if (params.studentId) {
    // If it's the user's own ID and they have STUDENT role, just use their own data
    if (params.studentId === session.user.id && hasStudentRole) {
      effectiveUserId = session.user.id;
    } else {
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
      // Check if user has COUNSELOR linkage type for this student
      isCounselor = access.linkageType === "COUNSELOR";
    }
  }

  // Get the effective user's details including subscription status
  effectiveUser = await db.query.user.findFirst({
    where: eq(schema.user.id, effectiveUserId),
    columns: {
      id: true,
      email: true,
    },
  });

  if (!effectiveUser) {
    redirect("/sign-in");
  }

  // Check if the effective user (student being viewed) has active subscription
  // const isPreviewMode = effectiveUser.stripeSubscriptionStatus !== "active";
  const isPreviewMode = false;

  // Fetch tasks assigned to the effective user (student) or use sample data for preview
  try {
    const tasks = isPreviewMode
      ? {
          tasks: SAMPLE_TASKS,
          counts: {
            all: SAMPLE_TASKS.length,
            active: SAMPLE_TASKS.filter((t) => t.status !== "completed").length,
            archived: 0,
          },
        }
      : await getTasks(effectiveUserId);

    // Determine if user can edit tasks/comments for the currently viewed student
    // - Own data: can always edit
    // - Linked student with COUNSELOR access: can edit
    // - Linked student with GENERAL access: view only
    const isViewingLinkedStudent = effectiveUserId !== session.user.id;
    const canEdit = !isViewingLinkedStudent || isCounselor;

    return (
      <div className="w-full mx-auto py-6">
        <PreviewWrapper
          tasksData={tasks}
          currentUserId={effectiveUserId}
          isLinked={isViewingLinkedStudent}
          canEdit={canEdit}
          isPreviewMode={isPreviewMode}
        />
      </div>
    );
  } catch (error) {
    console.error("Error in StudentTasksPage:", error);

    // Return error state UI
    return (
      <div className="w-full mx-auto py-6">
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
