"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { CreateTaskResult } from "../types";
import { z } from "zod";

// Comprehensive validation schema for task creation
const createTaskSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(255, "Title must be under 255 characters")
    .trim(),
  description: z
    .string()
    .max(1000, "Description must be under 1000 characters")
    .optional(),
  type_id: z
    .string()
    .uuid("Invalid task type ID format"),
  status: z
    .enum(["pending", "in_progress", "completed", "on_hold"], {
      errorMap: () => ({ message: "Invalid status value" }),
    })
    .optional()
    .default("pending"),
  assigned_to: z
    .string()
    .uuid("Invalid user ID format")
    .optional(),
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

export interface CreateTaskData {
  title: string;
  description?: string;
  type_id: string;
  status?: string;
  assigned_to?: string;
  university_id?: string;
  due_date?: string;
}

export async function createTask(
  data: CreateTaskData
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

      // Check if user has LINKED role
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      const isLinkedUser = roles.includes("LINKED");
      
      // If user is LINKED, check if they have COUNSELOR access to the student
      if (isLinkedUser) {
        // LINKED users must specify assigned_to (the student they're creating task for)
        if (!data.assigned_to) {
          throw new Error(
            "Linked accounts must specify which student the task is for"
          );
        }
        
        // Check if LINKED user has COUNSELOR access to this student
        const linkedAccess = await db.query.linkedAccountAccess.findFirst({
          where: and(
            eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
            eq(schema.linkedAccountAccess.studentUserId, data.assigned_to)
          ),
        });
        
        if (!linkedAccess) {
          throw new Error("You do not have access to this student");
        }
        
        if (linkedAccess.linkageType !== "COUNSELOR") {
          throw new Error(
            "Only counselors can create tasks for linked students"
          );
        }
      }

      // Validate input data using Zod schema
      const validationResult = createTaskSchema.safeParse(data);
      
      if (!validationResult.success) {
        const errors = validationResult.error.errors
          .map((err) => `${err.path.join(".")}: ${err.message}`)
          .join(", ");
        throw new Error(`Validation failed: ${errors}`);
      }

      const validatedData = validationResult.data;

      // Verify task type exists
      const taskType = await db
        .select()
        .from(schema.taskTypes)
        .where(eq(schema.taskTypes.id, validatedData.type_id))
        .limit(1);

      if (taskType.length === 0) {
        throw new Error("Task type not found");
      }

      // If assigned_to is not provided, assign to current user
      const assignedTo = validatedData.assigned_to || session.user.id;

      // Verify assigned user exists
      const assignedUser = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.id, assignedTo))
        .limit(1);

      if (assignedUser.length === 0) {
        throw new Error("Assigned user not found");
      }

      // If university ID is provided, verify it exists
      if (validatedData.university_id) {
        const university = await db
          .select()
          .from(schema.universities)
          .where(eq(schema.universities.id, validatedData.university_id))
          .limit(1);

        if (university.length === 0) {
          throw new Error("University not found");
        }
      }

      // Create the task
      const newTask = await db
        .insert(schema.tasks)
        .values({
          id: randomUUID(),
          title: validatedData.title,
          description: validatedData.description || null,
          typeId: validatedData.type_id,
          status: validatedData.status,
          assignedBy: session.user.id,
          assignedTo: assignedTo,
          universityId: validatedData.university_id || null,
          dueDate: validatedData.due_date || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .returning();

      return {
        success: true as const,
        task: newTask[0],
        message: "Task created successfully",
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
