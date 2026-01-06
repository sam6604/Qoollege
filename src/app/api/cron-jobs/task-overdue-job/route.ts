import { NotificationEntityType } from "@/constants/notification-entity-type";
import { db } from "@/db/db";
import {
  notificationEntityType,
  notifications,
  tasks,
  user,
} from "@/db/schema";
import OverdueTaskEmail from "@/emails/over-due-task";
import { sendEmail } from "@/lib/email";
import { notifyTaskOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, eq, isNull, not, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { env } from "@/env";

export async function GET() {
  const headersList = await headers();
  const authHeader = headersList.get("authorization");
  const cronSecret = env.CRON_SECRET;

  if (!cronSecret) {
    return new Response("Cron secret not configured", { status: 500 });
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const now = new Date().toISOString();

  const assignedToUser = alias(user, "user2");

  const overDueTasks = await db
    .select({
      taskId: tasks.id,
      title: tasks.title,
      assignedTo: tasks.assignedTo,
      assignedById: tasks.assignedBy,
      assignedByFirstName: user.firstName,
      assignedByLastName: user.lastName,
      assignedToFirstName: assignedToUser.firstName,
      assignedToLastName: assignedToUser.lastName,
      assignedToEmail: assignedToUser.email,
      dueDate: tasks.dueDate,
      isArchived: tasks.isArchived,
    })
    .from(tasks)
    .leftJoin(user, eq(tasks.assignedBy, user.id))
    .leftJoin(assignedToUser, eq(tasks.assignedTo, assignedToUser.id))
    .where(
      and(
        lt(tasks.dueDate, now),
        eq(tasks.isArchived, false),
        not(eq(tasks.status, "completed")),
        not(isNull(tasks.dueDate))
      )
    );

  // Batch fetch existing notifications to avoid N+1 query problem
  const taskIds = overDueTasks
    .map((t) => t.taskId)
    .filter((id): id is string => id !== null);

  const existingNotificationsMap = new Map<string, Set<string>>();

  if (taskIds.length > 0) {
    const existingNotifications = await db
      .select({
        entityId: notifications.entityId,
        userId: notifications.userId,
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.entityType, NotificationEntityType.TASK_OVERDUE),
          inArray(notifications.entityId, taskIds)
        )
      );

    // Build a map for O(1) lookup: taskId -> Set of userIds
    for (const notif of existingNotifications) {
      if (!notif.entityId || !notif.userId) continue;
      if (!existingNotificationsMap.has(notif.entityId)) {
        existingNotificationsMap.set(notif.entityId, new Set());
      }
      existingNotificationsMap.get(notif.entityId)!.add(notif.userId);
    }
  }

  for (const task of overDueTasks) {
    try {
      // Skip if no assignedTo user
      if (!task.assignedTo) {
        continue;
      }

      // Check if already notified using the batched map
      const notifiedUsers = existingNotificationsMap.get(task.taskId);
      if (notifiedUsers?.has(task.assignedTo)) {
        continue; // skip this task, already notified
      }

      const assignedByName = `${task.assignedByFirstName ?? ""} ${task.assignedByLastName ?? ""}`.trim();

      const notificationResult = await notifyTaskOverDue({
        userId: task.assignedTo,
        taskId: task.taskId,
        taskTitle: task.title ?? "",
        assignedById: task.assignedById ?? "",
        assignedByName,
        dueDate: task.dueDate ?? "",
      });

      // Only send email if notification was created and email exists
      if (notificationResult && task.assignedToEmail) {
        try {
          await sendEmail({
            from: "Ollie <ollie@qoollege.com>",
            to: task.assignedToEmail,
            subject: `Reminder: Task "${task.title ?? "Untitled"}" is overdue`,
            template: OverdueTaskEmail({
              username: `${task.assignedToFirstName ?? ""} ${task.assignedToLastName ?? ""}`.trim(),
              taskTitle: task.title ?? "Untitled",
              taskLink: `${env.NEXT_PUBLIC_PORTAL_URL}/taskboard?id=${task.taskId}`,
              dueDate: task.dueDate ?? "",
            }),
          });
        } catch (emailError) {
          console.error(
            `Failed to send overdue email for task ${task.taskId}:`,
            emailError
          );
        }
      }
    } catch (error) {
      console.error(`Failed to process overdue task ${task.taskId}:`, error);
      // Continue processing other tasks
    }
  }

  return new Response(`Processed ${overDueTasks.length} overdue tasks.`);
}
