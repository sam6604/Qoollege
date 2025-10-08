"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export interface TaskTypeWithCategory {
  id: string;
  name: string;
  description: string | null;
  config: any;
  category: {
    id: string;
    name: string;
    description: string | null;
    config: any;
  } | null;
}

export async function getTaskTypes(): Promise<TaskTypeWithCategory[]> {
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

      // Query task types with their categories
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
        .orderBy(schema.taskCategories.name, schema.taskTypes.name);

      // Transform the data
      const transformedTaskTypes: TaskTypeWithCategory[] =
        taskTypesWithCategories.map((tt) => ({
          id: tt.id,
          name: tt.name,
          description: tt.description,
          config: tt.config,
          category:
            tt.categoryId && tt.categoryName
              ? {
                  id: tt.categoryId,
                  name: tt.categoryName,
                  description: tt.categoryDescription,
                  config: tt.categoryConfig,
                }
              : null,
        }));

      return transformedTaskTypes;
    })()
  );

  if (result.error) {
    console.error("Error fetching task types:", result.error);
    return [];
  }

  return result.data || [];
}
