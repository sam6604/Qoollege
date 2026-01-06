import { db } from "@/db/db";
import { tasks, user, notifications } from "@/db/schema";
import TaskReminderEmail from "@/emails/task-reminder";
import { sendEmail } from "@/lib/email";
import { notifyFewDaysToOverDue } from "@/lib/services/notifications/task-notifications";
import { and, lt, gt, not, isNull, eq, gte, sql, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { env } from "@/env";
import { NotificationEntityType } from "@/constants/notification-entity-type";
import { NOTIFICATION_CONFIG } from "@/config/notification-config";

export async function GET(request: Request) {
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
  const threeDaysFromNow = new Date(
    Date.now() +
      NOTIFICATION_CONFIG.CRON.REMINDER_DAYS_BEFORE_DUE * 24 * 60 * 60 * 1000
  ).toISOString();

  const assignedToUser = alias(user, "user2");
  const almostDueTasks = await db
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
        lt(tasks.dueDate, threeDaysFromNow),
        eq(tasks.isArchived, false),
        gt(tasks.dueDate, now),
        not(eq(tasks.status, "completed")),
        not(isNull(tasks.dueDate))
      )
    );

  // Batch fetch existing notifications to avoid N+1 query problem
  const taskIds = almostDueTasks
    .map((t) => t.taskId)
    .filter((id): id is string => id !== null);

  const notificationCountMap = new Map<string, Map<string, number>>();

  if (taskIds.length > 0) {
    const existingNotifications = await db
      .select({
        entityId: notifications.entityId,
        userId: notifications.userId,
      })
      .from(notifications)
      .where(
        and(
          eq(notifications.entityType, NotificationEntityType.TASK_DUE_SOON),
          inArray(notifications.entityId, taskIds)
        )
      );

    // Build a map for O(1) lookup: taskId -> userId -> count
    for (const notif of existingNotifications) {
      if (!notif.entityId || !notif.userId) continue;
      if (!notificationCountMap.has(notif.entityId)) {
        notificationCountMap.set(notif.entityId, new Map());
      }
      const userMap = notificationCountMap.get(notif.entityId)!;
      userMap.set(notif.userId, (userMap.get(notif.userId) || 0) + 1);
    }
  }

  for (const task of almostDueTasks) {
    try {
      // Skip if no assignedTo user
      if (!task.assignedTo) {
        continue;
      }

      // Check notification count using the batched map
      const userNotificationCount =
        notificationCountMap.get(task.taskId)?.get(task.assignedTo) || 0;

      if (
        userNotificationCount >=
        NOTIFICATION_CONFIG.CRON.MAX_REMINDER_NOTIFICATIONS
      ) {
        continue;
      }

      const assignedByName = `${task.assignedByFirstName} ${task.assignedByLastName}`;

      const notificationResult = await notifyFewDaysToOverDue({
        userId: task.assignedTo,
        taskId: task.taskId ?? "",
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
            subject: `Reminder: Task "${task.title ?? "Untitled"}" is due soon`,
            template: TaskReminderEmail({
              username: `${task.assignedToFirstName} ${task.assignedToLastName}`,
              taskTitle: task.title ?? "",
              taskLink: `${env.NEXT_PUBLIC_PORTAL_URL}/taskboard?id=${task.taskId ?? ""}`,
              dueDate: task.dueDate ?? "",
            }),
          });
        } catch (emailError) {
          console.error(
            `Failed to send reminder email for task ${task.taskId}:`,
            emailError
          );
        }
      }
    } catch (error) {
      console.error(
        `Failed to process reminder for task ${task.taskId}:`,
        error
      );
    }
  }

  return new Response(
    `Processed ${almostDueTasks.length} almost overdue tasks.`
  );
}
