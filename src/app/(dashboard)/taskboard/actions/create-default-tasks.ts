"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { TaskStatus, type CreateDefaultTasksResult } from "../types";
import { generatePersonalizedTasks } from "@/lib/ai/generate-default-tasks";

// Constants
const MIN_GRADE = 9;
const MAX_GRADE = 12;

export async function createDefaultTasks(
  grade?: number
): Promise<CreateDefaultTasksResult> {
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

      // Get user's current grade if not provided
      if (!grade) {
        const user = await db
          .select({ currentGrade: schema.user.currentGrade })
          .from(schema.user)
          .where(eq(schema.user.id, session.user.id))
          .limit(1);

        if (user.length > 0 && user[0].currentGrade) {
          grade = user[0].currentGrade;
        }
      }

      // Validate grade
      if (!grade || grade < MIN_GRADE || grade > MAX_GRADE) {
        throw new Error(`Grade must be between ${MIN_GRADE} and ${MAX_GRADE}`);
      }

      // Check existing user tasks to avoid duplicates
      const existingUserTasks = await db
        .select({ title: schema.tasks.title })
        .from(schema.tasks)
        .where(eq(schema.tasks.assignedTo, session.user.id));

      const existingTaskTitles = new Set(
        existingUserTasks.map((task) => task.title)
      );

      // Generate personalized tasks using AI
      const { tasks: generatedTasks, error: aiError } =
        await generatePersonalizedTasks(session.user.id);

      if (aiError) {
        throw new Error(`Failed to generate personalized tasks: ${aiError}`);
      }

      if (!generatedTasks || generatedTasks.length === 0) {
        throw new Error("No tasks were generated. Please try again.");
      }

      // Get all task types to map names to IDs
      const allTaskTypes = await db
        .select({
          id: schema.taskTypes.id,
          name: schema.taskTypes.name,
        })
        .from(schema.taskTypes);

      const taskTypeMap = new Map(allTaskTypes.map((tt) => [tt.name, tt.id]));

      // Filter out tasks that already exist and map to database format
      const tasksToCreate = generatedTasks
        .filter((task) => !existingTaskTitles.has(task.title))
        .map((task) => {
          const taskTypeId = taskTypeMap.get(task.taskTypeName);
          if (!taskTypeId) {
            console.warn(
              `Task type not found: ${task.taskTypeName} for task: ${task.title}`
            );
            return null;
          }

          return {
            id: randomUUID(),
            title: task.title,
            description: task.description,
            typeId: taskTypeId,
            status: TaskStatus.PENDING,
            assignedBy: session.user.id,
            assignedTo: session.user.id,
            universityId: null,
            dueDate: null, // AI doesn't generate due dates - user can add them later
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
        })
        .filter((task): task is NonNullable<typeof task> => task !== null);

      const skippedTasksCount = generatedTasks.length - tasksToCreate.length;

      if (tasksToCreate.length === 0) {
        return {
          success: true as const,
          message: "All personalized tasks already exist in your taskboard",
          created_categories_count: 0,
          created_task_types_count: 0,
          created_tasks_count: 0,
          skipped_tasks_count: generatedTasks.length,
          grade: grade,
          user_id: session.user.id,
        };
      }

      // Insert the new tasks
      await db.insert(schema.tasks).values(tasksToCreate);

      return {
        success: true as const,
        message: `${tasksToCreate.length} personalized tasks created successfully for grade ${grade}`,
        created_categories_count: 0,
        created_task_types_count: 0,
        created_tasks_count: tasksToCreate.length,
        skipped_tasks_count: skippedTasksCount,
        grade: grade,
        user_id: session.user.id,
      };
    })()
  );

  if (result.error) {
    return { success: false as const, error: result.error.message };
  }

  // Revalidate the taskboard page to show the new tasks
  revalidatePath("/taskboard", "page");

  return result.data;
}
