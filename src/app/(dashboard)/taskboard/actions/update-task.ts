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
import { z } from "zod";

// Comprehensive validation schema for task updates
const updateTaskSchema = z.object({
  title: z
    .string()
    .min(1, "Title cannot be empty")
    .max(255, "Title must be under 255 characters")
    .trim()
    .optional(),
  description: z
    .string()
    .max(1000, "Description must be under 1000 characters")
    .optional()
    .nullable(),
  type_id: z.string().uuid("Invalid task type ID format").optional(),
  status: z
    .enum(["pending", "in_progress", "completed", "on_hold"], {
      errorMap: () => ({ message: "Invalid status value" }),
    })
    .optional(),
  assigned_to: z.string().uuid("Invalid user ID format").optional(),
  university_id: z
    .string()
    .uuid("Invalid university ID format")
    .optional()
    .nullable(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format. Must be YYYY-MM-DD")
    .optional()
    .nullable(),
});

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

      // Validate input data using Zod schema
      const validationResult = updateTaskSchema.safeParse(data);

      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((err) => `${err.path.join(".")}: ${err.message}`)
          .join(", ");
        throw new Error(`Validation failed: ${errors}`);
      }

      const validatedData = validationResult.data;

      // Task type: if provided, must exist in database
      if (validatedData.type_id !== undefined) {
        const taskType = await db
          .select()
          .from(schema.taskTypes)
          .where(eq(schema.taskTypes.id, validatedData.type_id))
          .limit(1);

        if (taskType.length === 0) {
          throw new Error("Task type not found");
        }
      }

      // Assigned user: if provided, must exist in database
      if (validatedData.assigned_to !== undefined) {
        const assignedUser = await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.id, validatedData.assigned_to))
          .limit(1);

        if (assignedUser.length === 0) {
          throw new Error("Assigned user not found");
        }
      }

      // University: if provided, must exist in database
      if (
        validatedData.university_id !== undefined &&
        validatedData.university_id !== null
      ) {
        const university = await db
          .select()
          .from(schema.universities)
          .where(eq(schema.universities.id, validatedData.university_id))
          .limit(1);

        if (university.length === 0) {
          throw new Error("University not found");
        }
      }

      // Verify the task exists and user has access to it
      const existingTask = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, id))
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

      // Prepare update data with proper field mapping
      const updateData: any = {
        updatedAt: new Date().toISOString(),
      };

      if (validatedData.title !== undefined)
        updateData.title = validatedData.title;
      if (validatedData.description !== undefined)
        updateData.description = validatedData.description;
      if (validatedData.type_id !== undefined)
        updateData.typeId = validatedData.type_id;
      if (validatedData.status !== undefined)
        updateData.status = validatedData.status;
      if (validatedData.assigned_to !== undefined)
        updateData.assignedTo = validatedData.assigned_to;
      if (validatedData.university_id !== undefined)
        updateData.universityId = validatedData.university_id;
      if (validatedData.due_date !== undefined)
        updateData.dueDate = validatedData.due_date;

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

  // Note: Revalidation removed to support optimistic updates in client
  // Client components will handle UI updates immediately

  return result.data;
}
