"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, inArray, desc, and, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export interface SimpleTask {
  id: string;
  title: string;
  description: string | null;
  type_id: string;
  status: string;
  assigned_to: string | null;
  assigned_by: string | null;
  university_id: string | null;
  dueDate?: string | null;
  is_archived?: boolean;
  archived_at?: string | null;
  created_at: string;
  updated_at: string;
  task_type?: {
    id: string;
    name: string;
    description: string | null;
    config: any;
    category?: {
      id: string;
      name: string;
      description: string | null;
      config: any;
    };
  };
}

type TaskCounts = {
  all: number;
  active: number;
  archived: number;
};

export type GetTasksResponse = {
  tasks: SimpleTask[];
  counts: TaskCounts;
};

export async function getTasks(userId?: string): Promise<GetTasksResponse> {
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

      // Use provided userId or default to current user
      const targetUserId = userId || session.user.id;

      const [allCount, activeCount, archivedCount] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)` })
          .from(schema.tasks)
          .where(eq(schema.tasks.assignedTo, targetUserId)),

        db
          .select({ count: sql<number>`count(*)` })
          .from(schema.tasks)
          .where(
            and(
              eq(schema.tasks.assignedTo, targetUserId),
              eq(schema.tasks.isArchived, false)
            )
          ),

        db
          .select({ count: sql<number>`count(*)` })
          .from(schema.tasks)
          .where(
            and(
              eq(schema.tasks.assignedTo, targetUserId),
              eq(schema.tasks.isArchived, true)
            )
          ),
      ]);

      const counts = {
        all: Number(allCount[0].count),
        active: Number(activeCount[0].count),
        archived: Number(archivedCount[0].count),
      };

      // Query tasks assigned to the target user, ordered by creation date (newest first)
      const tasks = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.assignedTo, targetUserId))
        .orderBy(desc(schema.tasks.createdAt));
      if (tasks.length === 0) {
        return { tasks: [], counts };
      }

      // Get task types and categories for the tasks
      const taskTypeIds = [...new Set(tasks.map((task) => task.typeId))];

      const taskTypesWithCategories = await db
        .select({
          id: schema.taskTypes.id,
          name: schema.taskTypes.name,
          description: schema.taskTypes.description,
          config: schema.taskTypes.config,
          categoryId: schema.taskCategories.id,
          categoryName: schema.taskCategories.name,
          categoryDescription: schema.taskCategories.description,
          categoryConfig: schema.taskCategories.config,
        })
        .from(schema.taskTypes)
        .leftJoin(
          schema.taskCategories,
          eq(schema.taskTypes.categoryId, schema.taskCategories.id)
        )
        .where(inArray(schema.taskTypes.id, taskTypeIds));

      // Create a map for quick lookup
      const taskTypeMap = new Map();
      taskTypesWithCategories.forEach((tt) => {
        taskTypeMap.set(tt.id, {
          id: tt.id,
          name: tt.name,
          description: tt.description,
          config: tt.config,
          category: tt.categoryId
            ? {
                id: tt.categoryId,
                name: tt.categoryName,
                description: tt.categoryDescription,
                config: tt.categoryConfig,
              }
            : undefined,
        });
      });

      // Transform the tasks to match the expected format
      const transformedTasks: SimpleTask[] = tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        type_id: task.typeId,
        status: task.status,
        assigned_to: task.assignedTo,
        assigned_by: task.assignedBy,
        university_id: task.universityId,
        dueDate: task.dueDate,
        is_archived: task.isArchived || false,
        archived_at: task.archivedAt || null,
        created_at: task.createdAt,
        updated_at: task.updatedAt,
        task_type: taskTypeMap.get(task.typeId),
      }));

      return { tasks: transformedTasks, counts };
    })()
  );
  if (result.error) {
    console.error("Error fetching tasks:", result.error);
    return {
      tasks: [],
      counts: { all: 0, active: 0, archived: 0 },
    };
  }

  return (
    result.data ?? {
      tasks: [],
      counts: { all: 0, active: 0, archived: 0 },
    }
  );
}
