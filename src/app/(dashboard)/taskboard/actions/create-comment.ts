"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export interface CreateCommentData {
  taskId: string;
  content: string;
}

export interface CreateCommentResult {
  success: boolean;
  comment?: {
    id: string;
    taskId: string;
    authorId: string;
    content: string;
    createdAt: string;
  };
  error?: string;
}

export async function createComment(
  data: CreateCommentData
): Promise<CreateCommentResult> {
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

      // Validate required fields
      if (!data.content?.trim()) {
        throw new Error("Comment content is required");
      }

      if (!data.taskId) {
        throw new Error("Task ID is required");
      }

      // Verify the task exists
      const task = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, data.taskId))
        .limit(1);

      if (task.length === 0) {
        throw new Error("Task not found");
      }

      // Check if user has LINKED role
      const userRoles = await db.query.userRoles.findMany({
        where: eq(schema.userRoles.userId, session.user.id),
      });

      const roles = userRoles.map((role) => role.role);
      const isLinkedUser = roles.includes("LINKED");

      // If user is LINKED, check if they have COUNSELOR access to the task's owner
      if (isLinkedUser) {
        const taskOwnerId = task[0].assignedTo;
        
        if (!taskOwnerId) {
          throw new Error("Task has no assigned owner");
        }
        
        // Check if LINKED user has COUNSELOR access to the task's owner
        const linkedAccess = await db.query.linkedAccountAccess.findFirst({
          where: and(
            eq(schema.linkedAccountAccess.linkedUserId, session.user.id),
            eq(schema.linkedAccountAccess.studentUserId, taskOwnerId)
          ),
        });
        
        if (!linkedAccess) {
          throw new Error("You do not have access to this student's tasks");
        }
        
        if (linkedAccess.linkageType !== "COUNSELOR") {
          throw new Error(
            "Only counselors can add comments on linked students' tasks"
          );
        }
      } else {
        // Non-linked users: Check if user has access to this task (assigned to them or created by them)
        if (
          task[0].assignedTo !== session.user.id &&
          task[0].assignedBy !== session.user.id
        ) {
          throw new Error("Not authorized to comment on this task");
        }
      }

      // Create the comment
      const newComment = await db
        .insert(schema.comments)
        .values({
          id: randomUUID(),
          taskId: data.taskId,
          authorId: session.user.id,
          content: data.content.trim(),
          createdAt: new Date().toISOString(),
        })
        .returning();

      return {
        success: true as const,
        comment: newComment[0],
      };
    })()
  );

  if (result.error) {
    return { success: false as const, error: result.error.message };
  }

  // Revalidate the taskboard page to show the new comment
  revalidatePath("/taskboard");

  return result.data!;
}
