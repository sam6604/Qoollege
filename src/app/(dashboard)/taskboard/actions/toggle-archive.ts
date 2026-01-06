"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";

export interface ToggleArchiveResult {
  success: boolean;
  task?: {
    id: string;
    isArchived: boolean;
    archivedAt: string | null;
    updatedAt: string;
  };
  error?: string;
}

export async function toggleArchive(
  taskId: string
): Promise<ToggleArchiveResult> {
  const result = await tryCatch(
    (async () => {
      // Get the current session using Better Auth
      const headersList = await headers();
      const session = await auth.api.getSession({
        headers: headersList,
      });

      // Check if user is authenticated
      if (!session) {
        throw new Error("Unauthorized - Please sign in again");
      }

      // Check if user has LINKED role - linked users cannot update tasks
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      if (roles.includes("LINKED")) {
        throw new Error(
          "Linked accounts have read-only access and cannot archive tasks"
        );
      }

      // Validate inputs
      if (!taskId) {
        throw new Error("Task ID is required");
      }

      // Verify the task exists and user has access to it
      const existingTask = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, taskId))
        .limit(1);

      if (existingTask.length === 0) {
        throw new Error("Task not found");
      }

      const task = existingTask[0];

      // Check if user has access to this task (assigned to them or created by them)
      if (
        task.assignedTo !== session.user.id &&
        task.assignedBy !== session.user.id
      ) {
        throw new Error("Not authorized to archive this task");
      }

      // Toggle the archive status
      const newArchivedStatus = !task.isArchived;
      const now = new Date().toISOString();

      // Update the task
      const updatedTask = await db
        .update(schema.tasks)
        .set({
          isArchived: newArchivedStatus,
          archivedAt: newArchivedStatus ? now : null,
          updatedAt: now,
        })
        .where(eq(schema.tasks.id, taskId))
        .returning({
          id: schema.tasks.id,
          isArchived: schema.tasks.isArchived,
          archivedAt: schema.tasks.archivedAt,
          updatedAt: schema.tasks.updatedAt,
        });

      if (updatedTask.length === 0) {
        throw new Error("Failed to update task");
      }

      return {
        success: true as const,
        task: {
          id: updatedTask[0].id,
          isArchived: updatedTask[0].isArchived ?? false,
          archivedAt: updatedTask[0].archivedAt ?? null,
          updatedAt: updatedTask[0].updatedAt,
        },
      };
    })()
  );

  if (result.error) {
    return { success: false as const, error: result.error.message };
  }

  // Revalidate the taskboard page to show the updated task
  revalidatePath("/taskboard");

  return result.data!;
}
