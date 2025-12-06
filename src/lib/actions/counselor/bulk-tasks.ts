"use server";

import { db } from "@/db/db";
import { tasks, linkedAccountAccess, taskTypes } from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import getUserServer from "@/utils/get-user-server";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

// Types
export interface BulkTaskData {
  title: string;
  description?: string;
  typeId: string;
  dueDate?: string;
  status?: string;
}

export interface BulkTaskResult {
  success: boolean;
  successCount?: number;
  errorCount?: number;
  errors?: string[];
  error?: string;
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
 * Create tasks for multiple students at once
 */
export async function createBulkTasks(
  taskData: BulkTaskData,
  studentIds: string[]
): Promise<BulkTaskResult> {
  const result = await tryCatch(
    (async () => {
      const currentUser = await requireCounselor();

      if (!taskData.title?.trim()) {
        throw new Error("Task title is required");
      }

      if (!taskData.typeId) {
        throw new Error("Task type is required");
      }

      if (studentIds.length === 0) {
        throw new Error("At least one student must be selected");
      }

      // Verify the task type exists
      const taskType = await db.query.taskTypes.findFirst({
        where: eq(taskTypes.id, taskData.typeId),
      });

      if (!taskType) {
        throw new Error("Invalid task type");
      }

      // Verify all students are assigned to this counselor
      const validStudentAccesses = await db
        .select({ studentUserId: linkedAccountAccess.studentUserId })
        .from(linkedAccountAccess)
        .where(
          and(
            eq(linkedAccountAccess.linkedUserId, currentUser.id),
            eq(linkedAccountAccess.linkageType, "COUNSELOR"),
            inArray(linkedAccountAccess.studentUserId, studentIds)
          )
        );

      const validStudentIds = validStudentAccesses.map((a) => a.studentUserId);
      const invalidStudentIds = studentIds.filter(
        (id) => !validStudentIds.includes(id)
      );

      if (invalidStudentIds.length > 0) {
        throw new Error(
          `Some students are not assigned to you: ${invalidStudentIds.length} invalid`
        );
      }

      const now = new Date().toISOString();
      const errors: string[] = [];
      let successCount = 0;

      // Create tasks for each student
      for (const studentId of studentIds) {
        try {
          await db.insert(tasks).values({
            id: randomUUID(),
            title: taskData.title.trim(),
            description: taskData.description?.trim() || null,
            typeId: taskData.typeId,
            status: taskData.status || "pending",
            assignedBy: currentUser.id,
            assignedTo: studentId,
            dueDate: taskData.dueDate || null,
            createdAt: now,
            updatedAt: now,
          });
          successCount++;
        } catch (err) {
          const error = err as Error;
          errors.push(`Failed to create task for student ${studentId}: ${error.message}`);
        }
      }

      // Revalidate relevant paths
      revalidatePath("/counselor");
      revalidatePath("/taskboard");

      return {
        successCount,
        errorCount: errors.length,
        errors: errors.length > 0 ? errors : undefined,
      };
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return {
    success: true,
    successCount: result.data?.successCount,
    errorCount: result.data?.errorCount,
    errors: result.data?.errors,
  };
}

/**
 * Get all task types for the bulk task form
 */
export async function getTaskTypesForBulkCreate(): Promise<{
  success: boolean;
  data?: Array<{
    id: string;
    name: string;
    description: string | null;
    categoryId: string;
    categoryName: string;
  }>;
  error?: string;
}> {
  const result = await tryCatch(
    (async () => {
      await requireCounselor();

      // Get all task types with their categories
      const taskTypesData = await db.query.taskTypes.findMany();
      
      // Get all categories
      const categoriesData = await db.query.taskCategories.findMany();
      const categoryMap = new Map(categoriesData.map(c => [c.id, c.name]));

      return taskTypesData.map((tt) => ({
        id: tt.id,
        name: tt.name,
        description: tt.description,
        categoryId: tt.categoryId,
        categoryName: categoryMap.get(tt.categoryId) || "Uncategorized",
      }));
    })()
  );

  if (result.error) {
    return { success: false, error: result.error.message };
  }

  return { success: true, data: result.data };
}

