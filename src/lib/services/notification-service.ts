"use server";

import { db } from "@/db/db";
import { notifications, user } from "@/db/schema";
import { and, count, desc, eq, sql } from "drizzle-orm";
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

// Standardized result pattern for all operations
type Result<T> = { success: true; data: T } | { success: false; error: string };

export interface PaginatedNotifications {
  notifications: NotificationResponse[];
  total: number;
  page: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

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
 * @returns Result with created notification or error
 */
export async function createNotification(
  params: CreateNotificationParams
): Promise<Result<NotificationResponse>> {
  try {
    if (params.title.length > NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH) {
      return {
        success: false,
        error: `Title exceeds maximum length of ${NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH}`,
      };
    }

    if (
      params.message &&
      params.message.length > NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH
    ) {
      return {
        success: false,
        error: `Message exceeds maximum length of ${NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH}`,
      };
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
      return {
        success: false,
        error: "Failed to create notification: No data returned",
      };
    }

    if (!isValidEntityType(notification.entityType)) {
      return {
        success: false,
        error: `Invalid entity type from database: ${notification.entityType}`,
      };
    }

    if (!isValidMetadata(notification.metadata)) {
      return {
        success: false,
        error: "Invalid metadata from database",
      };
    }

    return {
      success: true,
      data: {
        ...notification,
        entityType: notification.entityType,
        metadata: notification.metadata,
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("unique_notification_per_entity_user")
    ) {
      return {
        success: false,
        error: "Duplicate notification prevented by unique constraint",
      };
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Create notifications for multiple users
 * @param userIds - Array of user IDs
 * @param params - Base notification parameters (without userId)
 * @returns Result with number of notifications created
 */
export async function createBulkNotifications(
  userIds: string[],
  params: Omit<CreateNotificationParams, "userId">
): Promise<Result<number>> {
  try {
    if (userIds.length > NOTIFICATION_CONFIG.VALIDATION.MAX_BULK_USERS) {
      return {
        success: false,
        error: `Bulk operation exceeds maximum of ${NOTIFICATION_CONFIG.VALIDATION.MAX_BULK_USERS} users`,
      };
    }

    if (params.title.length > NOTIFICATION_CONFIG.VALIDATION.MAX_TITLE_LENGTH) {
      return {
        success: false,
        error: "Title exceeds maximum length",
      };
    }

    if (
      params.message &&
      params.message.length > NOTIFICATION_CONFIG.VALIDATION.MAX_MESSAGE_LENGTH
    ) {
      return {
        success: false,
        error: "Message exceeds maximum length",
      };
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

    return {
      success: true,
      data: created.length,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create bulk notifications",
    };
  }
}

/**
 * Get notifications for the current user
 * @param limit - Number of notifications to fetch
 * @param offset - Offset for pagination
 * @param unreadOnly - Fetch only unread notifications
 * @returns Result with array of notifications with actor information
 */
export async function getUserNotifications(
  limit: number = NOTIFICATION_CONFIG.PAGINATION.DEFAULT_LIMIT,
  offset: number = 0,
  unreadOnly: boolean = false
): Promise<Result<PaginatedNotifications>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
    }

    const safeLimit = Math.min(limit, NOTIFICATION_CONFIG.PAGINATION.MAX_LIMIT);

    const conditions = [eq(notifications.userId, currentUser.id)];
    if (unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    // Get total count for pagination
    const [{ count: total }] = await db
      .select({ count: count() })
      .from(notifications)
      .where(and(...conditions));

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

    const validResults = results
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
        // Safe cast - validated by filter above
        entityType: row.entityType as NotificationEntityType,
        entityId: row.entityId,
        actorId: row.actorId,
        title: row.title,
        message: row.message,
        // Safe cast - validated by filter above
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

    const page = Math.floor(offset / safeLimit) + 1;
    const hasMore = offset + safeLimit < total;

    return {
      success: true,
      data: {
        notifications: validResults,
        total: total ?? 0,
        page,
        limit: safeLimit,
        offset,
        hasMore,
      },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to fetch notifications",
    };
  }
}

/**
 * Get unread notification count for the current user
 * @returns Result with number of unread notifications
 */
export async function getUnreadNotificationCount(): Promise<Result<number>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
    }

    const [result] = await db
      .select({ count: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, currentUser.id),
          eq(notifications.isRead, false)
        )
      );

    return {
      success: true,
      data: result?.count ?? 0,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to fetch unread count",
    };
  }
}

/**
 * Mark a notification as read
 * @param notificationId - Notification ID
 * @returns Result with success status
 */
export async function markNotificationAsRead(
  notificationId: string
): Promise<Result<boolean>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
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

    if (!updated) {
      return {
        success: false,
        error: "Notification not found or already updated",
      };
    }

    return {
      success: true,
      data: true,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to mark notification as read",
    };
  }
}

/**
 * Mark all notifications as read for the current user
 * @returns Result with number of notifications marked as read
 */
export async function markAllNotificationsAsRead(): Promise<Result<number>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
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

    return {
      success: true,
      data: updated.length,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to mark all notifications as read",
    };
  }
}

/**
 * Delete a notification
 * @param notificationId - Notification ID
 * @returns Result with success status
 */
export async function deleteNotification(
  notificationId: string
): Promise<Result<boolean>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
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

    if (!deleted) {
      return {
        success: false,
        error: "Notification not found",
      };
    }

    return {
      success: true,
      data: true,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to delete notification",
    };
  }
}

/**
 * Delete all read notifications for the current user
 * @returns Result with number of notifications deleted
 */
export async function deleteReadNotifications(): Promise<Result<number>> {
  try {
    const headersList = await headers();
    const currentUser = await getUserServer(headersList);
    if (!currentUser) {
      return {
        success: false,
        error: "User not authenticated",
      };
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

    return {
      success: true,
      data: deleted.length,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to delete read notifications",
    };
  }
}
