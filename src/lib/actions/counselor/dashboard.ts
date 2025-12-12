"use server";

import { db } from "@/db/db";
import { linkedAccountAccess, tasks, user } from "@/db/schema";
import { eq, and, sql, ilike, or, desc, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import getUserServer from "@/utils/get-user-server";

// Types
export interface CounselorStats {
  totalStudents: number;
  totalTasks: number;
  pendingTasks: number;
  completedTasks: number;
  inProgressTasks: number;
}

export interface CounselorStudent {
  id: string;
  name: string;
  email: string;
  image: string | null;
  taskCount: number;
  pendingTaskCount: number;
  inProgressTaskCount: number;
  completedTaskCount: number;
  createdAt: string;
}

export interface PaginatedStudents {
  students: CounselorStudent[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}

// Helper function to check if user has COUNSELOR role
async function requireCounselor() {
  const headersList = await headers();
  const currentUser = await getUserServer(headersList);

  if (!currentUser) {
    throw new Error("Unauthorized: Not authenticated");
  }

  const roles = currentUser.roles?.map((r: { role: string }) => r.role) || [];
  if (!roles.includes("COUNSELOR")) {
    throw new Error("Unauthorized: COUNSELOR access required");
  }

  return currentUser;
}

/**
 * Get counselor dashboard statistics
 */
export async function getCounselorStats(): Promise<{
  success: boolean;
  data?: CounselorStats;
  error?: string;
}> {
  const result = await tryCatch(
    (async () => {
      const currentUser = await requireCounselor();

      // Get total students managed by this counselor
      const [studentCountResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(linkedAccountAccess)
        .where(
          and(
            eq(linkedAccountAccess.linkedUserId, currentUser.id),
            eq(linkedAccountAccess.linkageType, "COUNSELOR")
          )
        );
      const totalStudents = Number(studentCountResult?.count || 0);

      // Get student IDs to exclude self-assigned tasks
      const studentAccesses = await db
        .select({
          studentUserId: linkedAccountAccess.studentUserId,
        })
        .from(linkedAccountAccess)
        .where(
          and(
            eq(linkedAccountAccess.linkedUserId, currentUser.id),
            eq(linkedAccountAccess.linkageType, "COUNSELOR")
          )
        );

      const studentIds = studentAccesses.map((a) => a.studentUserId);

      // If no students, return zero stats
      if (studentIds.length === 0) {
        return {
          totalStudents: 0,
          totalTasks: 0,
          pendingTasks: 0,
          completedTasks: 0,
          inProgressTasks: 0,
        };
      }

      // Get total tasks assigned by this counselor to students (exclude self-assigned)
      const [totalTasksResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assignedBy, currentUser.id),
            inArray(tasks.assignedTo, studentIds)
          )
        );
      const totalTasks = Number(totalTasksResult?.count || 0);

      // Get pending tasks count
      const [pendingTasksResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assignedBy, currentUser.id),
            inArray(tasks.assignedTo, studentIds),
            eq(tasks.status, "pending")
          )
        );
      const pendingTasks = Number(pendingTasksResult?.count || 0);

      // Get completed tasks count
      const [completedTasksResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assignedBy, currentUser.id),
            inArray(tasks.assignedTo, studentIds),
            eq(tasks.status, "completed")
          )
        );
      const completedTasks = Number(completedTasksResult?.count || 0);

      // Get in-progress tasks count
      const [inProgressTasksResult] = await db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assignedBy, currentUser.id),
            inArray(tasks.assignedTo, studentIds),
            eq(tasks.status, "in_progress")
          )
        );
      const inProgressTasks = Number(inProgressTasksResult?.count || 0);

      return {
        totalStudents,
        totalTasks,
        pendingTasks,
        completedTasks,
        inProgressTasks,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return { success: true, data: result.data };
}

/**
 * Get paginated list of students managed by this counselor
 */
export async function getCounselorStudents(
  page: number = 1,
  pageSize: number = 10,
  search?: string
): Promise<{
  success: boolean;
  data?: PaginatedStudents;
  error?: string;
}> {
  const result = await tryCatch(
    (async () => {
      const currentUser = await requireCounselor();
      const offset = (page - 1) * pageSize;

      // Get student IDs managed by this counselor
      const studentAccesses = await db
        .select({
          studentUserId: linkedAccountAccess.studentUserId,
          createdAt: linkedAccountAccess.createdAt,
        })
        .from(linkedAccountAccess)
        .where(
          and(
            eq(linkedAccountAccess.linkedUserId, currentUser.id),
            eq(linkedAccountAccess.linkageType, "COUNSELOR")
          )
        )
        .orderBy(desc(linkedAccountAccess.createdAt));

      if (studentAccesses.length === 0) {
        return {
          students: [],
          totalCount: 0,
          currentPage: page,
          totalPages: 0,
          pageSize,
        };
      }

      const studentIds = studentAccesses.map((a) => a.studentUserId);
      const createdAtMap = new Map(
        studentAccesses.map((a) => [a.studentUserId, a.createdAt])
      );

      // Build search condition if search query provided
      const searchCondition = search?.trim()
        ? or(
            ilike(user.email, `%${search}%`),
            ilike(user.firstName, `%${search}%`),
            ilike(user.lastName, `%${search}%`)
          )
        : undefined;

      // Get total count for pagination
      const countQuery = db
        .select({ count: sql<number>`count(*)` })
        .from(user)
        .where(
          searchCondition
            ? and(inArray(user.id, studentIds), searchCondition)
            : inArray(user.id, studentIds)
        );
      const [countResult] = await countQuery;
      const totalCount = Number(countResult?.count || 0);

      // Get paginated students
      const students = await db
        .select({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          image: user.image,
        })
        .from(user)
        .where(
          searchCondition
            ? and(inArray(user.id, studentIds), searchCondition)
            : inArray(user.id, studentIds)
        )
        .limit(pageSize)
        .offset(offset);

      if (students.length === 0) {
        return {
          students: [],
          totalCount,
          currentPage: page,
          totalPages: Math.ceil(totalCount / pageSize),
          pageSize,
        };
      }

      // Get task counts for all students in a single aggregated query
      const taskCounts = await db
        .select({
          assignedTo: tasks.assignedTo,
          totalCount: sql<number>`count(*)`,
          pendingCount: sql<number>`count(*) filter (where ${tasks.status} = 'pending')`,
          inProgressCount: sql<number>`count(*) filter (where ${tasks.status} = 'in_progress')`,
          completedCount: sql<number>`count(*) filter (where ${tasks.status} = 'completed')`,
        })
        .from(tasks)
        .where(
          and(
            eq(tasks.assignedBy, currentUser.id),
            inArray(tasks.assignedTo, students.map((s) => s.id))
          )
        )
        .groupBy(tasks.assignedTo);

      // Create a map of task counts by student ID
      const taskCountMap = new Map(
        taskCounts.map((tc) => [
          tc.assignedTo,
          {
            total: Number(tc.totalCount || 0),
            pending: Number(tc.pendingCount || 0),
            inProgress: Number(tc.inProgressCount || 0),
            completed: Number(tc.completedCount || 0),
          },
        ])
      );

      // Map students with their task counts
      const studentsWithCounts: CounselorStudent[] = students.map((student) => {
        const counts = taskCountMap.get(student.id) || {
          total: 0,
          pending: 0,
          inProgress: 0,
          completed: 0,
        };
        return {
          id: student.id,
          name:
            student.firstName && student.lastName
              ? `${student.firstName} ${student.lastName}`
              : student.email,
          email: student.email,
          image: student.image,
          taskCount: counts.total,
          pendingTaskCount: counts.pending,
          inProgressTaskCount: counts.inProgress,
          completedTaskCount: counts.completed,
          createdAt: createdAtMap.get(student.id) || "",
        };
      });

      return {
        students: studentsWithCounts,
        totalCount,
        currentPage: page,
        totalPages: Math.ceil(totalCount / pageSize),
        pageSize,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return { success: true, data: result.data };
}

/**
 * Get all students for bulk operations (no pagination)
 */
export async function getAllCounselorStudents(): Promise<{
  success: boolean;
  data?: Array<{ id: string; name: string; email: string; image: string | null }>;
  error?: string;
}> {
  const result = await tryCatch(
    (async () => {
      const currentUser = await requireCounselor();

      // Get student IDs managed by this counselor
      const studentAccesses = await db
        .select({
          studentUserId: linkedAccountAccess.studentUserId,
        })
        .from(linkedAccountAccess)
        .where(
          and(
            eq(linkedAccountAccess.linkedUserId, currentUser.id),
            eq(linkedAccountAccess.linkageType, "COUNSELOR")
          )
        );

      if (studentAccesses.length === 0) {
        return [];
      }

      const studentIds = studentAccesses.map((a) => a.studentUserId);

      // Get all students
      const students = await db
        .select({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          image: user.image,
        })
        .from(user)
        .where(inArray(user.id, studentIds));

      return students.map((student) => ({
        id: student.id,
        name:
          student.firstName && student.lastName
            ? `${student.firstName} ${student.lastName}`
            : student.email,
        email: student.email,
        image: student.image,
      }));
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return { success: true, data: result.data };
}

