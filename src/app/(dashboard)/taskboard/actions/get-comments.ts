"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { tryCatch } from "@/lib/try-catch";

export interface CommentWithAuthor {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
  };
}

export async function getComments(
  taskId: string
): Promise<CommentWithAuthor[]> {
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

      // Verify the task exists and user has access to it
      const task = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, taskId))
        .limit(1);

      if (task.length === 0) {
        throw new Error("Task not found");
      }

      // Check if user has access to this task (assigned to them or created by them)
      if (
        task[0].assignedTo !== session.user.id &&
        task[0].assignedBy !== session.user.id
      ) {
        throw new Error("Not authorized to view comments for this task");
      }

      // Get comments with author information
      const comments = await db
        .select({
          id: schema.comments.id,
          taskId: schema.comments.taskId,
          authorId: schema.comments.authorId,
          content: schema.comments.content,
          createdAt: schema.comments.createdAt,
          authorFirstName: schema.user.firstName,
          authorLastName: schema.user.lastName,
          authorEmail: schema.user.email,
        })
        .from(schema.comments)
        .leftJoin(schema.user, eq(schema.comments.authorId, schema.user.id))
        .where(eq(schema.comments.taskId, taskId))
        .orderBy(schema.comments.createdAt);

      // Transform the data
      const transformedComments: CommentWithAuthor[] = comments.map(
        (comment) => ({
          id: comment.id,
          taskId: comment.taskId,
          authorId: comment.authorId,
          content: comment.content,
          createdAt: comment.createdAt,
          author: {
            id: comment.authorId,
            firstName: comment.authorFirstName,
            lastName: comment.authorLastName,
            email: comment.authorEmail || "Unknown",
          },
        })
      );

      return transformedComments;
    })()
  );

  if (result.error) {
    console.error("Error fetching comments:", result.error);
    return [];
  }

  return result.data || [];
}
