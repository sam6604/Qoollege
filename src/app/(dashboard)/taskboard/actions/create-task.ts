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

      // Check if user has LINKED role - linked users cannot create tasks
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      if (roles.includes("LINKED")) {
        throw new Error(
          "Linked accounts have read-only access and cannot create tasks"
        );
      }

      // Validate required fields
      if (!data.title?.trim()) {
        throw new Error("Title is required");
      }

      if (!data.type_id) {
        throw new Error("Task type is required");
      }

      // Verify task type exists
      const taskType = await db
        .select()
        .from(schema.taskTypes)
        .where(eq(schema.taskTypes.id, data.type_id))
        .limit(1);

      if (taskType.length === 0) {
        throw new Error("Task type not found");
      }

      // If assigned_to is not provided, assign to current user
      const assignedTo = data.assigned_to || session.user.id;

      // Verify assigned user exists
      const assignedUser = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.id, assignedTo))
        .limit(1);

      if (assignedUser.length === 0) {
        throw new Error("Assigned user not found");
      }

      // Create the task
      const newTask = await db
        .insert(schema.tasks)
        .values({
          id: randomUUID(),
          title: data.title.trim(),
          description: data.description?.trim() || null,
          typeId: data.type_id,
          status: data.status || "pending",
          assignedBy: session.user.id,
          assignedTo: assignedTo,
          universityId: data.university_id || null,
          dueDate: data.due_date || null,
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
