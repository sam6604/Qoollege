"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { revalidatePath } from "next/cache";

export interface UpdateTaskStatusResult {
  success: boolean;
  task?: {
    id: string;
    status: string;
    updatedAt: string;
  };
  error?: string;
}

export async function updateTaskStatus(
  taskId: string,
  status: string
): Promise<UpdateTaskStatusResult> {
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
          "Linked accounts have read-only access and cannot update tasks"
        );
      }

      // Validate inputs
      if (!taskId) {
        throw new Error("Task ID is required");
      }

      if (!status) {
        throw new Error("Status is required");
      }

      // Validate status value
      const validStatuses = ["pending", "in_progress", "completed", "on_hold"];
      if (!validStatuses.includes(status.toLowerCase())) {
        throw new Error("Invalid status value");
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
        throw new Error("Not authorized to update this task");
      }

      // Update the task status
      const updatedTask = await db
        .update(schema.tasks)
        .set({
          status: status,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.tasks.id, taskId))
        .returning({
          id: schema.tasks.id,
          status: schema.tasks.status,
          updatedAt: schema.tasks.updatedAt,
        });

      if (updatedTask.length === 0) {
        throw new Error("Failed to update task");
      }

      return {
        success: true as const,
        task: updatedTask[0],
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
