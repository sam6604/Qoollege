"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { CreateTaskResult } from "../types";

export interface UpdateTaskData {
  title?: string;
  description?: string;
  type_id?: string;
  status?: string;
  assigned_to?: string;
  university_id?: string;
  due_date?: string;
}

export async function updateTask(
  id: string,
  data: Partial<UpdateTaskData>
): Promise<CreateTaskResult> {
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

      // Check if user has LINKED role - linked users cannot create tasks
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      if (roles.includes("LINKED")) {
        throw new Error(
          "Linked accounts have read-only access and cannot update tasks"
        );
      }

      // Validate fields only if they are being updated
      // Title: if provided, must not be empty
      if (data.title !== undefined && !data.title.trim()) {
        throw new Error("Title cannot be empty");
      }

      // Task type: if provided, must exist in database
      if (data.type_id !== undefined) {
        const taskType = await db
          .select()
          .from(schema.taskTypes)
          .where(eq(schema.taskTypes.id, data.type_id))
          .limit(1);

        if (taskType.length === 0) {
          throw new Error("Task type not found");
        }
      }

      // Assigned user: if provided, must exist in database
      if (data.assigned_to !== undefined) {
        const assignedUser = await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.id, data.assigned_to))
          .limit(1);

        if (assignedUser.length === 0) {
          throw new Error("Assigned user not found");
        }
      }

      // University: if provided, must exist in database
      if (data.university_id !== undefined && data.university_id !== null) {
        const university = await db
          .select()
          .from(schema.universities)
          .where(eq(schema.universities.id, data.university_id))
          .limit(1);

        if (university.length === 0) {
          throw new Error("University not found");
        }
      }

      // Prepare update data with proper field mapping
      const updateData: any = {
        updatedAt: new Date().toISOString(),
      };

      if (data.title !== undefined) updateData.title = data.title.trim();
      if (data.description !== undefined) updateData.description = data.description.trim();
      if (data.type_id !== undefined) updateData.typeId = data.type_id;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.assigned_to !== undefined) updateData.assignedTo = data.assigned_to;
      if (data.university_id !== undefined) updateData.universityId = data.university_id;
      if (data.due_date !== undefined) updateData.dueDate = data.due_date;

      // update the task
      const updatedTask = await db
        .update(schema.tasks)
        .set(updateData)
        .where(eq(schema.tasks.id, id))
        .returning();

      return {
        success: true as const,
        task: updatedTask[0],
        message: "Task updated successfully",
      };
    })()
  );

  if (result.error) {
    return { success: false as const, error: result.error.message };
  }

  // Revalidate the taskboard page to show the new task
  revalidatePath("/taskboard");

  return result.data;
}
