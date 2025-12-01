"use server";

import { db } from "@/db/db";
import { notifications, user } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { NotificationEntityType } from "@/constants/notification-entity-type";
import { NOTIFICATION_CONFIG } from "@/config/notification-config";

function isValidEntityType(value: unknown): value is NotificationEntityType {
  return (
    typeof value === "string" &&
    Object.values(NotificationEntityType).includes(
      value as NotificationEntityType
    )
  );
}

function isValidMetadata(
  value: unknown
): value is Record<string, unknown> | null {
  return value === null || (typeof value === "object" && !Array.isArray(value));
}

interface OperationError {
  success: false;
  error: string;
}

interface OperationSuccess<T> {
  success: true;
  data: T;
}

type OperationResult<T> = OperationSuccess<T> | OperationError;

export interface CreateNotificationParams {
  userId: string;
  entityType: NotificationEntityType;
  entityId?: string;
  actorId?: string;
  title: string;
  message?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationResponse {
  id: string;
  userId: string;
  entityType: NotificationEntityType;
  entityId: string | null;
  actorId: string | null;
  title: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  actor?: {
    id: string;
    name: string | null;
    image: string | null;
  } | null;
}

/**
 * Create a new notification
 * @param params - Notification parameters
 * @returns Created notification or null on failure
 */
export async function createNotification(
  params: CreateNotificationParams
): Promise<NotificationResponse | null> {
  try {
    if (params.title.length > NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH) {
      console.error(
        `Title exceeds maximum length of ${NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH}`
      );
      return null;
    }

    if (
      params.message &&
      params.message.length > NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH
    ) {
      console.error(
        `Message exceeds maximum length of ${NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH}`
      );
      return null;
    }

    const [notification] = await db
      .insert(notifications)
      .values({
        userId: params.userId,
        entityType: params.entityType,
        entityId: params.entityId,
        actorId: params.actorId,
        title: params.title,
        message: params.message,
        metadata: params.metadata,
      })
      .returning();

    if (!notification) {
      console.error("Failed to create notification: No data returned");
      return null;
    }

    if (!isValidEntityType(notification.entityType)) {
      console.error(
        `Invalid entity type from database: ${notification.entityType}`,
        "Expected:",
        Object.values(NotificationEntityType)
      );
      return null;
    }

    if (!isValidMetadata(notification.metadata)) {
      console.error("Invalid metadata from database:", notification.metadata);
      return null;
    }

    return {
      ...notification,
      entityType: notification.entityType,
      metadata: notification.metadata,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("unique_notification_per_entity_user")
    ) {
      console.warn("Duplicate notification prevented by unique constraint");
      return null;
    }
    console.error("Failed to create notification:", error);
    return null;
  }
}

/**
 * Create notifications for multiple users
 * @param userIds - Array of user IDs
 * @param params - Base notification parameters (without userId)
 * @returns Number of notifications created
 */
export async function createBulkNotifications(
  userIds: string[],
  params: Omit<CreateNotificationParams, "userId">
): Promise<number> {
  try {
    if (userIds.length > NOTIFICATION_CONFIG.VALIDATION.MAX_BULK_USERS) {
      console.error(
        `Bulk operation exceeds maximum of ${NOTIFICATION_CONFIG.VALIDATION.MAX_BULK_USERS} users`
      );
      return 0;
    }

    if (params.title.length > NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH) {
      console.error(`Title exceeds maximum length`);
      return 0;
    }

    if (
      params.message &&
      params.message.length > NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH
    ) {
      console.error(`Message exceeds maximum length`);
      return 0;
    }

    const notificationsToCreate = userIds.map((userId) => ({
      userId,
      entityType: params.entityType,
      entityId: params.entityId,
      actorId: params.actorId,
      title: params.title,
      message: params.message,
      metadata: params.metadata,
    }));

    const created = await db
      .insert(notifications)
      .values(notificationsToCreate)
      .returning();

    return created.length;
  } catch (error) {
    console.error("Failed to create bulk notifications:", error);
    return 0;
  }
}

/**
 * Get notifications for the current user
 * @param limit - Number of notifications to fetch
 * @param offset - Offset for pagination
 * @param unreadOnly - Fetch only unread notifications
 * @returns Array of notifications with actor information
 */
export async function getUserNotifications(
  limit: number = NOTIFICATION_CONFIG.PAGINATION.DEFAULT_LIMIT,
  offset: number = 0,
  unreadOnly: boolean = false
): Promise<NotificationResponse[]> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return [];
    }

    const safeLimit = Math.min(limit, NOTIFICATION_CONFIG.PAGINATION.MAX_LIMIT);

    const conditions = [eq(notifications.userId, currentUser.id)];
    if (unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    const results = await db
      .select({
        id: notifications.id,
        userId: notifications.userId,
        entityType: notifications.entityType,
        entityId: notifications.entityId,
        actorId: notifications.actorId,
        title: notifications.title,
        message: notifications.message,
        metadata: notifications.metadata,
        isRead: notifications.isRead,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
        actorName: user.name,
        actorImage: user.image,
      })
      .from(notifications)
      .leftJoin(user, eq(notifications.actorId, user.id))
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(safeLimit)
      .offset(offset);

    return results
      .filter((row) => {
        if (!isValidEntityType(row.entityType)) {
          console.warn(
            `Skipping notification ${row.id} with invalid entity type`
          );
          return false;
        }
        if (!isValidMetadata(row.metadata)) {
          console.warn(`Skipping notification ${row.id} with invalid metadata`);
          return false;
        }
        return true;
      })
      .map((row) => ({
        id: row.id,
        userId: row.userId,
        entityType: row.entityType as NotificationEntityType,
        entityId: row.entityId,
        actorId: row.actorId,
        title: row.title,
        message: row.message,
        metadata: row.metadata as Record<string, unknown> | null,
        isRead: row.isRead,
        readAt: row.readAt,
        createdAt: row.createdAt,
        actor: row.actorId
          ? {
              id: row.actorId,
              name: row.actorName,
              image: row.actorImage,
            }
          : null,
      }));
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    return [];
  }
}

/**
 * Get unread notification count for the current user
 * @returns Number of unread notifications
 */
export async function getUnreadNotificationCount(): Promise<number> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return 0;
    }

    const [result] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, false)
        )
      );

    return result?.count ?? 0;
  } catch (error) {
    console.error("Failed to fetch unread count:", error);
    return 0;
  }
}

/**
 * Mark a notification as read
 * @param notificationId - Notification ID
 * @returns Success status
 */
export async function markNotificationAsRead(
  notificationId: string
): Promise<boolean> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return false;
    }

    const [updated] = await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, currentUser.id)
        )
      )
      .returning();

    return !!updated;
  } catch (error) {
    console.error("Failed to mark notification as read:", error);
    return false;
  }
}

/**
 * Mark all notifications as read for the current user
 * @returns Number of notifications marked as read
 */
export async function markAllNotificationsAsRead(): Promise<number> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return 0;
    }

    const updated = await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, false)
        )
      )
      .returning();

    return updated.length;
  } catch (error) {
    console.error("Failed to mark all notifications as read:", error);
    return 0;
  }
}

/**
 * Delete a notification
 * @param notificationId - Notification ID
 * @returns Success status
 */
export async function deleteNotification(
  notificationId: string
): Promise<boolean> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return false;
    }

    const [deleted] = await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, currentUser.id)
        )
      )
      .returning();

    return !!deleted;
  } catch (error) {
    console.error("Failed to delete notification:", error);
    return false;
  }
}

/**
 * Delete all read notifications for the current user
 * @returns Number of notifications deleted
 */
export async function deleteReadNotifications(): Promise<number> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return 0;
    }

    const deleted = await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, true)
        )
      )
      .returning();

    return deleted.length;
  } catch (error) {
    console.error("Failed to delete read notifications:", error);
    return 0;
  }
}
