"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { eq, and, desc, count } from "drizzle-orm";
import { tryCatch } from "@/lib/try-catch";

export interface ChatMessageData {
  content: string;
  sender: string;
  id: string;
  created_at: string;
  user_id: string;
}

export interface ChatHistoryResponse {
  data: ChatMessageData[];
  count: number;
  month_count: number;
}

export interface ClearChatResponse {
  message: string;
  deleted_count: number;
}

export async function getChatHistoryAction(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Check if user can access other user's data
    let targetUserId = currentUser.id;
    if (userId && userId !== currentUser.id) {
      // Check if current user has admin permissions
      const userRoles = await db
        .select()
        .from(schema.userRoles)
        .where(eq(schema.userRoles.userId, currentUser.id));

      const hasPermission = userRoles.some(
        (role) => role.role === "SUPERUSER" || role.role === "STAFF"
      );

      if (!hasPermission) {
        throw new Error("Not authorized to access other users' data");
      }
      targetUserId = userId;
    }

    // 3. Get total count
    const totalCountResult = await db
      .select({ count: count() })
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.userId, targetUserId));

    const totalCount = totalCountResult[0]?.count || 0;

    // 4. Get monthly count (user messages only)
    const monthlyCountResult = await db
      .select({ count: count() })
      .from(schema.chatMessage)
      .where(
        and(
          eq(schema.chatMessage.userId, targetUserId),
          eq(schema.chatMessage.sender, "user")
        )
      );

    const monthlyCount = monthlyCountResult[0]?.count || 0;

    // 5. Get chat messages
    const messages = await db
      .select()
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.userId, targetUserId))
      .orderBy(desc(schema.chatMessage.createdAt));

    // 6. Transform data to match old API structure
    const chatMessages: ChatMessageData[] = messages.map((message) => ({
      content: message.content,
      sender: message.sender,
      id: message.id,
      created_at: message.createdAt,
      user_id: message.userId || "",
    }));

    return {
      data: chatMessages,
      count: totalCount,
      month_count: monthlyCount,
    };
  })());
}

export async function clearChatHistoryAction(userId: string) {
  return tryCatch((async () => {
    // 1. Authenticate user
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session) {
      throw new Error("Unauthorized - Please sign in again");
    }

    const currentUser = session.user;

    // 2. Check if user can access other user's data
    let targetUserId = currentUser.id;
    if (userId && userId !== currentUser.id) {
      // Check if current user has admin permissions
      const userRoles = await db
        .select()
        .from(schema.userRoles)
        .where(eq(schema.userRoles.userId, currentUser.id));

      const hasPermission = userRoles.some(
        (role) => role.role === "SUPERUSER" || role.role === "STAFF"
      );

      if (!hasPermission) {
        throw new Error("Not authorized to access other users' data");
      }
      targetUserId = userId;
    }

    // 3. Get count of messages to be deleted
    const countResult = await db
      .select({ count: count() })
      .from(schema.chatMessage)
      .where(eq(schema.chatMessage.userId, targetUserId));

    const deletedCount = countResult[0]?.count || 0;

    // 4. Delete all chat messages for the target user
    await db
      .delete(schema.chatMessage)
      .where(eq(schema.chatMessage.userId, targetUserId));

    return {
      message: `Successfully cleared ${deletedCount} chat messages`,
      deleted_count: deletedCount,
    };
  })());
}